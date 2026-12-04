import type { Credit, TemplateId } from '../data/schema';
import { canonicalCategory } from './categories';

export const MAX_POR_VIDEO = 4;
export const DURACION_DEFAULT = 5;

// DECISIÓN (David): casos ≤4 con apellido → un solo video agrupado.
// Mezcla con/sin apellido → cada nombre en su propio video individual (opción B).

export interface Warning {
  type: 'mezcla_apellido' | string;
  message: string;
  context?: string;
}

export interface AgrupamientoResult {
  credits: Credit[];
  warnings: Warning[];
}

interface ParsedCreditInput {
  name: string;
  relationship: string;
  role?: string;
  hasSurname?: boolean;
  template: TemplateId;
  duration?: number;
}

/** True si el nombre trae apellido (no cuenta "y"/"&" como palabra de apellido). */
export function tieneApellido(name: string): boolean {
  const partes = name
    .split(/\s+(?:y|e|&)\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  // Si alguna parte delión tiene 2+ palabras → hay apellido ("Guillermo Barcenas")
  if (partes.some((p) => p.split(/\s+/).filter(Boolean).length >= 2)) return true;
  // Una sola parte con 2+ palabras también ("María García")
  if (partes.length === 1) {
    return partes[0].split(/\s+/).filter(Boolean).length >= 2;
  }
  // Pareja de nombres simples sin apellido ("Aracely & Mauricio", "Juan y Celia")
  return false;
}

function repartir<T>(items: T[], max = MAX_POR_VIDEO): T[][] {
  const n = Math.ceil(items.length / max);
  const base = Math.floor(items.length / n);
  let extra = items.length % n;
  let i = 0;
  return Array.from({ length: n }, () => {
    const size = base + (extra-- > 0 ? 1 : 0);
    const chunk = items.slice(i, i + size);
    i += size;
    return chunk;
  });
}

function normalizeCredit(c: ParsedCreditInput): Credit {
  return {
    id: crypto.randomUUID(),
    name: c.name,
    relationship: c.relationship,
    role: c.role,
    template: c.template,
    duration: Math.max(4, Math.min(8, c.duration ?? DURACION_DEFAULT)),
    order: 0,
    hasSurname: c.hasSurname ?? tieneApellido(c.name),
  };
}

export function agruparCreditos(
  parsedCredits: ParsedCreditInput[],
): AgrupamientoResult {
  const result: Credit[] = [];
  const warnings: Warning[] = [];

  const byCategory = new Map<string, Array<ParsedCreditInput & { kind: string; label: string }>>();

  for (const c of parsedCredits) {
    const cat = canonicalCategory(c.relationship);
    const role = c.role ?? cat.role;
    // Label en la key: "Padrinos" ≠ "Padrinos de Honor", "Chambelanes" ≠ "Damas y Chambelanes"
    const key = `${cat.kind}|${cat.label}|${role ?? ''}`;
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key)!.push({ ...c, role, kind: cat.kind, label: cat.label });
  }

  for (const [key, items] of byCategory.entries()) {
    const kind = items[0].kind;
    const label = items[0].label;
    const role = items[0].role;

    // Padres y Abuelos: siempre un video por cada entrada parseada
    // (una pareja unida con "y" ya es una sola entrada)
    if (kind === 'padres' || kind === 'abuelos') {
      for (const item of items) result.push(normalizeCredit(item));
      continue;
    }

    // Padrinos con función específica
    if (kind === 'padrinos' && role) {
      if (items.length > MAX_POR_VIDEO) {
        for (const grupo of repartir(items, MAX_POR_VIDEO)) {
          result.push({
            ...normalizeCredit(grupo[0]),
            name: grupo.map((i) => i.name).join(', '),
            relationship: label,
            role,
            hasSurname: grupo.every((i) => tieneApellido(i.name)),
            duration: DURACION_DEFAULT,
          });
        }
      } else {
        for (const item of items) {
          result.push({
            ...normalizeCredit(item),
            relationship: label,
            role,
            hasSurname: tieneApellido(item.name),
          });
        }
      }
      continue;
    }

    // Corte / Chambelanes / Damas / Padrinos sin función
    if (kind === 'corte' || kind === 'padrinos') {
      const conApellido = items.filter((it) => tieneApellido(it.name));
      const sinApellido = items.filter((it) => !tieneApellido(it.name));
      const hayMezcla = conApellido.length > 0 && sinApellido.length > 0;

      if (hayMezcla) {
        warnings.push({
          type: 'mezcla_apellido',
          message: `Mezcla de nombres con y sin apellido en categoría "${label}" — cada nombre va en su propio video`,
          context: key,
        });
        // Opción B: cada nombre genera su propio video individual
        for (const item of items) {
          result.push({
            ...normalizeCredit(item),
            relationship: label,
            hasSurname: tieneApellido(item.name),
          });
        }
        continue;
      }

      // Sin apellido → todos juntos en un solo video
      if (conApellido.length === 0) {
        result.push({
          ...normalizeCredit(items[0]),
          name: items.map((it) => it.name).join(', '),
          relationship: label,
          hasSurname: false,
          duration: DURACION_DEFAULT,
        });
        continue;
      }

      // ≤4 con apellido → un solo video
      if (items.length <= MAX_POR_VIDEO) {
        result.push({
          ...normalizeCredit(items[0]),
          name: items.map((it) => it.name).join(', '),
          relationship: label,
          hasSurname: true,
          duration: DURACION_DEFAULT,
        });
        continue;
      }

      // >4 con apellido → grupos equilibrados de máximo 4
      for (const grupo of repartir(conApellido, MAX_POR_VIDEO)) {
        result.push({
          ...normalizeCredit(grupo[0]),
          name: grupo.map((it) => it.name).join(', '),
          relationship: label,
          hasSurname: true,
          duration: DURACION_DEFAULT,
        });
      }
      if (sinApellido.length > 0) {
        result.push({
          ...normalizeCredit(sinApellido[0]),
          name: sinApellido.map((it) => it.name).join(', '),
          relationship: label,
          hasSurname: false,
          duration: DURACION_DEFAULT,
        });
      }
      continue;
    }

    // Otras categorías (quinceañera, otro): un video por entrada
    for (const item of items) result.push(normalizeCredit(item));
  }

  return { credits: result, warnings };
}
