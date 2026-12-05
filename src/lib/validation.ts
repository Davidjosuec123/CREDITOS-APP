import type { Credit, Event } from '../data/schema';
import {
  MAX_DURATION,
  MIN_DURATION,
  NAME_FONT_SIZE,
  RELATIONSHIP_FONT_SIZE,
  WIDTH,
} from '../data/schema';
import {
  FUNCIONES_CANANICAS,
  normalizarFuncion,
  tituloFuncion,
  type FuncionCanonica,
} from '../config/funciones';
import { DEFAULT_FADE_ON_CONFIG } from '../templates/fadeon';
import {
  anchoMaximoSeguro,
  calcularTamanoAjustado,
  factorAnchoMaximo,
  fontMeasure,
  medirAnchoTexto,
} from './autofit';
import {
  DEFAULT_NAME_FONT_FAMILY,
  DEFAULT_RELATIONSHIP_FONT_FAMILY,
} from '../data/fonts';
import { canonicalCategory } from './categories';
import { inferirGeneroPorNombre } from './gender';
import { distribuirEnGrupos, MAX_POR_GRUPO, MAX_SIN_DIVIDIR } from './grouping';

/** Tamaño mínimo legible del nombre antes de recomendar dividir el crédito. */
export const MIN_NAME_FONT_SIZE = 32;
/** Tamaño mínimo legible del subtítulo/categoría. */
export const MIN_RELATIONSHIP_FONT_SIZE = 18;

/** Debe coincidir con el tamaño de referencia de las fuentes de medición. */
const REFERENCE_FONT_SIZE = 100;

export type Severity = 'error' | 'warning' | 'info';

export type IssueCategory =
  | 'integridad'
  | 'duplicado'
  | 'ortografia'
  | 'parentesco'
  | 'funcion'
  | 'longitud'
  | 'distribucion';

export type CreditPatch = Partial<Pick<Credit, 'name' | 'relationship' | 'role' | 'duration'>>;

export type ValidationFix =
  | { kind: 'patches'; patches: Array<{ creditId: string; patch: CreditPatch }> }
  | { kind: 'merge'; creditIds: string[]; patch: CreditPatch }
  | { kind: 'split'; creditId: string; groups: string[] };

export interface IssueTarget {
  creditId: string;
  creditIndex: number;
  creditName: string;
  relationship: string;
  field?: 'name' | 'relationship' | 'role' | 'duration';
}

export interface ValidationIssue {
  id: string;
  severity: Severity;
  category: IssueCategory;
  title: string;
  message: string;
  suggestion?: string;
  targets: IssueTarget[];
  fix?: ValidationFix;
  /** Pista para ofrecer una sugerencia puntual de IA (nunca automática). */
  aiAssist?: 'unknown_function' | 'spelling' | 'kinship';
}

export interface ValidationSummary {
  errors: number;
  warnings: number;
  infos: number;
  /** Créditos sin errores ni advertencias activos. */
  correct: number;
  credits: number;
  needsConfirmation: boolean;
}

export interface ValidationResult {
  issues: ValidationIssue[];
  summary: ValidationSummary;
}

export interface ValidationOptions {
  width?: number;
  measureText?: (text: string, font: string) => number | undefined;
  minNameFontSize?: number;
  minRelationshipFontSize?: number;
  /** Fuente de nombres del proyecto; si falta, Trajan Pro. */
  nameFontFamily?: string;
  /** Fuente de categorías del proyecto; si falta, Lato. */
  relationshipFontFamily?: string;
}

export interface FitMeasurement {
  fontSize: number;
  width: number;
  overflow: boolean;
}

export interface CreditFitMeasurement {
  name: FitMeasurement;
  relationship: FitMeasurement;
}

interface PersonOccurrence {
  creditId: string;
  creditIndex: number;
  relationship: string;
  role?: string;
  person: string;
  key: string;
  functionKey: string;
}

interface FunctionInfo {
  text?: string;
  canonical?: FuncionCanonica;
}

