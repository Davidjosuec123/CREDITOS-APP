import type { Credit, Gender, TemplateId } from '../data/schema';
import { canonicalCategory } from './categories';
import { normalizarFuncion, tituloFuncion, type FuncionCanonica } from '../config/funciones';
import {
  esNombreConjunto,
  resolverGenero,
  resolverGeneroPadre,
  type FuentesGenero,
} from './gender';

/** Máximo de personas por video cuando hay que dividir. */
export const MAX_POR_GRUPO = 3;
/** Hasta esta cantidad de personas se mantiene un solo video (5 → 2+3). */
export const MAX_SIN_DIVIDIR = 4;
export const DURACION_DEFAULT = 5;

export type WarningType =
  | 'mezcla_apellido'
  | 'genero_ambiguo'
  | 'nombre_duplicado';

export interface Warning {
  type: WarningType | string;
  message: string;
  context?: string;
}

export interface AgrupamientoResult {
  credits: Credit[];
  warnings: Warning[];
}

export interface ParsedCreditInput {
  name: string;
  relationship: string;
  role?: string;
  /** Género explícito (IA o JSON). */
  gender?: Gender;
  /** Género deducido de una cabecera singular. */
  declaredGender?: Gender;
  hasSurname?: boolean;
  template: TemplateId;
  duration?: number;
}

