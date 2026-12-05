import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { renderBatch, type BatchResult } from '../src/lib/batch';
import { loadEventFromText } from '../src/data/storage';
import { parseWithAI, type AIProviderConfig } from '../src/lib/ai';
import { planOutputs } from '../src/lib/outputs';
import { agruparCreditos } from '../src/lib/grouping';

// Helper para Ollama (fragmentos pequeños - un crédito por llamada)
function buildOllamaPayload(paragraph: string, eventType: 'xv' | 'wedding') {
  return {
    model: 'gemma3:12b',
    prompt: `Eres un asistente que extrae datos de créditos para videos de bodas y quinceañeras.

Recibes un texto con la información de UN crédito. Debes extraer:
- name: nombre de la persona
- relationship: parentesco o rol (ej. Madre, Padre, Padrinos, Abuelos)
- template: "${eventType === 'xv' ? 'xv-rose-gold' : 'wedding-classic'}"
- duration: segundos (número entero entre 1 y 15)

Texto: "${paragraph}"

Responde SOLO con un objeto JSON válido, sin texto adicional, sin markdown:
{"name": "...", "relationship": "...", "template": "...", "duration": 5}`,
    stream: false,
    format: 'json',
  };
}

function parseOllamaResponse(raw: string): any {
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { name: '', relationship: '', template: 'xv-rose-gold', duration: 5 };
    parsed = JSON.parse(match[0]);
  }
  return {
    name: String(parsed.name ?? ''),
    relationship: String(parsed.relationship ?? ''),
    template: (parsed.template === 'wedding-classic' ? 'wedding-classic' : 'xv-rose-gold'),
    duration: Math.max(1, Math.min(15, Number(parsed.duration) || 5)),
  };
}

const OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';

const app = express();
const PORT = 3001;

// Candado: solo un render a la vez
let renderLock = false;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, server: 'credits-studio-render', port: PORT, renderLock });
});

// AI parse batch: usa el proveedor de IA seleccionado
// Ollama no sigue bien instrucciones de array, así que se divide el párrafo
// en fragmentos pequeños y se llama por cada uno. Otros proveedores reciben todo de una vez.
// La agrupación final usa agruparCreditos() (lógica de negocio compartida).
app.post('/api/ai-parse-batch', async (req, res) => {
  try {
    const { paragraph, eventType, ai } = req.body as { paragraph: string; eventType: 'xv' | 'wedding'; ai?: AIProviderConfig };
    if (!paragraph) {
      return res.status(400).json({ error: 'paragraph is required' });
    }

    const config: AIProviderConfig = ai ?? { provider: 'ollama' };
    const isOllama = config.provider === 'ollama';

    let credits: any[] = [];

    if (isOllama) {
      // Ollama: dividir en fragmentos pequeños (también por coma) y llamar uno por uno
      const fragments = paragraph
        .split(/(?:\.\s+|\n+|\r+|--+|---+|;\s+|,\s+)/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2);

      for (const fragment of fragments) {
        try {
          const payload = buildOllamaPayload(fragment, eventType);
          const response = await fetch(OLLAMA_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!response.ok) continue;
          const data = await response.json();
          const raw = data.response ?? '';
          const parsed = parseOllamaResponse(raw);
          if (parsed.name || parsed.relationship) {
            credits.push(parsed);
          }
        } catch {
          // Ignorar fragmentos que fallen
        }
      }
    } else {
      // Otros proveedores: enviar todo el párrafo de una vez
      const { credits: allCredits } = await parseWithAI(paragraph, eventType, config);
      credits = allCredits;
    }

    // Agrupar con la lógica de negocio compartida (mismas reglas que el parser local)
    const grouped = agruparCreditos(
      credits.map((c) => ({
        name: c.name,
        relationship: c.relationship,
        role: c.role,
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
        template: c.template,
        duration: c.duration,
        hasSurname: c.hasSurname,
      })),
    );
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
              textColor: credit.textColor,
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
