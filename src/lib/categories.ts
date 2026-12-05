import { FUNCIONES_CANANICAS, type FuncionCanonica } from '../config/funciones';
import type { Gender } from '../data/schema';

export type CreditKind =
  | 'padres'
  | 'abuelos'
  | 'corte'
  | 'padrinos'
  | 'quinceanera'
  | 'hermanos'
  | 'recuerdo'
  | 'otro';

export interface CanonicalCategory {
  kind: CreditKind;
  label: string;
  role?: FuncionCanonica;
  /** Género que declara la cabecera, solo si es singular ("Madre", "Padrino"...). */
  declaredGender?: Gender;
}

const HEADERS_NORMALIZADOS: Record<string, CreditKind> = {
  // Padres / abuelos
  madre: 'padres',
  padre: 'padres',
  papa: 'padres',
  papas: 'padres',
  padres: 'padres',
  mama: 'padres',
  mamas: 'padres',
  abuelo: 'abuelos',
  abuela: 'abuelos',
  abuelos: 'abuelos',
  abuelas: 'abuelos',
  'abuelos dela quinceañera': 'abuelos',
  'abuelos de la quinceañera': 'abuelos',
  'abuelos dela quinceanera': 'abuelos',
  'abuelos de la quinceanera': 'abuelos',
  // Quinceañera / quinceañero
  quinceañera: 'quinceanera',
  quinceanera: 'quinceanera',
  quinceañero: 'quinceanera',
  quinceanero: 'quinceanera',
  // Hermanos
  hermanos: 'hermanos',
  'hermanos de quinceañera': 'hermanos',
  'hermanos de quinceanera': 'hermanos',
  hermano: 'hermanos',
  hermana: 'hermanos',
  // Niña de recuerdo
  'niña de recuerdo': 'recuerdo',
  'nina de recuerdo': 'recuerdo',
  'niñas de recuerdo': 'recuerdo',
  'ninas de recuerdo': 'recuerdo',
  'niño de recuerdo': 'recuerdo',
  'nino de recuerdo': 'recuerdo',
  // Corte / chambelanes / damas
  'damas y chambelanes': 'corte',
  'damas y chambelan': 'corte',
  'chambelanes y damas': 'corte',
  'chambelan y damas': 'corte',
  'chambelan de honor': 'corte',
  'chambelanes de honor': 'corte',
  chambelan: 'corte',
  chambelanes: 'corte',
  'dama de honor': 'corte',
  'damas de honor': 'corte',
  dama: 'corte',
  damas: 'corte',
  'corte de honor': 'corte',
  corte: 'corte',
  cortejo: 'corte',
  cortejos: 'corte',
  // Padrinos
  'padrinos de honor': 'padrinos',
  'madrinas de honor': 'padrinos',
  'padrino de honor': 'padrinos',
  'madrina de honor': 'padrinos',
  'padrinos de misa de acción de gracias': 'padrinos',
  'padrinos de misa de accion de gracias': 'padrinos',
  'padrino de misa de acción de gracias': 'padrinos',
  'padrino de misa de accion de gracias': 'padrinos',
  'padrinos de misa': 'padrinos',
  'padrino de misa': 'padrinos',
  'padrinos de ramo y tocado': 'padrinos',
  'padrino de ramo y tocado': 'padrinos',
  'madrina de ramo y tocado': 'padrinos',
  'madrinas de ramo y tocado': 'padrinos',
  'madrina de biblia y rosario': 'padrinos',
  'madrinas de biblia y rosario': 'padrinos',
  'padrino de biblia y rosario': 'padrinos',
  'padrinos de biblia y rosario': 'padrinos',
  'madrina de último juguete': 'padrinos',
  'madrina de ultimo juguete': 'padrinos',
  'padrina de último juguete': 'padrinos',
  'padrina de ultimo juguete': 'padrinos',
  'padrinos de brindis': 'padrinos',
  'padrinos de brindys': 'padrinos',
  'padrino de brindis': 'padrinos',
  'padrino de brindys': 'padrinos',
  'madrina de brindis': 'padrinos',
  'madrina de brindys': 'padrinos',
  'padrinos de aretes': 'padrinos',
  'padrino de aretes': 'padrinos',
  'madrina de aretes': 'padrinos',
  'madrinas de aretes': 'padrinos',
  'padrinos de cadena': 'padrinos',
  'padrino de cadena': 'padrinos',
  'madrina de cadena': 'padrinos',
  'madrinas de cadena': 'padrinos',
  'padrinos de esclava': 'padrinos',
  'padrino de esclava': 'padrinos',
  'madrina de esclava': 'padrinos',
  'madrinas de esclava': 'padrinos',
  'padrinos de anillo': 'padrinos',
  'padrino de anillo': 'padrinos',
  'madrina de anillo': 'padrinos',
  'madrinas de anillo': 'padrinos',
  'padrinos de anillos': 'padrinos',
  'padrino de anillos': 'padrinos',
  'madrina de anillos': 'padrinos',
  'madrinas de anillos': 'padrinos',
  'padrinos de pastel': 'padrinos',
  'padrino de pastel': 'padrinos',
  'madrina de pastel': 'padrinos',
  'madrinas de pastel': 'padrinos',
  'padrinos de regalo sorpresa': 'padrinos',
  'padrino de regalo sorpresa': 'padrinos',
  'madrina de regalo sorpresa': 'padrinos',
  'madrinas de regalo sorpresa': 'padrinos',
  'padrinos de biblia': 'padrinos',
  'padrinos de la biblia': 'padrinos',
  'padrino de biblia': 'padrinos',
  'padrino de la biblia': 'padrinos',
  'madrina de biblia': 'padrinos',
  'madrinas de biblia': 'padrinos',
  'padrinos de arras': 'padrinos',
  'padrino de arras': 'padrinos',
  'madrina de arras': 'padrinos',
  'madrinas de arras': 'padrinos',
  'padrinos de corona': 'padrinos',
  'padrinos de coronas': 'padrinos',
  'padrino de corona': 'padrinos',
  'padrino de coronas': 'padrinos',
  'madrina de corona': 'padrinos',
  'madrinas de corona': 'padrinos',
  'padrinos de rosa': 'padrinos',
  'padrino de rosa': 'padrinos',
  'madrina de rosa': 'padrinos',
  'madrinas de rosa': 'padrinos',
  'padrinos de vestido': 'padrinos',
  'padrino de vestido': 'padrinos',
  'madrina de vestido': 'padrinos',
  'madrinas de vestido': 'padrinos',
  'padrinos de juguete': 'padrinos',
  'padrino de juguete': 'padrinos',
  'madrina de juguete': 'padrinos',
  'madrinas de juguete': 'padrinos',
  'padrinos de camara': 'padrinos',
  'padrinos de cámara': 'padrinos',
  'padrino de camara': 'padrinos',
  'padrino de cámara': 'padrinos',
  'madrina de camara': 'padrinos',
  'madrina de cámara': 'padrinos',
  'padrinos de velas': 'padrinos',
  'padrino de velas': 'padrinos',
  'madrina de velas': 'padrinos',
  'madrinas de velas': 'padrinos',
  'padrinos de cojín': 'padrinos',
  'padrino de cojín': 'padrinos',
  'madrina de cojín': 'padrinos',
  'madrinas de cojín': 'padrinos',
  'padrinos de lazo': 'padrinos',
  'padrino de lazo': 'padrinos',
  'madrina de lazo': 'padrinos',
  'madrinas de lazo': 'padrinos',
  'padrinos de ramo': 'padrinos',
  'padrino de ramo': 'padrinos',
  'madrina de ramo': 'padrinos',
  'madrinas de ramo': 'padrinos',
  'padrinos de recuerdos': 'padrinos',
  'padrino de recuerdos': 'padrinos',
  'madrina de recuerdos': 'padrinos',
  'madrinas de recuerdos': 'padrinos',
  'padrinos de velación': 'padrinos',
  'padrino de velación': 'padrinos',
  'madrina de velación': 'padrinos',
  'madrinas de velación': 'padrinos',
  padrino: 'padrinos',
  madrina: 'padrinos',
  padrinos: 'padrinos',
  madrinas: 'padrinos',
};

