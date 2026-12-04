import type { Credit } from '../data/schema';

export interface OutputPlan {
  creditId: string;
  fileName: string; // sin extensión
  outputPath: string; // ruta absoluta o relativa completa
}

export function sanitizeFileName(name: string): string {
  return (
    (name || 'credito')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'credito'
  );
}

/**
 * Planifica las rutas de salida de cada crédito.
 * Formato: <categoria-sanitizada>.mov
 * Repetidos: <categoria>-2.mov, <categoria>-3.mov, …
 * Carpeta: output/<slug-del-evento>/
 */
export function planOutputs(
  credits: Credit[],
  eventSlug: string,
  outputRoot = 'output',
): OutputPlan[] {
  const counter = new Map<string, number>();
  const folder = `${outputRoot.replace(/\/+$/, '')}/${eventSlug}`;

  return credits.map((c) => {
    const base = sanitizeFileName(c.relationship || c.name || 'credito');
    const n = (counter.get(base) ?? 0) + 1;
    counter.set(base, n);
    const fileName = n === 1 ? base : `${base}-${n}`;
    return {
      creditId: c.id,
      fileName,
      outputPath: `${folder}/${fileName}.mov`,
    };
  });
}
