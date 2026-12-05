import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Event } from '../../data/schema';
import {
  checkServer,
  deleteProject,
  getProject,
  listProjects,
  saveProject,
} from '../projects';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const event: Event = {
  id: 'ev-1',
  name: 'XV de Ana',
  type: 'xv',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  credits: [],
};

describe('projects api', () => {
  it('lista proyectos con su resumen', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse([
        { id: 'ev-1', name: 'XV de Ana', type: 'xv', credits: 3, createdAt: '', updatedAt: '' },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await listProjects();
    expect(result).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:3001/api/projects',
      expect.objectContaining({ headers: expect.objectContaining({ 'Content-Type': 'application/json' }) }),
    );
  });

  it('abre un proyecto por id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ event })));
    await expect(getProject('ev-1')).resolves.toEqual(event);
  });

  it('guarda con PUT y devuelve el proyecto guardado', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ event }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(saveProject(event)).resolves.toEqual(event);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:3001/api/projects/ev-1');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(String(init.body))).toEqual({ event });
  });

  it('elimina con DELETE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await deleteProject('ev-1');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:3001/api/projects/ev-1');
    expect(init.method).toBe('DELETE');
  });

  it('propaga el error del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ error: 'Proyecto no encontrado' }, 404)),
    );
    await expect(getProject('nope')).rejects.toThrow('Proyecto no encontrado');
  });

  it('checkServer devuelve true si el health responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
    await expect(checkServer()).resolves.toBe(true);
  });

  it('checkServer devuelve false si no hay servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    await expect(checkServer()).resolves.toBe(false);
  });
});