const LABEL_PREFERIDO: Record<string, string> = {
  'damas y chambelanes': 'Damas y Chambelanes',
  'damas y chambelan': 'Damas y Chambelanes',
  'chambelanes y damas': 'Damas y Chambelanes',
  'chambelan y damas': 'Damas y Chambelanes',
  'chambelan de honor': 'Chambelán de Honor',
  'chambelanes de honor': 'Chambelanes de Honor',
  chambelan: 'Chambelán',
  chambelanes: 'Chambelanes',
  'dama de honor': 'Dama de Honor',
  'damas de honor': 'Damas de Honor',
  dama: 'Dama',
  damas: 'Damas',
  'corte de honor': 'Corte de Honor',
  corte: 'Corte de Honor',
  cortejo: 'Cortejo',
  cortejos: 'Cortejos',
  madre: 'Madre',
  padre: 'Padre',
  papa: 'Papá',
  papas: 'Papás',
  padres: 'Padres',
  mama: 'Mamá',
  mamas: 'Mamás',
  abuelo: 'Abuelo',
  abuela: 'Abuela',
  abuelos: 'Abuelos',
  abuelas: 'Abuelas',
  'abuelos dela quinceañera': 'Abuelos de la Quinceañera',
  'abuelos de la quinceañera': 'Abuelos de la Quinceañera',
  'abuelos dela quinceanera': 'Abuelos de la Quinceañera',
  'abuelos de la quinceanera': 'Abuelos de la Quinceañera',
  hermano: 'Hermano',
  hermana: 'Hermana',
  hermanos: 'Hermanos',
  'hermanos de quinceañera': 'Hermanos de Quinceañera',
  'hermanos de quinceanera': 'Hermanos de Quinceañera',
  'niña de recuerdo': 'Niña de Recuerdo',
  'nina de recuerdo': 'Niña de Recuerdo',
  'niñas de recuerdo': 'Niñas de Recuerdo',
  'ninas de recuerdo': 'Niñas de Recuerdo',
  'niño de recuerdo': 'Niño de Recuerdo',
  'nino de recuerdo': 'Niño de Recuerdo',
  'padrinos de honor': 'Padrinos de Honor',
  'madrinas de honor': 'Padrinos de Honor',
  'padrino de honor': 'Padrinos de Honor',
  'madrina de honor': 'Padrinos de Honor',
  'padrinos de misa de acción de gracias': 'Padrinos de Misa de Acción de Gracias',
  'padrinos de misa de accion de gracias': 'Padrinos de Misa de Acción de Gracias',
  'padrino de misa de acción de gracias': 'Padrinos de Misa de Acción de Gracias',
  'padrino de misa de accion de gracias': 'Padrinos de Misa de Acción de Gracias',
  'padrinos de misa': 'Padrinos de Misa',
  'padrino de misa': 'Padrinos de Misa',
  'padrinos de ramo y tocado': 'Padrinos de Ramo y Tocado',
  'padrino de ramo y tocado': 'Padrinos de Ramo y Tocado',
  'madrina de ramo y tocado': 'Padrinos de Ramo y Tocado',
  'madrinas de ramo y tocado': 'Padrinos de Ramo y Tocado',
  'madrina de biblia y rosario': 'Padrinos de Biblia y Rosario',
  'madrinas de biblia y rosario': 'Padrinos de Biblia y Rosario',
  'padrino de biblia y rosario': 'Padrinos de Biblia y Rosario',
  'padrinos de biblia y rosario': 'Padrinos de Biblia y Rosario',
  'madrina de último juguete': 'Padrinos de Último Juguete',
  'madrina de ultimo juguete': 'Padrinos de Último Juguete',
  'padrina de último juguete': 'Padrinos de Último Juguete',
  'padrina de ultimo juguete': 'Padrinos de Último Juguete',
  'padrinos de brindis': 'Padrinos de Brindis',
  'padrinos de brindys': 'Padrinos de Brindis',
  'padrino de brindis': 'Padrinos de Brindis',
  'padrino de brindys': 'Padrinos de Brindis',
  'madrina de brindis': 'Padrinos de Brindis',
  'madrina de brindys': 'Padrinos de Brindis',
  'padrinos de aretes': 'Padrinos de Aretes',
  'padrino de aretes': 'Padrinos de Aretes',
  'madrina de aretes': 'Padrinos de Aretes',
  'madrinas de aretes': 'Padrinos de Aretes',
  'padrinos de cadena': 'Padrinos de Cadena',
  'padrino de cadena': 'Padrinos de Cadena',
  'madrina de cadena': 'Padrinos de Cadena',
  'madrinas de cadena': 'Padrinos de Cadena',
  'padrinos de esclava': 'Padrinos de Esclava',
  'padrino de esclava': 'Padrinos de Esclava',
  'madrina de esclava': 'Padrinos de Esclava',
  'madrinas de esclava': 'Padrinos de Esclava',
  'padrinos de anillo': 'Padrinos de Anillo',
  'padrino de anillo': 'Padrinos de Anillo',
  'madrina de anillo': 'Padrinos de Anillo',
  'madrinas de anillo': 'Padrinos de Anillo',
  'padrinos de anillos': 'Padrinos de Anillos',
  'padrino de anillos': 'Padrinos de Anillos',
  'madrina de anillos': 'Padrinos de Anillos',
  'madrinas de anillos': 'Padrinos de Anillos',
  'padrinos de pastel': 'Padrinos de Pastel',
  'padrino de pastel': 'Padrinos de Pastel',
  'madrina de pastel': 'Padrinos de Pastel',
  'madrinas de pastel': 'Padrinos de Pastel',
  'padrinos de regalo sorpresa': 'Padrinos de Regalo Sorpresa',
  'padrino de regalo sorpresa': 'Padrinos de Regalo Sorpresa',
  'madrina de regalo sorpresa': 'Padrinos de Regalo Sorpresa',
  'madrinas de regalo sorpresa': 'Padrinos de Regalo Sorpresa',
  'padrinos de biblia': 'Padrinos de Biblia',
  'padrinos de la biblia': 'Padrinos de Biblia',
  'padrino de biblia': 'Padrinos de Biblia',
  'padrino de la biblia': 'Padrinos de Biblia',
  'madrina de biblia': 'Padrinos de Biblia',
  'madrinas de biblia': 'Padrinos de Biblia',
  'padrinos de arras': 'Padrinos de Arras',
  'padrino de arras': 'Padrinos de Arras',
  'madrina de arras': 'Padrinos de Arras',
  'madrinas de arras': 'Padrinos de Arras',
  'padrinos de corona': 'Padrinos de Corona',
  'padrinos de coronas': 'Padrinos de Coronas',
  'padrino de corona': 'Padrinos de Corona',
  'padrino de coronas': 'Padrinos de Coronas',
  'madrina de corona': 'Padrinos de Corona',
  'madrinas de corona': 'Padrinos de Corona',
  'padrinos de rosa': 'Padrinos de Rosa',
  'padrino de rosa': 'Padrinos de Rosa',
  'madrina de rosa': 'Padrinos de Rosa',
  'madrinas de rosa': 'Padrinos de Rosa',
  'padrinos de vestido': 'Padrinos de Vestido',
  'padrino de vestido': 'Padrinos de Vestido',
  'madrina de vestido': 'Padrinos de Vestido',
  'madrinas de vestido': 'Padrinos de Vestido',
  'padrinos de juguete': 'Padrinos de Juguete',
  'padrino de juguete': 'Padrinos de Juguete',
  'madrina de juguete': 'Padrinos de Juguete',
  'madrinas de juguete': 'Padrinos de Juguete',
  'padrinos de camara': 'Padrinos de Cámara',
  'padrinos de cámara': 'Padrinos de Cámara',
  'padrino de camara': 'Padrinos de Cámara',
  'padrino de cámara': 'Padrinos de Cámara',
  'madrina de camara': 'Padrinos de Cámara',
  'madrina de cámara': 'Padrinos de Cámara',
  'padrinos de velas': 'Padrinos de Velas',
  'padrino de velas': 'Padrinos de Velas',
  'madrina de velas': 'Padrinos de Velas',
  'madrinas de velas': 'Padrinos de Velas',
  'padrinos de cojín': 'Padrinos de Cojín',
  'padrino de cojín': 'Padrinos de Cojín',
  'madrina de cojín': 'Padrinos de Cojín',
  'madrinas de cojín': 'Padrinos de Cojín',
  'padrinos de lazo': 'Padrinos de Lazo',
  'padrino de lazo': 'Padrinos de Lazo',
  'madrina de lazo': 'Padrinos de Lazo',
  'madrinas de lazo': 'Padrinos de Lazo',
  'padrinos de ramo': 'Padrinos de Ramo',
  'padrino de ramo': 'Padrinos de Ramo',
  'madrina de ramo': 'Padrinos de Ramo',
  'madrinas de ramo': 'Padrinos de Ramo',
  'padrinos de recuerdos': 'Padrinos de Recuerdos',
  'padrino de recuerdos': 'Padrinos de Recuerdos',
  'madrina de recuerdos': 'Padrinos de Recuerdos',
  'madrinas de recuerdos': 'Padrinos de Recuerdos',
  'padrinos de velación': 'Padrinos de Velación',
  'padrino de velación': 'Padrinos de Velación',
  'madrina de velación': 'Padrinos de Velación',
  'madrinas de velación': 'Padrinos de Velación',
  padrino: 'Padrinos',
  madrina: 'Padrinos',
  padrinos: 'Padrinos',
  madrinas: 'Padrinos',
  quinceañera: 'Quinceañera',
  quinceanera: 'Quinceañera',
  quinceañero: 'Quinceañero',
  quinceanero: 'Quinceañero',
};