interface ItemConMeta extends ParsedCreditInput {
  kind: string;
  label: string;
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

/**
 * Divide una lista en grupos equilibrados de máximo 3 personas.
 * - 1 a 4 → un solo grupo (aunque 4 supere 3).
 * - 5 o más → grupos de 2 o 3, con los grupos pequeños primero:
 *   5 → 2+3, 6 → 3+3, 7 → 2+2+3, 8 → 2+3+3, 10 → 2+2+3+3.
 * Mantiene el orden original y nunca descarta ni duplica elementos.
 */
export function distribuirEnGrupos<T>(items: T[]): T[][] {
  if (items.length === 0) return [];
  if (items.length <= MAX_SIN_DIVIDIR) return [items];

  const cantidadGrupos = Math.ceil(items.length / MAX_POR_GRUPO);
  const base = Math.floor(items.length / cantidadGrupos);
  const extra = items.length % cantidadGrupos;
  const tamanos = [
    ...Array.from({ length: cantidadGrupos - extra }, () => base),
    ...Array.from({ length: extra }, () => base + 1),
  ];

  let inicio = 0;
  return tamanos.map((tamano) => {
    const grupo = items.slice(inicio, inicio + tamano);
    inicio += tamano;
    return grupo;
  });
}

function normalizarNombreClave(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarRol(role: string | undefined, fallback?: FuncionCanonica): string | undefined {
  if (!role) return fallback;
  return normalizarFuncion(role) ?? role;
}

function fuentesDe(item: ParsedCreditInput): FuentesGenero {
  return {
    gender: item.gender,
    name: item.name,
    declaredGender: item.declaredGender,
    relationship: item.relationship,
  };
}

function normalizeCredit(c: ParsedCreditInput): Credit {
  return {
    id: crypto.randomUUID(),
    name: c.name,
    relationship: c.relationship,
    role: c.role,
    gender: resolverGenero(fuentesDe(c)),
    template: c.template,
    duration: Math.max(4, Math.min(8, c.duration ?? DURACION_DEFAULT)),
    order: 0,
    hasSurname: c.hasSurname ?? tieneApellido(c.name),
  };
}

function creditDeGrupo(
  grupo: ItemConMeta[],
  relationship: string,
  extra: Partial<Credit> = {},
): Credit {
  const name = grupo.map((item) => item.name).join(', ');
  return {
    ...normalizeCredit(grupo[0]),
    name,
    relationship,
    gender: undefined,
    hasSurname: grupo.some((item) => tieneApellido(item.name)),
    duration: DURACION_DEFAULT,
    ...extra,
  };
}

/**
 * REGLA 1: Papá/Mamá (o Padre/Madre) en entradas separadas forman UNA pareja.
 * Solo se empareja cuando hay evidencia de género de padre/madre (cabecera
 * singular o `gender` explícito); un bloque genérico "Padres: A, B" conserva
 * el comportamiento anterior (una entrada por persona).
 */
function agruparPadres(items: ItemConMeta[]): Credit[] {
  const entradas = items.map((item, index) => ({ item, index }));
  const salidas: Array<{ index: number; credit: Credit }> = [];
  const sueltos: Array<{ item: ItemConMeta; index: number }> = [];

  for (const entrada of entradas) {
    if (esNombreConjunto(entrada.item.name)) {
      salidas.push({
        index: entrada.index,
        credit: {
          ...normalizeCredit(entrada.item),
          relationship: 'Padres',
          gender: undefined,
          hasSurname: tieneApellido(entrada.item.name),
        },
      });
    } else {
      sueltos.push(entrada);
    }
  }

  const conGenero = sueltos.map((entrada) => ({
    ...entrada,
    genero: resolverGeneroPadre({
      gender: entrada.item.gender,
      declaredGender: entrada.item.declaredGender,
      name: entrada.item.name,
    }),
  }));

  // Solo se empareja si el texto declaró una cabecera singular (Padre/Madre/
  // Papá/Mamá). "Padres: María García, José López" conserva una entrada por
  // persona para no cambiar proyectos existentes. El `gender` individual de la
  // IA no basta por sí solo para inventar una pareja.
  const hayEvidenciaDePadre = sueltos.some((entrada) => Boolean(entrada.item.declaredGender));

  if (!hayEvidenciaDePadre) {
    // Sin evidencia no se inventan parejas: se mantiene una entrada por persona.
    for (const entrada of conGenero) {
      salidas.push({ index: entrada.index, credit: normalizeCredit(entrada.item) });
    }
  } else {
    const hombres = conGenero.filter((e) => e.genero === 'male');
    const mujeres = conGenero.filter((e) => e.genero === 'female');
    const usados = new Set<number>();
    const parejas: Array<[typeof conGenero[number], typeof conGenero[number]]> = [];
    const totalParejas = Math.min(hombres.length, mujeres.length);

    for (let i = 0; i < totalParejas; i++) {
      const hombre = hombres[i];
      const mujer = mujeres[i];
      parejas.push([hombre, mujer]);
      usados.add(hombre.index);
      usados.add(mujer.index);
    }

    for (const [a, b] of parejas) {
      const primero = a.index <= b.index ? a : b;
      const segundo = a.index <= b.index ? b : a;
      const name = `${primero.item.name} y ${segundo.item.name}`;
      salidas.push({
        index: primero.index,
        credit: {
          ...normalizeCredit(primero.item),
          name,
          relationship: 'Padres',
          gender: undefined,
          hasSurname: tieneApellido(name),
          duration: DURACION_DEFAULT,
        },
      });
    }

    for (const entrada of conGenero) {
      if (usados.has(entrada.index)) continue;
      const relationship =
        entrada.genero === 'male'
          ? 'Padre'
          : entrada.genero === 'female'
            ? 'Madre'
            : entrada.item.relationship;
      salidas.push({
        index: entrada.index,
        credit: { ...normalizeCredit(entrada.item), relationship },
      });
    }
  }

  salidas.sort((a, b) => a.index - b.index);
  return salidas.map((s) => s.credit);
}

function etiquetaPadrinosGenerica(label: string, generos: Array<Gender | undefined>): string {
  const soloMujeres = generos.length > 0 && generos.every((g) => g === 'female');
  if (!soloMujeres) return label;
  if (/^Padrinos\b/i.test(label)) return label.replace(/^Padrinos/i, 'Madrinas');
  return label;
}

function generoComun(generos: Array<Gender | undefined>): Gender | undefined {
  // Si falta el género de una sola persona, el crédito completo es ambiguo:
  // no se puede afirmar que todos sean del mismo género.
  if (generos.some((g) => !g)) return undefined;
  const unicos = new Set(generos as Gender[]);
  return unicos.size === 1 ? [...unicos][0] : undefined;
}

/**
 * REGLA 2: Padrinos/Madrinas genéricos. Se juntan todos los nombres, se
 * eliminan duplicados y, si hay más de 5, se distribuyen en grupos de 2-3.
 * Sin tope de 4 y sin dividir por apellidos.
 */
function agruparPadrinosGenericos(
  items: ItemConMeta[],
  label: string,
  warnings: Warning[],
): Credit[] {
  const vistos = new Set<string>();
  const unicos: ItemConMeta[] = [];
  let huboDuplicado = false;

  for (const item of items) {
    const clave = normalizarNombreClave(item.name);
    if (!clave) continue;
    if (vistos.has(clave)) {
      huboDuplicado = true;
      continue;
    }
    vistos.add(clave);
    unicos.push(item);
  }

  if (huboDuplicado) {
    warnings.push({
      type: 'nombre_duplicado',
      message: `Nombre duplicado en "${label}". Se conservó una sola vez.`,
      context: label,
    });
  }

  if (unicos.length === 0) return [];

  const generos = unicos.map((item) => resolverGenero(fuentesDe(item)));
  const sinGenero = unicos
    .filter((_, index) => !generos[index])
    .map((item) => item.name);
  if (sinGenero.length > 0) {
    warnings.push({
      type: 'genero_ambiguo',
      message: `No se pudo determinar el género de ${sinGenero.map((n) => `"${n}"`).join(', ')} en "${label}". Revisa si son padrinos o madrinas.`,
      context: label,
    });
  }

  const relationship = etiquetaPadrinosGenerica(label, generos);
  return distribuirEnGrupos(unicos).map((grupo) => {
    const generosGrupo = grupo.map((item) => resolverGenero(fuentesDe(item)));
    return creditDeGrupo(grupo, relationship, {
      role: undefined,
      gender: generoComun(generosGrupo),
    });
  });
}

/**
 * REGLA 3: Padrinos/Madrinas con función específica → un crédito por persona.
 * El título visible usa Padrino/Madrina según el género; `role` conserva la función.
 */
function agruparPadrinosConFuncion(
  items: ItemConMeta[],
  role: string,
  warnings: Warning[],
): Credit[] {
  return items.map((item) => {
    const gender = resolverGenero(fuentesDe(item));
    if (!gender && !esNombreConjunto(item.name)) {
      warnings.push({
        type: 'genero_ambiguo',
        message: `No se pudo determinar el género de "${item.name}" para "${tituloFuncion(role, gender)}". Revisa si es padrino o madrina.`,
        context: item.name,
      });
    }
    return {
      ...normalizeCredit(item),
      relationship: tituloFuncion(role, gender),
      role,
      gender,
      hasSurname: tieneApellido(item.name),
    };
  });
}

/**
 * Chambelanes, corte de honor, cortejo y demás categorías grupales: hasta 5
 * personas en un video; más de 5 se reparten en grupos equilibrados de 2-3.
 * No se divide por apellidos (los nombres se conservan tal cual).
 */
function agruparCorte(items: ItemConMeta[], label: string): Credit[] {
  return distribuirEnGrupos(items).map((grupo) => creditDeGrupo(grupo, label));
}

export function agruparCreditos(parsedCredits: ParsedCreditInput[]): AgrupamientoResult {
  const result: Credit[] = [];
  const warnings: Warning[] = [];

  const byCategory = new Map<string, ItemConMeta[]>();

  for (const c of parsedCredits) {
    const cat = canonicalCategory(c.relationship);
    const role = normalizarRol(c.role, cat.role);
    // Los padres se agrupan por kind (no por etiqueta) para poder unir
    // "Papá:" con "Mamá:". El resto conserva la etiqueta en la clave:
    // "Padrinos" ≠ "Padrinos de Honor", "Chambelanes" ≠ "Damas y Chambelanes".
    const key = cat.kind === 'padres' ? 'padres' : `${cat.kind}|${cat.label}|${role ?? ''}`;
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key)!.push({
      ...c,
      role,
      kind: cat.kind,
      label: cat.label,
      declaredGender: c.declaredGender ?? cat.declaredGender,
    });
  }

  for (const items of byCategory.values()) {
    const kind = items[0].kind;
    const label = items[0].label;
    const role = items[0].role;

    if (kind === 'padres') {
      result.push(...agruparPadres(items));
      continue;
    }

    // Abuelos: se mantiene un video por cada entrada parseada.
    if (kind === 'abuelos') {
      for (const item of items) result.push(normalizeCredit(item));
      continue;
    }

    // Padrinos con función específica: cada persona, título con género.
    if (kind === 'padrinos' && role) {
      result.push(...agruparPadrinosConFuncion(items, role, warnings));
      continue;
    }

    // Padrinos/Madrinas genéricos: juntos y distribuidos si superan 5.
    if (kind === 'padrinos') {
      result.push(...agruparPadrinosGenericos(items, label, warnings));
      continue;
    }

    // Corte / Chambelanes / Damas / Cortejos: distribución equilibrada.
    if (kind === 'corte') {
      result.push(...agruparCorte(items, label));
      continue;
    }

    // Otras categorías (quinceañera, otro): un video por entrada.
    for (const item of items) result.push(normalizeCredit(item));
  }

  return { credits: result, warnings };
}
