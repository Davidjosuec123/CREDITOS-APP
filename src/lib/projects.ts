import type { Event, EventType } from '../data/schema';

/** El servidor local es la única fuente de verdad de los proyectos guardados. */
export const RENDER_SERVER = 'http://127.0.0.1:3001';

export interface ProjectSummary {
  id: string;
  name: string;
  type: EventType;
  credits: number;
  createdAt: string;
  updatedAt: string;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error || `Error ${res.status}`;
  } catch {
    return `Error ${res.status}`;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${RENDER_SERVER}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  return request<ProjectSummary[]>('/api/projects');
}

export async function getProject(id: string): Promise<Event> {
  const data = await request<{ event: Event }>(`/api/projects/${encodeURIComponent(id)}`);
  return data.event;
}

export async function saveProject(event: Event): Promise<Event> {
  const data = await request<{ event: Event }>(`/api/projects/${encodeURIComponent(event.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ event }),
  });
  return data.event;
}

export async function deleteProject(id: string): Promise<void> {
  await request<{ ok: true }>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function checkServer(): Promise<boolean> {
  try {
    const res = await fetch(`${RENDER_SERVER}/api/health`, {
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}
