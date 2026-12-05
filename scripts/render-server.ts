import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { renderBatch, type BatchResult } from '../src/lib/batch';
import { loadEventFromText } from '../src/data/storage';
import { parseWithAI, type AIProviderConfig } from '../src/lib/ai';
import { completeWithAI } from '../src/lib/ai-providers';
import {
  buildValidationPrompt,
  parseValidationResponse,
  type ValidationAIRequest,
} from '../src/lib/validation-ai';
import { planOutputs } from '../src/lib/outputs';
import { agruparCreditos } from '../src/lib/grouping';
import { createProjectStore, migrateLegacyJson } from './projects-db';

const app = express();
const PORT = 3001;

// Candado: solo un render a la vez
let renderLock = false;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, server: 'credits-studio-render', port: PORT, renderLock });
});

// Proyectos: SQLite local en events/credits-studio.db (ignorado por git).
// Es la única persistencia de "Mis proyectos"; los JSON de events/ se importan
// una sola vez para no perder proyectos antiguos.
const EVENTS_DIR = path.resolve(process.cwd(), 'events');
const projects = createProjectStore(path.join(EVENTS_DIR, 'credits-studio.db'));
const migrated = migrateLegacyJson(projects, EVENTS_DIR);
if (migrated > 0) {
  console.log(`[projects] Importados ${migrated} proyecto(s) JSON antiguos`);
}

app.get('/api/projects', (_req, res) => {
  res.json(projects.list());
});

app.get('/api/projects/:id', (req, res) => {
  const event = projects.get(req.params.id);
  if (!event) return res.status(404).json({ error: 'Proyecto no encontrado' });
  res.json({ event });
});

