import { Event } from './schema';

const EVENTS_DIR = 'events';

let directoryHandle: FileSystemDirectoryHandle | null = null;
let initialized = false;

async function ensureDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (directoryHandle) return directoryHandle;
  if (!initialized && typeof window !== 'undefined') {
    initialized = true;
    try {
      const handle = await (window as any).showDirectoryPicker?.({
        mode: 'readwrite',
        startIn: 'desktop',
      });
      directoryHandle = handle as FileSystemDirectoryHandle;
      return directoryHandle;
    } catch {
      return null;
    }
  }
  return directoryHandle;
}

function fileNameFor(event: Event): string {
  return `${event.id}.json`;
}

export async function saveEvent(event: Event): Promise<string> {
  const json = JSON.stringify(event, null, 2);
  const handle = await ensureDirectory();
  if (handle) {
    try {
      const fileHandle = await handle.getFileHandle(fileNameFor(event), { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(json);
      await writable.close();
      return fileHandle.name;
    } catch {
      // fall through to download
    }
  }
  downloadJson(fileNameFor(event), json);
  return fileNameFor(event);
}

export async function loadEvent(): Promise<Event | null> {
  const handle = await ensureDirectory();
  if (handle) {
    try {
      const [fileHandle] = await (handle as any).showOpenFilePicker?.({
        types: [{ description: 'Credits Studio project', accept: { 'application/json': ['.json'] } }],
        multiple: false,
      }) || [];
      if (fileHandle) {
        const file = await fileHandle.getFile();
        const text = await file.text();
        return JSON.parse(text) as Event;
      }
    } catch {
      // fall through to input fallback handled by caller
    }
  }
  return null;
}

export async function listEvents(): Promise<string[]> {
  const handle = await ensureDirectory();
  if (!handle) return [];
  try {
    const names: string[] = [];
    for await (const entry of (handle as any).values()) {
      if (entry.kind === 'file' && entry.name.endsWith('.json')) names.push(entry.name);
    }
    return names.sort();
  } catch {
    return [];
  }
}

function downloadJson(name: string, json: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function loadEventFromText(text: string): Event | null {
  try {
    const parsed = JSON.parse(text) as Event;
    // Compatibilidad: proyectos antiguos guardaban el color por crédito.
    // Ahora el color es del proyecto; se adopta el primero que exista.
    if (!parsed.textColor) {
      const legacy = parsed.credits?.find(
        (credit) => typeof (credit as { textColor?: unknown }).textColor === 'string',
      ) as { textColor?: string } | undefined;
      if (legacy?.textColor) parsed.textColor = legacy.textColor;
    }
    return parsed;
  } catch {
    return null;
  }
}

export { EVENTS_DIR };