const LABELS_CANONICOS: Record<CreditKind, string> = {
  padres: 'Padres',
  abuelos: 'Abuelos',
  corte: 'Corte de Honor',
  padrinos: 'Padrinos',
  quinceanera: 'Quinceañera',
  hermanos: 'Hermanos',
  recuerdo: 'Niña de Recuerdo',
  otro: 'Otro',
};

const PREPOSICIONES = new Set(['de', 'del', 'la', 'el', 'y', 'en', 'a', 'las', 'los', 'con', 'por', 'para']);

/**
 * Género declarado por la PRIMERA palabra de la clave. Los plurales
 * ("padrinos", "madrinas", "padres") no declaran género: cada persona se
 * evalúa por separado. "Abuelos de la quinceañera" tampoco hereda el femenino
 * de "quinceañera".
 */
const GENERO_PRIMERA_PALABRA: Record<string, Gender> = {
  madre: 'female',
  mama: 'female',
  mamas: 'female',
  padre: 'male',
  papa: 'male',
  papas: 'male',
  abuela: 'female',
  abuelo: 'male',
  hermana: 'female',
  hermano: 'male',
  hija: 'female',
  hijo: 'male',
  nina: 'female',
  nino: 'male',
  quinceanera: 'female',
  quinceanero: 'male',
  madrina: 'female',
  padrino: 'male',
  dama: 'female',
  damas: 'female',
  chambelan: 'male',
  reina: 'female',
  rey: 'male',
};