app.put('/api/projects/:id', (req, res) => {
  try {
    const { event } = req.body as { event?: unknown };
    if (!event || typeof event !== 'object') {
      return res.status(400).json({ error: 'event es obligatorio' });
    }
    const verified = loadEventFromText(JSON.stringify(event));
    if (!verified || verified.id !== req.params.id || !Array.isArray(verified.credits)) {
      return res.status(400).json({ error: 'Proyecto inválido' });
    }
    const saved = projects.save(verified);
    res.json({ event: saved });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.delete('/api/projects/:id', (req, res) => {
  const removed = projects.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Proyecto no encontrado' });
  res.json({ ok: true });
});

// AI parse batch: todos los proveedores (incluido Ollama) reciben el párrafo
// completo con el mismo prompt. La agrupación final usa agruparCreditos()
// (lógica de negocio compartida con el parser local).
app.post('/api/ai-parse-batch', async (req, res) => {
  try {
    const { paragraph, eventType, ai } = req.body as { paragraph: string; eventType: 'xv' | 'wedding'; ai?: AIProviderConfig };
    if (!paragraph) {
      return res.status(400).json({ error: 'paragraph is required' });
    }

    const config: AIProviderConfig = ai ?? { provider: 'ollama' };
    const { credits } = await parseWithAI(paragraph, eventType, config);

    const grouped = agruparCreditos(
      credits.map((c) => ({
        name: c.name,
        relationship: c.relationship,
        role: c.role,
        gender: c.gender,
        declaredGender: c.declaredGender,
        hasSurname: undefined,
        template: c.template || (eventType === 'xv' ? 'xv-rose-gold' : 'wedding-classic'),
        duration: c.duration,
      })),
    );

    res.json(
      grouped.credits.map((c) => ({
        name: c.name,
        relationship: c.relationship,
        role: c.role,
        gender: c.gender,
        template: c.template,
        duration: c.duration,
        hasSurname: c.hasSurname,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Validación asistida por IA: sugerencias puntuales, nunca cambios automáticos.
app.post('/api/ai-validate', async (req, res) => {
  try {
    const { request, ai } = req.body as { request: ValidationAIRequest; ai?: AIProviderConfig };
    if (!request || !request.kind || !request.name) {
      return res.status(400).json({ error: 'request with kind and name is required' });
    }

    const config: AIProviderConfig = ai ?? { provider: 'ollama' };
    const raw = await completeWithAI(buildValidationPrompt(request), config);
    res.json(parseValidationResponse(request.kind, raw, request));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Render batch: receive event JSON, render all credits
app.post('/api/render', async (req, res) => {
  try {
    const { event } = req.body as { event: any };
    if (!event || !event.credits || !Array.isArray(event.credits)) {
      return res.status(400).json({ error: 'event with credits array is required' });
    }
    if (renderLock) {
      return res.status(409).json({ error: 'Ya hay un render en curso. Espera a que termine.' });
    }

    const ev = loadEventFromText(JSON.stringify(event));
    if (!ev) {
      return res.status(400).json({ error: 'Invalid event JSON' });
    }

    renderLock = true;
    try {
      const results: BatchResult[] = await renderBatch({
        event: ev,
        outputRoot: path.resolve(process.cwd(), 'output'),
        onProgress: () => {
          // Progress is sent via SSE if client connects to /api/render/stream
        },
      });

      res.json({
        ok: true,
        total: results.length,
        succeeded: results.filter((r) => r.ok).length,
        failed: results.filter((r) => !r.ok).length,
        results: results.map((r) => ({
          creditId: r.credit.id,
          name: r.credit.name,
          outputPath: r.outputPath,
          ok: r.ok,
          probe: r.probe,
          error: r.error,
        })),
      });
    } finally {
      renderLock = false;
    }
  } catch (err) {
    renderLock = false;
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Render stream with progress via SSE
app.post('/api/render/stream', async (req, res) => {
  try {
    const { event } = req.body as { event: any };
    if (!event || !event.credits || !Array.isArray(event.credits)) {
      return res.status(400).json({ error: 'event with credits array is required' });
    }
    if (renderLock) {
      return res.status(409).json({ error: 'Ya hay un render en curso. Espera a que termine.' });
    }

    const ev = loadEventFromText(JSON.stringify(event));
    if (!ev) {
      return res.status(400).json({ error: 'Invalid event JSON' });
    }

    renderLock = true;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const credits = [...ev.credits].sort((a, b) => a.order - b.order);
    const slug = ev.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/(^-|-$)/g, '') || 'event';
    const plans = planOutputs(credits, slug);
    const planById = new Map(plans.map((p) => [p.creditId, p]));
    let done = 0;

    res.write(`data: ${JSON.stringify({ type: 'start', total: credits.length })}\n\n`);

    try {
      for (let i = 0; i < credits.length; i++) {
        const credit = credits[i];
        const plan = planById.get(credit.id);
        const outputPath = path.resolve(process.cwd(), plan?.outputPath ?? `output/${slug}/credito-${i + 1}.mov`);

        try {
          const { renderCredit, assertTransparentProRes } = await import('../src/lib/render');
          const probe = await renderCredit({
            inputProps: {
              template: credit.template,
              name: credit.name,
              relationship: credit.relationship,
              duration: credit.duration,
              textColor: event.textColor,
            },
            outputLocation: outputPath,
          });
          assertTransparentProRes(probe);
          done++;
          res.write(`data: ${JSON.stringify({ type: 'progress', index: i + 1, total: credits.length, creditId: credit.id, name: credit.name, outputPath, ok: true, probe })}\n\n`);
        } catch (err) {
          res.write(`data: ${JSON.stringify({ type: 'progress', index: i + 1, total: credits.length, creditId: credit.id, name: credit.name, outputPath, ok: false, error: err instanceof Error ? err.message : String(err) })}\n\n`);
        }
      }
    } finally {
      renderLock = false;
    }

    res.write(`data: ${JSON.stringify({ type: 'end', done, total: credits.length })}\n\n`);
    res.end();
  } catch (err) {
    renderLock = false;
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Open file/folder in system Finder/Explorer (execFile - sin shell, sin inyección)
app.post('/api/open-in-finder', async (req, res) => {
  try {
    const { path: filePath } = req.body as { path: string };
    if (!filePath) {
      return res.status(400).json({ error: 'path is required' });
    }
    const { execFile } = await import('node:child_process');
    const platform = process.platform;

    if (platform === 'darwin') {
      execFile('open', ['-R', filePath], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true });
      });
    } else if (platform === 'win32') {
      execFile('explorer', [`/select,${filePath}`], (err) => {
        // explorer devuelve código 1 incluso en éxito
        if (err && err.code !== 1) return res.status(500).json({ error: err.message });
        res.json({ ok: true });
      });
    } else {
      execFile('xdg-open', [path.dirname(filePath)], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true });
      });
    }
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Solo escucha en 127.0.0.1 (app local, no expuesta en la red)
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Credits Studio render server listening on http://127.0.0.1:${PORT}`);
});
