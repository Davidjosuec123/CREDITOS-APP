import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadEventFromText } from '../src/data/storage';
import type { Event, EventType } from '../src/data/schema';

export interface ProjectSummary {
  id: string;
  name: string;
  type: EventType;
  credits: number;
  createdAt: string;
  updatedAt: string;
}

interface ProjectRow {
  id: string;
  name: string;
  type: string;
  created_at: string;
  updated_at: string;
  credits_count: number;
  data: string;
}

export interface ProjectStore {
  list(): ProjectSummary[];
  get(id: string): Event | null;
  save(event: Event, options?: { touch?: boolean }): Event;
  remove(id: string): boolean;
  getMeta(key: string): string | null;
  setMeta(key: string, value: string): void;
  close(): void;
}

function asType(value: string): EventType {
  return value === 'wedding' ? 'wedding' : 'xv';
}

function summaryOf(row: Omit<ProjectRow, 'data'>): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    type: asType(row.type),
    credits: row.credits_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Persistencia local en SQLite (node:sqlite). El archivo vive en events/, que ya
 * está ignorado por git. Es la única fuente de verdad para "Mis proyectos".
 */
export function createProjectStore(dbPath: string): ProjectStore {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { timeout: 5000 });

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      credits_count INTEGER NOT NULL DEFAULT 0,
      data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS projects_updated_at ON projects(updated_at DESC);
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const listStmt = db.prepare(
    'SELECT id, name, type, created_at, updated_at, credits_count FROM projects ORDER BY updated_at DESC',
  );
  const getStmt = db.prepare('SELECT * FROM projects WHERE id = ?');
  const upsertStmt = db.prepare(`
    INSERT INTO projects (id, name, type, created_at, updated_at, credits_count, data)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      type = excluded.type,
      updated_at = excluded.updated_at,
      credits_count = excluded.credits_count,
      data = excluded.data
  `);
  const deleteStmt = db.prepare('DELETE FROM projects WHERE id = ?');
  const getMetaStmt = db.prepare('SELECT value FROM meta WHERE key = ?');
  const setMetaStmt = db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );

  return {
    list() {
      const rows = listStmt.all() as unknown as Array<Omit<ProjectRow, 'data'>>;
      return rows.map(summaryOf);
    },
    get(id: string) {
      const row = getStmt.get(id) as unknown as ProjectRow | undefined;
      if (!row) return null;
      const parsed = loadEventFromText(row.data);
      if (!parsed) return null;
      return { ...parsed, id: row.id, createdAt: row.created_at, updatedAt: row.updated_at };
    },
    save(event: Event, options?: { touch?: boolean }) {
      const now = new Date().toISOString();
      const touch = options?.touch ?? true;
      const saved: Event = {
        ...event,
        id: event.id,
        name: event.name ?? '',
        type: asType(event.type),
        createdAt: event.createdAt || now,
        updatedAt: touch ? now : event.updatedAt || now,
        credits: Array.isArray(event.credits) ? event.credits : [],
      };
      const existing = getStmt.get(saved.id) as unknown as ProjectRow | undefined;
      const createdAt = existing ? existing.created_at : saved.createdAt || now;
      upsertStmt.run(
        saved.id,
        saved.name,
        saved.type,
        createdAt,
        saved.updatedAt,
        saved.credits.length,
        JSON.stringify({ ...saved, createdAt }),
      );
      const stored = getStmt.get(saved.id) as unknown as ProjectRow | undefined;
      if (!stored) return saved;
      return (
        loadEventFromText(stored.data) ?? {
          ...saved,
          createdAt: stored.created_at,
          updatedAt: stored.updated_at,
        }
      );
    },
    remove(id: string) {
      const result = deleteStmt.run(id);
      return Number(result.changes) > 0;
    },
    getMeta(key: string) {
      const row = getMetaStmt.get(key) as unknown as { value: string } | undefined;
      return row ? row.value : null;
    },
    setMeta(key: string, value: string) {
      setMetaStmt.run(key, value);
    },
    close() {
      db.close();
    },
  };
}

/**
 * Importa una sola vez los JSON antiguos de events/ para que los proyectos que
 * ya existían aparezcan en "Mis proyectos". No borra ni modifica esos archivos.
 */
export function migrateLegacyJson(store: ProjectStore, eventsDir: string): number {
  if (store.getMeta('legacy_json_migrated') === '1') return 0;

  let imported = 0;
  try {
    for (const file of fs.readdirSync(eventsDir)) {
      if (!file.toLowerCase().endsWith('.json')) continue;
      try {
        const text = fs.readFileSync(path.join(eventsDir, file), 'utf8');
        const event = loadEventFromText(text);
        if (!event || typeof event.id !== 'string' || !Array.isArray(event.credits)) continue;
        if (store.get(event.id)) continue;
        store.save(event, { touch: false });
        imported++;
      } catch {
        // Un JSON corrupto no debe impedir que se importen los demás.
      }
    }
  } catch {
    // Si events/ no existe todavía, no hay nada que migrar.
  }

  store.setMeta('legacy_json_migrated', '1');
  return imported;
}