function generoDeclaradoDeClave(clave: string): Gender | undefined {
  const primera = clave.split(/\s+/)[0];
  return primera ? GENERO_PRIMERA_PALABRA[primera] : undefined;
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:¿¡?¡]/g, ' ')
    .replace(/\bdela\b/g, ' de la ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCase(raw: string): string {
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) =>
      i > 0 && PREPOSICIONES.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ');
}

export function canonicalCategory(raw: string): CanonicalCategory {
  const normalized = normalizeText(raw);
  const trimmed = normalized.replace(/^\s*(de|del|de la|de los|las|los)\s+/, '').trim();
  // Quita prefijos comunes: "nombre de padres", "nombres de padrinos", etc.
  const sinPrefijo = trimmed.replace(/^(nombres?|integrantes?|lista)\s+(de|del)\s+/, '').trim();

  for (const base of [sinPrefijo, trimmed]) {
    if (!base) continue;

    // 1) Coincidencia exacta
    if (HEADERS_NORMALIZADOS[base]) {
      return buildResult(base, raw);
    }

    // 2) Frase multi-palabra (prefijo) — de más larga a más corta
    const palabras = base.split(/\s+/);
    for (let len = palabras.length; len >= 2; len--) {
      const frase = palabras.slice(0, len).join(' ');
      if (HEADERS_NORMALIZADOS[frase]) {
        return buildResult(frase, raw);
      }
    }

    // 3) Palabra suelta en cualquier posición
    for (const palabra of palabras) {
      if (HEADERS_NORMALIZADOS[palabra]) {
        return buildResult(palabra, raw);
      }
    }
  }

  return { kind: 'otro', label: titleCase(sinPrefijo || trimmed) };
}