function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:¿¡?¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Personas dentro de un crédito: separa comas y parejas ("A y B", "A & B"). */
export function separarPersonas(name: string): string[] {
  return name
    .split(/\s*,\s*|\s+(?:y|e|&)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Entradas del grupo: respeta "A y B" como una sola pareja (regla de agrupación). */
export function separarEntradas(name: string): string[] {
  return name
    .split(/\s*,\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Clave para comparar nombres ignorando mayúsculas, acentos y espacios. */
export function clavePersona(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function textoSegmentadoConVacios(name: string): string[] {
  return name
    .split(/\s*,\s*|\s+(?:y|e|&)\s+/i)
    .map((part) => part.trim());
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let previous = Array.from({ length: n + 1 }, (_, index) => index);
  for (let i = 1; i <= m; i++) {
    const current = new Array<number>(n + 1);
    current[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[n];
}

function targetOf(credit: Credit, index: number, field?: IssueTarget['field']): IssueTarget {
  return {
    creditId: credit.id,
    creditIndex: index,
    creditName: credit.name,
    relationship: credit.relationship,
    field,
  };
}

function uniqueTargets(targets: IssueTarget[]): IssueTarget[] {
  const seen = new Set<string>();
  const result: IssueTarget[] = [];
  for (const target of targets) {
    const key = `${target.creditId}:${target.field ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(target);
  }
  return result;
}

function fitText(
  text: string,
  baseFontSize: number,
  measureFont: string,
  maxWidth: number,
  measure: (text: string, font: string) => number | undefined,
): FitMeasurement {
  const measured = measure(text, measureFont);
  const params = {
    text,
    measuredWidth: measured ?? 0,
    referenceFontSize: REFERENCE_FONT_SIZE,
    baseFontSize,
    maxWidth,
    letterSpacingStartEm: DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm,
    letterSpacingEndEm: DEFAULT_FADE_ON_CONFIG.letterSpacingEndEm,
    zoomEndScale: DEFAULT_FADE_ON_CONFIG.zoomEndScale,
  };
  const fontSize = calcularTamanoAjustado(params);
  const width = fontSize * factorAnchoMaximo(params);
  return {
    fontSize,
    width,
    overflow: width > maxWidth + 0.5,
  };
}

/** Consulta el resultado del Auto-Fit para un crédito sin modificarlo. */
export function medirAjusteCredito(
  credit: Credit,
  options: ValidationOptions = {},
): CreditFitMeasurement {
  const measure = options.measureText ?? medirAnchoTexto;
  const maxWidth = anchoMaximoSeguro(options.width ?? WIDTH);
  const nameFont = fontMeasure(options.nameFontFamily ?? DEFAULT_NAME_FONT_FAMILY);
  const relationshipFont = fontMeasure(
    options.relationshipFontFamily ?? DEFAULT_RELATIONSHIP_FONT_FAMILY,
    true,
  );
  return {
    name: fitText(credit.name, NAME_FONT_SIZE, nameFont, maxWidth, measure),
    relationship: fitText(
      credit.relationship,
      RELATIONSHIP_FONT_SIZE,
      relationshipFont,
      maxWidth,
      measure,
    ),
  };
}

function detectarFuncion(credit: Credit): FunctionInfo {
  if (credit.role?.trim()) {
    const text = credit.role.trim();
    return { text, canonical: normalizarFuncion(text) };
  }

  const match = credit.relationship.match(/^\s*(?:padrinos?|madrinas?)\s+de\s+(.+)$/i);
  if (!match) return {};

  const text = match[1].trim();
  // "Padrinos de Honor" es una categoría genérica, no una función.
  if (normalize(text) === 'honor') return {};
  return { text, canonical: normalizarFuncion(text) };
}

function sugerirFuncion(text: string): FuncionCanonica | undefined {
  const normalized = normalize(text);
  if (!normalized) return undefined;

  let best: FuncionCanonica | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const [key, canonical] of Object.entries(FUNCIONES_CANANICAS)) {
    const candidate = normalize(key);
    if (candidate.length < 4) continue;
    const distance = levenshtein(normalized, candidate);
    const threshold = candidate.length >= 8 ? 2 : 1;
    if (distance <= threshold && distance < bestDistance) {
      best = canonical;
      bestDistance = distance;
    }
  }

  return best;
}

function replacePerson(name: string, personKey: string, replacement: string): string {
  const parts = name.split(/(\s*,\s*|\s+(?:y|e|&)\s+)/i);
  let changed = false;
  const next = parts.map((part, index) => {
    if (index % 2 === 1) return part;
    if (clavePersona(part) !== personKey) return part;
    changed = true;
    return replacement;
  });
  return changed ? next.join('') : name;
}

function severityRank(severity: Severity): number {
  if (severity === 'error') return 0;
  if (severity === 'warning') return 1;
  return 2;
}

function sortIssues(issues: ValidationIssue[]): ValidationIssue[] {
  return [...issues].sort((a, b) => {
    const bySeverity = severityRank(a.severity) - severityRank(b.severity);
    if (bySeverity !== 0) return bySeverity;
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.id.localeCompare(b.id);
  });
}

export function resumirValidacion(
  issues: readonly ValidationIssue[],
  credits: readonly Credit[],
): ValidationSummary {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const infos = issues.filter((issue) => issue.severity === 'info').length;

  const affected = new Set<string>();
  for (const issue of issues) {
    if (issue.severity === 'info') continue;
    for (const target of issue.targets) affected.add(target.creditId);
  }

  return {
    errors,
    warnings,
    infos,
    correct: credits.filter((credit) => !affected.has(credit.id)).length,
    credits: credits.length,
    needsConfirmation: errors > 0,
  };
}

export function validarEvento(
  event: Event | null | undefined,
  options: ValidationOptions = {},
): ValidationResult {
  return validarCreditos(event?.credits ?? [], {
    nameFontFamily: event?.nameFontFamily,
    relationshipFontFamily: event?.relationshipFontFamily,
    ...options,
  });
}

/**
 * Validador determinista. Solo lee los créditos: nunca los modifica ni aplica
 * sugerencias. Las correcciones se devuelven en `fix` para que la interfaz las
 * aplique únicamente con aprobación del usuario.
 */
export function validarCreditos(
  credits: readonly Credit[],
  options: ValidationOptions = {},
): ValidationResult {
  const issues: ValidationIssue[] = [];
  // Compatibilidad con proyectos antiguos: nunca asumir que estos campos
  // existen, pero tampoco mutar los créditos originales.
  credits = credits.map((credit) => ({
    ...credit,
    name: credit.name ?? '',
    relationship: credit.relationship ?? '',
  }));
  const minNameFontSize = options.minNameFontSize ?? MIN_NAME_FONT_SIZE;
  const minRelationshipFontSize =
    options.minRelationshipFontSize ?? MIN_RELATIONSHIP_FONT_SIZE;

  const fitById = new Map<string, CreditFitMeasurement>();
  const people = new Map<string, PersonOccurrence[]>();
  const ids = new Set<string>();

  if (credits.length === 0) {
    issues.push({
      id: 'project-empty',
      severity: 'error',
      category: 'integridad',
      title: 'Proyecto sin créditos',
      message: 'No hay ningún crédito para validar ni exportar.',
      suggestion: 'Agrega al menos un crédito antes de exportar.',
      targets: [],
    });
  }

  credits.forEach((credit, index) => {
    // Integridad básica
    if (ids.has(credit.id)) {
      issues.push({
        id: `integrity-duplicate-id:${credit.id}`,
        severity: 'error',
        category: 'integridad',
        title: 'Identificador duplicado',
        message: `El crédito #${index + 1} comparte id con otro crédito. Editar uno puede afectar al otro.`,
        suggestion: 'Duplica el crédito desde la lista para que reciba un id nuevo.',
        targets: [targetOf(credit, index)],
      });
    }
    ids.add(credit.id);

    const name = credit.name ?? '';
    if (!name.trim()) {
      issues.push({
        id: `integrity-empty-name:${credit.id}`,
        severity: 'error',
        category: 'integridad',
        title: 'Crédito sin nombre',
        message: `El crédito #${index + 1} no tiene nombre y se exportaría vacío.`,
        suggestion: 'Escribe un nombre o elimina el crédito.',
        targets: [targetOf(credit, index, 'name')],
      });
    } else {
      const segments = textoSegmentadoConVacios(name);
      if (segments.some((segment) => !segment)) {
        issues.push({
          id: `integrity-empty-segment:${credit.id}`,
          severity: 'error',
          category: 'integridad',
          title: 'Separador vacío en el nombre',
          message: `El crédito #${index + 1} tiene una coma o un "y" sin nombre. Puede haber una persona perdida.`,
          suggestion: 'Revisa el nombre y quita separadores vacíos.',
          targets: [targetOf(credit, index, 'name')],
        });
      }

      const normalizedSpaces = name.replace(/\s+/g, ' ').trim();
      if (normalizedSpaces !== name) {
        issues.push({
          id: `integrity-spaces:${credit.id}`,
          severity: 'info',
          category: 'integridad',
          title: 'Espacios innecesarios',
          message: `El crédito #${index + 1} tiene espacios dobles o al inicio/final.`,
          suggestion: `Usar "${normalizedSpaces}".`,
          targets: [targetOf(credit, index, 'name')],
          fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { name: normalizedSpaces } }] },
        });
      }
    }

    if (!credit.relationship?.trim()) {
      issues.push({
        id: `integrity-empty-relationship:${credit.id}`,
        severity: 'warning',
        category: 'integridad',
        title: 'Crédito sin categoría',
        message: `El crédito #${index + 1} no tiene parentesco ni función.`,
        suggestion: 'Escribe una categoría para dar contexto en el video.',
        targets: [targetOf(credit, index, 'relationship')],
      });
    }

    if (credit.duration < MIN_DURATION || credit.duration > MAX_DURATION) {
      const duration = Math.max(MIN_DURATION, Math.min(MAX_DURATION, credit.duration || 5));
      issues.push({
        id: `integrity-duration:${credit.id}`,
        severity: 'warning',
        category: 'integridad',
        title: 'Duración fuera de rango',
        message: `El crédito #${index + 1} dura ${credit.duration} s; el rango permitido es ${MIN_DURATION}–${MAX_DURATION} s.`,
        suggestion: `Ajustar la duración a ${duration} s.`,
        targets: [targetOf(credit, index, 'duration')],
        fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { duration } }] },
      });
    }

    // Longitud y Auto-Fit
    const fit = medirAjusteCredito(credit, options);
    fitById.set(credit.id, fit);
    const entries = separarEntradas(name);
    const canSplit = entries.length > MAX_SIN_DIVIDIR;

    if (fit.name.fontSize <= minNameFontSize + 0.01 || fit.name.overflow) {
      const groups = canSplit ? distribuirEnGrupos(entries).map((group) => group.join(', ')) : undefined;
      issues.push({
        id: `long-name:${credit.id}`,
        severity: 'warning',
        category: 'longitud',
        title: 'Nombre demasiado largo',
        message: `El nombre necesita ${fit.name.fontSize.toFixed(1)} px para caber en una línea; el mínimo legible es ${minNameFontSize} px.`,
        suggestion: canSplit
          ? `Dividir el grupo en ${groups!.map((group) => separarEntradas(group).length).join(' + ')} personas.`
          : 'Acorta los nombres o reduce la cantidad de personas del crédito.',
        targets: [targetOf(credit, index, 'name')],
        fix: groups ? { kind: 'split', creditId: credit.id, groups } : undefined,
      });
    }

    if (
      fit.relationship.fontSize <= minRelationshipFontSize + 0.01 ||
      fit.relationship.overflow
    ) {
      issues.push({
        id: `long-relationship:${credit.id}`,
        severity: 'warning',
        category: 'longitud',
        title: 'Categoría demasiado larga',
        message: `La categoría necesita ${fit.relationship.fontSize.toFixed(1)} px; el mínimo legible es ${minRelationshipFontSize} px.`,
        suggestion: 'Acorta el título de la categoría o usa una función del catálogo.',
        targets: [targetOf(credit, index, 'relationship')],
      });
    }

    // Ocurrencias por persona para duplicados y ortografía
    const functionInfo = detectarFuncion(credit);
    const functionKey = functionInfo.canonical
      ? `function:${functionInfo.canonical}`
      : `relationship:${normalize(credit.relationship)}`;

    for (const person of separarPersonas(name)) {
      const personKey = clavePersona(person);
      if (!personKey) continue;
      const occurrence: PersonOccurrence = {
        creditId: credit.id,
        creditIndex: index,
        relationship: credit.relationship,
        role: credit.role,
        person,
        key: personKey,
        functionKey,
      };
      const list = people.get(personKey);
      if (list) list.push(occurrence);
      else people.set(personKey, [occurrence]);
    }

    // Funciones desconocidas
    if (functionInfo.text && !functionInfo.canonical) {
      const suggested = sugerirFuncion(functionInfo.text);
      const target = targetOf(credit, index, credit.role ? 'role' : 'relationship');
      if (suggested) {
        const relationship = tituloFuncion(suggested, credit.gender ?? inferirGeneroPorNombre(credit.name));
        issues.push({
          id: `unknown-function:${credit.id}`,
          severity: 'warning',
          category: 'funcion',
          title: 'Función desconocida',
          message: `"${functionInfo.text}" no existe en el catálogo de funciones.`,
          suggestion: `¿Quisiste decir "${relationship}"? También puedes conservarla como función personalizada.`,
          targets: [target],
          fix: {
            kind: 'patches',
            patches: [{ creditId: credit.id, patch: { role: suggested, relationship } }],
          },
        });
      } else {
        issues.push({
          id: `unknown-function:${credit.id}`,
          severity: 'warning',
          category: 'funcion',
          title: 'Función desconocida',
          message: `"${functionInfo.text}" no existe en el catálogo y se conservará como función personalizada.`,
          suggestion: 'Confirma que el nombre es correcto o pide una sugerencia puntual a la IA.',
          targets: [target],
          aiAssist: 'unknown_function',
        });
      }
    }

    const category = canonicalCategory(credit.relationship);
    if (
      category.kind === 'otro' &&
      credit.relationship.trim() &&
      !functionInfo.canonical
    ) {
      issues.push({
        id: `unknown-category:${credit.id}`,
        severity: 'info',
        category: 'funcion',
        title: 'Categoría fuera del catálogo',
        message: `"${credit.relationship}" no es una categoría conocida; se usará tal cual.`,
        suggestion: 'Si es una categoría personalizada, puedes ignorar este aviso.',
        targets: [targetOf(credit, index, 'relationship')],
      });
    }

    // Parentesco: función específica
    const role = functionInfo.canonical;
    if (role) {
      const inferredGender = credit.gender ?? inferirGeneroPorNombre(credit.name);
      const relationship = credit.relationship.trim();
      const startsPadrino = /^padrino\b/i.test(relationship);
      const startsMadrina = /^madrina\b/i.test(relationship);
      const startsPadrinos = /^padrinos\b/i.test(relationship);
      const startsMadrinas = /^madrinas\b/i.test(relationship);

      if (!startsPadrino && !startsMadrina && !startsPadrinos && !startsMadrinas) {
        const expected = tituloFuncion(role, inferredGender);
        issues.push({
          id: `role-title:${credit.id}`,
          severity: 'warning',
          category: 'parentesco',
          title: 'Título sin la función',
          message: `La categoría "${relationship}" no menciona la función "${role}", pero el crédito sí la tiene guardada.`,
          suggestion: `Usar "${expected}".`,
          targets: [targetOf(credit, index, 'relationship')],
          fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { relationship: expected } }] },
        });
      } else if (inferredGender === 'female' && startsPadrino && !startsPadrinos) {
        const expected = tituloFuncion(role, 'female');
        issues.push({
          id: `role-gender:${credit.id}`,
          severity: 'warning',
          category: 'parentesco',
          title: 'Padrino con nombre femenino',
          message: `"${credit.name}" aparece como padrino, pero el nombre se interpreta como femenino.`,
          suggestion: `Usar "${expected}" si corresponde.`,
          targets: [targetOf(credit, index, 'relationship')],
          fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { relationship: expected } }] },
          aiAssist: 'kinship',
        });
      } else if (inferredGender === 'male' && startsMadrina && !startsMadrinas) {
        const expected = tituloFuncion(role, 'male');
        issues.push({
          id: `role-gender:${credit.id}`,
          severity: 'warning',
          category: 'parentesco',
          title: 'Madrina con nombre masculino',
          message: `"${credit.name}" aparece como madrina, pero el nombre se interpreta como masculino.`,
          suggestion: `Usar "${expected}" si corresponde.`,
          targets: [targetOf(credit, index, 'relationship')],
          fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { relationship: expected } }] },
          aiAssist: 'kinship',
        });
      } else if (
        inferredGender &&
        (startsPadrinos || startsMadrinas) &&
        separarPersonas(credit.name).length === 1
      ) {
        const expected = tituloFuncion(role, inferredGender);
        if (normalize(expected) !== normalize(relationship)) {
          issues.push({
            id: `role-plural:${credit.id}`,
            severity: 'info',
            category: 'parentesco',
            title: 'Título en plural para una persona',
            message: `"${relationship}" está en plural, pero el crédito tiene una sola persona.`,
            suggestion: `Usar "${expected}".`,
            targets: [targetOf(credit, index, 'relationship')],
            fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { relationship: expected } }] },
          });
        }
      }

      const persons = separarPersonas(credit.name);
      if (persons.length > 1) {
        issues.push({
          id: `role-multiple:${credit.id}`,
          severity: 'warning',
          category: 'parentesco',
          title: 'Función específica con varias personas',
          message: `El crédito #${index + 1} tiene ${persons.length} personas, pero las funciones específicas van una por crédito.`,
          suggestion: 'Separar cada persona en su propio crédito.',
          targets: [targetOf(credit, index, 'name')],
          fix: { kind: 'split', creditId: credit.id, groups: persons },
        });
      }
    } else if (
      category.kind === 'padrinos' &&
      /^Padrinos\b/i.test(credit.relationship)
    ) {
      const persons = separarPersonas(credit.name);
      const genders = persons.map((person) => inferirGeneroPorNombre(person));
      const allFemale =
        credit.gender === 'female' ||
        (genders.length > 0 && genders.every((gender) => gender === 'female'));
      if (allFemale) {
        const relationship = credit.relationship.replace(/^Padrinos/i, 'Madrinas');
        issues.push({
          id: `generic-gender:${credit.id}`,
          severity: 'info',
          category: 'parentesco',
          title: 'Todas son madrinas',
          message: `El crédito #${index + 1} está titulado "Padrinos", pero todas las personas parecen mujeres.`,
          suggestion: `Usar "${relationship}".`,
          targets: [targetOf(credit, index, 'relationship')],
          fix: { kind: 'patches', patches: [{ creditId: credit.id, patch: { relationship } }] },
        });
      }
    }

    // Padres con una sola persona
    if (normalize(credit.relationship) === 'padres' && separarPersonas(credit.name).length < 2) {
      issues.push({
        id: `parents-single:${credit.id}`,
        severity: 'info',
        category: 'parentesco',
        title: 'Padres con una sola persona',
        message: `El crédito #${index + 1} se titula "Padres" pero solo contiene una persona.`,
        suggestion: 'Revisa si falta la pareja o si la categoría debería ser "Padre" o "Madre".',
        targets: [targetOf(credit, index, 'relationship')],
      });
    }
  });

  // Duplicados de nombre
  for (const [personKey, occurrences] of people) {
    if (occurrences.length < 2) continue;
    const functions = new Set(occurrences.map((occurrence) => occurrence.functionKey));
    const sameFunction = functions.size === 1;
    const places = occurrences
      .map((occurrence) => `#${occurrence.creditIndex + 1} (${occurrence.relationship || 'sin categoría'})`)
      .join(', ');
    issues.push({
      id: `${sameFunction ? 'duplicate' : 'same-person'}:${personKey}`,
      severity: sameFunction ? 'warning' : 'info',
      category: 'duplicado',
      title: sameFunction ? 'Nombre duplicado' : 'Misma persona en varias funciones',
      message: `"${occurrences[0].person}" aparece en ${places}.`,
      suggestion: sameFunction
        ? 'Si es una repetición accidental, elimina una. Si es intencional, ignora este aviso.'
        : 'Es válido si la persona participa en funciones distintas; ignora este aviso si es correcto.',
      targets: uniqueTargets(
        occurrences.map((occurrence) =>
          targetOf(credits[occurrence.creditIndex], occurrence.creditIndex, 'name'),
        ),
      ),
    });
  }

  // Posibles errores ortográficos entre nombres parecidos
  const uniquePeople = [...people.entries()].map(([key, occurrences]) => ({
    key,
    person: occurrences[0].person,
    count: occurrences.length,
    occurrences,
  }));

  for (let i = 0; i < uniquePeople.length; i++) {
    for (let j = i + 1; j < uniquePeople.length; j++) {
      const a = uniquePeople[i];
      const b = uniquePeople[j];
      const minLength = Math.min(a.key.length, b.key.length);
      if (minLength < 5) continue;

      const maxLength = Math.max(a.key.length, b.key.length);
      const distance = levenshtein(a.key, b.key);
      const threshold = maxLength >= 9 ? 2 : 1;
      if (distance === 0 || distance > threshold || distance / maxLength > 0.22) continue;

      const orderedKeys = [a.key, b.key].sort();
      const dominant = a.count === b.count ? null : a.count > b.count ? a : b;
      const variant = dominant ? (dominant === a ? b : a) : null;

      let fix: ValidationFix | undefined;
      if (dominant && variant) {
        const patches = new Map<string, CreditPatch>();
        for (const occurrence of variant.occurrences) {
          const current = patches.get(occurrence.creditId);
          const currentName = current?.name ?? credits.find((credit) => credit.id === occurrence.creditId)?.name;
          if (currentName === undefined) continue;
          const nextName = replacePerson(currentName, variant.key, dominant.person);
          if (nextName !== currentName) {
            patches.set(occurrence.creditId, { name: nextName });
          }
        }
        if (patches.size > 0) {
          fix = {
            kind: 'patches',
            patches: [...patches.entries()].map(([creditId, patch]) => ({ creditId, patch })),
          };
        }
      }

      issues.push({
        id: `typo:${orderedKeys.join('|')}`,
        severity: 'warning',
        category: 'ortografia',
        title: 'Nombres muy parecidos',
        message: `"${a.person}" y "${b.person}" se parecen demasiado; podrían ser la misma persona escrita de forma distinta.`,
        suggestion: dominant
          ? `¿Quisiste escribir "${dominant.person}"? Revisa antes de aplicar.`
          : `Revisa cuál es la forma correcta: "${a.person}" o "${b.person}".`,
        targets: uniqueTargets([
          ...a.occurrences.map((occurrence) =>
            targetOf(credits[occurrence.creditIndex], occurrence.creditIndex, 'name'),
          ),
          ...b.occurrences.map((occurrence) =>
            targetOf(credits[occurrence.creditIndex], occurrence.creditIndex, 'name'),
          ),
        ]),
        fix,
        aiAssist: fix ? undefined : 'spelling',
      });
    }
  }

  // Errores tipográficos sospechosos evidentes (letra repetida 3+ veces)
  for (const unique of uniquePeople) {
    const token = unique.person.split(/\s+/).find((word) => /([a-záéíóúñ])\1{2,}/i.test(word));
    if (!token) continue;
    issues.push({
      id: `typo-repeat:${unique.key}`,
      severity: 'warning',
      category: 'ortografia',
      title: 'Posible error ortográfico',
      message: `"${token}" tiene una letra repetida de forma sospechosa.`,
      suggestion: 'Revisa el nombre o pide una sugerencia puntual a la IA.',
      targets: uniqueTargets(
        unique.occurrences.map((occurrence) =>
          targetOf(credits[occurrence.creditIndex], occurrence.creditIndex, 'name'),
        ),
      ),
      aiAssist: 'spelling',
    });
  }

  // Padres: papá y mamá separados deberían formar una pareja (regla 1)
  const fathers: Array<{ credit: Credit; index: number }> = [];
  const mothers: Array<{ credit: Credit; index: number }> = [];
  credits.forEach((credit, index) => {
    const relationship = normalize(credit.relationship);
    const persons = separarPersonas(credit.name);
    if (persons.length !== 1) return;
    if (relationship === 'padre' || relationship === 'papa') fathers.push({ credit, index });
    if (relationship === 'madre' || relationship === 'mama') mothers.push({ credit, index });
  });

  const pairCount = Math.min(fathers.length, mothers.length);
  for (let i = 0; i < pairCount; i++) {
    const first = fathers[i];
    const second = mothers[i];
    const ordered = first.index <= second.index ? [first, second] : [second, first];
    const name = `${ordered[0].credit.name} y ${ordered[1].credit.name}`;
    issues.push({
      id: `parents-pair:${first.credit.id}:${second.credit.id}`,
      severity: 'warning',
      category: 'parentesco',
      title: 'Papá y mamá en créditos separados',
      message: `Los créditos #${first.index + 1} y #${second.index + 1} parecen ser el padre y la madre, pero están separados.`,
      suggestion: `Unirlos en un solo crédito "${name}" con categoría "Padres".`,
      targets: [targetOf(first.credit, first.index, 'relationship'), targetOf(second.credit, second.index, 'relationship')],
      fix: {
        kind: 'merge',
        creditIds: [first.credit.id, second.credit.id],
        patch: { name, relationship: 'Padres' },
      },
    });
  }

  for (const leftover of [...fathers.slice(pairCount), ...mothers.slice(pairCount)]) {
    issues.push({
      id: `parents-incomplete:${leftover.credit.id}`,
      severity: 'info',
      category: 'parentesco',
      title: 'Padre o madre sin pareja',
      message: `El crédito #${leftover.index + 1} ("${leftover.credit.relationship}") no tiene pareja; se conserva tal cual.`,
      suggestion: 'Si falta una persona, agrégala; si es intencional, ignora este aviso.',
      targets: [targetOf(leftover.credit, leftover.index, 'relationship')],
      aiAssist: 'kinship',
    });
  }

  // Distribución de grupos: corte/chambelanes y padrinos genéricos
  interface DistributionGroup {
    key: string;
    label: string;
    credits: Array<{ credit: Credit; index: number }>;
  }
  const distributionGroups = new Map<string, DistributionGroup>();

  credits.forEach((credit, index) => {
    const category = canonicalCategory(credit.relationship);
    const functionInfo = detectarFuncion(credit);
    const isGroup =
      category.kind === 'corte' ||
      (category.kind === 'padrinos' && !functionInfo.canonical);
    if (!isGroup) return;

    const key = `${category.kind}|${category.label}|${functionInfo.canonical ?? ''}`;
    const group = distributionGroups.get(key);
    if (group) group.credits.push({ credit, index });
    else distributionGroups.set(key, { key, label: category.label, credits: [{ credit, index }] });
  });

  for (const group of distributionGroups.values()) {
    const entries = group.credits.map(({ credit }) => separarEntradas(credit.name));
    const sizes = entries.map((list) => list.length);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (total === 0) continue;

    if (group.credits.length === 1) {
      if (total > MAX_SIN_DIVIDIR) {
        const groups = distribuirEnGrupos(entries[0]).map((list) => list.join(', '));
        issues.push({
          id: `distribution-single:${group.key}`,
          severity: 'warning',
          category: 'distribucion',
          title: 'Grupo demasiado grande',
          message: `"${group.label}" tiene ${total} personas en un solo crédito; la regla lo divide en grupos de 2–3.`,
          suggestion: `Dividir en ${groups.map((item) => separarEntradas(item).length).join(' + ')} personas.`,
          targets: group.credits.map(({ credit, index }) => targetOf(credit, index, 'name')),
          fix: { kind: 'split', creditId: group.credits[0].credit.id, groups },
        });
      }
      continue;
    }

    if (total <= MAX_SIN_DIVIDIR) {
      issues.push({
        id: `distribution-unnecessary:${group.key}`,
        severity: 'warning',
        category: 'distribucion',
        title: 'Grupo dividido sin necesidad',
        message: `"${group.label}" suma ${total} personas en ${group.credits.length} créditos; con 4 o menos debería ser un solo video.`,
        suggestion: 'Revisa si la división fue intencional; si no, une los nombres en un solo crédito.',
        targets: group.credits.map(({ credit, index }) => targetOf(credit, index, 'name')),
      });
      continue;
    }

    const expected = distribuirEnGrupos(
      Array.from({ length: total }, (_, index) => index),
    )
      .map((list) => list.length)
      .sort((a, b) => a - b);
    const actual = [...sizes].sort((a, b) => a - b);
    const matches =
      expected.length === actual.length && expected.every((size, index) => size === actual[index]);

    if (!matches) {
      issues.push({
        id: `distribution-uneven:${group.key}`,
        severity: 'warning',
        category: 'distribucion',
        title: 'Distribución no equilibrada',
        message: `"${group.label}" está repartido como ${actual.join(' + ')}; con ${total} personas la regla indica ${expected.join(' + ')}.`,
        suggestion: `Repartir en grupos de ${expected.join(' + ')} personas, conservando el orden.`,
        targets: group.credits.map(({ credit, index }) => targetOf(credit, index, 'name')),
      });
    } else if (sizes.some((size) => size > MAX_POR_GRUPO)) {
      issues.push({
        id: `distribution-max:${group.key}`,
        severity: 'warning',
        category: 'distribucion',
        title: 'Grupo por encima del máximo',
        message: `"${group.label}" tiene un crédito con ${Math.max(...sizes)} personas; el máximo por grupo es ${MAX_POR_GRUPO}.`,
        suggestion: 'Revisa la distribución para no superar 3 personas por video.',
        targets: group.credits.map(({ credit, index }) => targetOf(credit, index, 'name')),
      });
    }
  }

  // Personas duplicadas dentro de la misma categoría ya se avisaron arriba.
  // Un grupo con separadores vacíos se marcó como error de integridad.
  void fitById;

  const sorted = sortIssues(issues);
  return {
    issues: sorted,
    summary: resumirValidacion(sorted, credits),
  };
}
