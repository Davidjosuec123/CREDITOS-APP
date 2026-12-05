import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { parseWithAI } from '../ai-providers';
import { agruparCreditos } from '../grouping';

const OVRRIDE_JSON = JSON.stringify([
  { name: 'María García', relationship: 'Padres', template: 'xv-rose-gold', duration: 5 },
  { name: 'Juan, Pedro, Carlos', relationship: 'Chambelanes', template: 'xv-rose-gold', duration: 5 },
]);

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  });
}

describe('parseWithAI', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('ollama: parsea respuesta de /api/generate', async () => {
    globalThis.fetch = mockFetchOnce({ response: OVRRIDE_JSON }) as typeof fetch;

    const r = await parseWithAI('Padres: María García', 'xv', {
      provider: 'ollama',
      baseUrl: 'http://localhost:11434',
    });

    expect(r.credits.length).toBe(2);
    expect(r.credits[0].name).toBe('María García');
    expect(r.credits[1].relationship).toBe('Chambelanes');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:11434/api/generate',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('groq: parsea chat/completions', async () => {
    globalThis.fetch = mockFetchOnce({
      choices: [{ message: { content: OVRRIDE_JSON } }],
    }) as typeof fetch;

    const r = await parseWithAI('texto', 'wedding', {
      provider: 'groq',
      apiKey: 'test-key',
    });

    expect(r.credits.length).toBe(2);
    expect(r.credits[0].template).toBe('xv-rose-gold');
    const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toContain('/chat/completions');
    expect(call[1].headers.Authorization).toBe('Bearer test-key');
  });

  it('deepseek: extrae array dentro de markdown', async () => {
    const raw = '```json\n' + OVRRIDE_JSON + '\n```';
    globalThis.fetch = mockFetchOnce({
      choices: [{ message: { content: raw } }],
    }) as typeof fetch;

    const r = await parseWithAI('texto', 'xv', {
      provider: 'deepseek',
      apiKey: 'sk-test',
    });

    expect(r.credits.length).toBe(2);
    expect(r.credits[0].name).toBe('María García');
  });

  it('lanza error si la respuesta no es JSON válido', async () => {
    globalThis.fetch = mockFetchOnce({ response: 'esto no es json' }) as typeof fetch;

    await expect(
      parseWithAI('texto', 'xv', { provider: 'ollama', baseUrl: 'http://x' }),
    ).rejects.toThrow();
  });

  it('lanza error en HTTP no-ok', async () => {
    globalThis.fetch = mockFetchOnce({}, false, 500) as typeof fetch;

    await expect(
      parseWithAI('texto', 'xv', { provider: 'ollama', baseUrl: 'http://x' }),
    ).rejects.toThrow(/Ollama error: 500/);
  });

  it('conserva role y gender de la IA y usa la misma agrupación', async () => {
    const arr = JSON.stringify([
      {
        name: 'Carlos Ruiz',
        relationship: 'Padrinos',
        role: 'corona',
        gender: 'male',
        template: 'xv-rose-gold',
        duration: 5,
      },
      {
        name: 'Elena Torres',
        relationship: 'Padrinos',
        role: 'corona',
        gender: 'female',
        template: 'xv-rose-gold',
        duration: 5,
      },
    ]);
    globalThis.fetch = mockFetchOnce({ response: arr }) as typeof fetch;

    const r = await parseWithAI('texto', 'xv', { provider: 'ollama', baseUrl: 'http://x' });
    expect(r.credits[0].role).toBe('corona');
    expect(r.credits[0].gender).toBe('male');
    expect(r.credits[1].gender).toBe('female');

    const grouped = agruparCreditos(r.credits);
    expect(grouped.credits.map((c) => c.name)).toEqual(['Carlos Ruiz', 'Elena Torres']);
    expect(grouped.credits.map((c) => c.relationship)).toEqual([
      'Padrino de Corona',
      'Madrina de Corona',
    ]);
  });

  it('clamp duration entre 4 y 8', async () => {
    const arr = JSON.stringify([
      { name: 'A B', relationship: 'Padres', template: 'xv-rose-gold', duration: 99 },
      { name: 'C D', relationship: 'Padres', template: 'xv-rose-gold', duration: 1 },
    ]);
    globalThis.fetch = mockFetchOnce({ response: arr }) as typeof fetch;

    const r = await parseWithAI('x', 'xv', { provider: 'ollama', baseUrl: 'http://x' });
    expect(r.credits[0].duration).toBe(8);
    expect(r.credits[1].duration).toBe(4);
  });
});