function buildResult(clave: string, raw: string): CanonicalCategory {
  const kind = HEADERS_NORMALIZADOS[clave];
  const declaredGender = generoDeclaradoDeClave(clave);
  if (kind === 'padrinos') {
    // Label descriptivo ("Padrinos de Aretes") cuando la clave lo trae;
    // si es solo "padrinos"/"padrino" con función en el texto, label limpio + role.
    const label = LABEL_PREFERIDO[clave] ?? 'Padrinos';
    return { kind, label, role: extraerFuncion(raw), declaredGender };
  }
  if (kind === 'quinceanera') {
    return { kind, label: LABEL_PREFERIDO[clave] ?? LABELS_CANONICOS.quinceanera, declaredGender };
  }
  if (kind === 'hermanos') {
    return { kind, label: LABEL_PREFERIDO[clave] ?? LABELS_CANONICOS.hermanos, declaredGender };
  }
  if (kind === 'recuerdo') {
    return { kind, label: LABEL_PREFERIDO[clave] ?? LABELS_CANONICOS.recuerdo, declaredGender };
  }
  if (kind === 'abuelos') {
    return { kind, label: LABEL_PREFERIDO[clave] ?? LABELS_CANONICOS.abuelos, declaredGender };
  }
  return { kind, label: LABEL_PREFERIDO[clave] ?? titleCase(clave), declaredGender };
}

export function extraerFuncion(texto: string): FuncionCanonica | undefined {
  const normalized = normalizeText(texto);
  // Las claves más largas primero: "velación" antes que "vela",
  // "regalo sorpresa" antes que "regalo".
  const entradas = Object.entries(FUNCIONES_CANANICAS).sort(
    ([a], [b]) => b.length - a.length,
  );
  for (const [clave, valor] of entradas) {
    if (normalized.includes(normalizeText(clave))) {
      return valor;
    }
  }
  return undefined;
}
