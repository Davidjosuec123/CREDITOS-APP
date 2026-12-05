import type { Gender } from '../data/schema';

export type FuncionCanonica =
  | 'corona'
  | 'regalo'
  | 'regalo sorpresa'
  | 'anillos'
  | 'arras'
  | 'biblia'
  | 'velas'
  | 'cojín'
  | 'lazo'
  | 'ramo'
  | 'brindis'
  | 'pastel'
  | 'recuerdos'
  | 'velación'
  | 'esclava'
  | 'aretes'
  | 'cadena'
  | 'juguete'
  | 'tocado'
  | 'rosario'
  | 'misa'
  | 'rosa'
  | 'vestido'
  | 'camara';

/**
 * Catálogo de funciones. El orden importa: `extraerFuncion()` recorre este
 * objeto y devuelve la primera coincidencia, así que las frases multi-palabra
 * van antes que las palabras sueltas.
 */
export const FUNCIONES_CANANICAS: Record<string, FuncionCanonica> = {
  // Multi-palabra primero (para que gane el más específico)
  'regalo sorpresa': 'regalo sorpresa',
  'regalos sorpresa': 'regalo sorpresa',
  'regalo sorpresa especial': 'regalo sorpresa',
  'ramo y tocado': 'ramo',
  'ramo tocado': 'ramo',
  'biblia y rosario': 'biblia',
  'biblia rosario': 'biblia',
  'último juguete': 'juguete',
  'ultimo juguete': 'juguete',
  'misa de acción de gracias': 'misa',
  'misa de accion de gracias': 'misa',
  // Variantes y errores tipográficos comunes
  corona: 'corona',
  coronas: 'corona',
  coroma: 'corona',
  corrona: 'corona',
  coronna: 'corona',
  regalo: 'regalo',
  regalos: 'regalo',
  regalito: 'regalo',
  regalitos: 'regalo',
  anillo: 'anillos',
  anillos: 'anillos',
  anilo: 'anillos',
  anilos: 'anillos',
  aniyos: 'anillos',
  arras: 'arras',
  aras: 'arras',
  arraz: 'arras',
  biblia: 'biblia',
  bivlia: 'biblia',
  bibila: 'biblia',
  bibli: 'biblia',
  rosario: 'rosario',
  rosarios: 'rosario',
  rozario: 'rosario',
  velas: 'velas',
  vela: 'velas',
  belas: 'velas',
  cojín: 'cojín',
  cojin: 'cojín',
  cojines: 'cojín',
  cojinillo: 'cojín',
  lazo: 'lazo',
  lazos: 'lazo',
  laso: 'lazo',
  ramo: 'ramo',
  ramos: 'ramo',
  rramo: 'ramo',
  tocado: 'tocado',
  tocados: 'tocado',
  tocao: 'tocado',
  brindis: 'brindis',
  brindys: 'brindis',
  brindes: 'brindis',
  briindis: 'brindis',
  pastel: 'pastel',
  pasteles: 'pastel',
  pastél: 'pastel',
  recuerdo: 'recuerdos',
  recuerdos: 'recuerdos',
  recuedos: 'recuerdos',
  velación: 'velación',
  velacion: 'velación',
  velasión: 'velación',
  esclava: 'esclava',
  esclavas: 'esclava',
  aretes: 'aretes',
  arete: 'aretes',
  cadena: 'cadena',
  cadenas: 'cadena',
  juguete: 'juguete',
  juguetes: 'juguete',
  'juguete ultimo': 'juguete',
  misa: 'misa',
  rosa: 'rosa',
  rosas: 'rosa',
  vestido: 'vestido',
  vestidos: 'vestido',
  camara: 'camara',
  cámara: 'camara',
  camaras: 'camara',
  cámaras: 'camara',
};

/** Título visible de cada función (sin el "Padrino/Madrina de"). */
export const FUNCION_TITULOS: Record<FuncionCanonica, string> = {
  corona: 'Corona',
  regalo: 'Regalo',
  'regalo sorpresa': 'Regalo Sorpresa',
  anillos: 'Anillos',
  arras: 'Arras',
  biblia: 'Biblia',
  velas: 'Velas',
  cojín: 'Cojín',
  lazo: 'Lazo',
  ramo: 'Ramo',
  brindis: 'Brindis',
  pastel: 'Pastel',
  recuerdos: 'Recuerdos',
  velación: 'Velación',
  esclava: 'Esclava',
  aretes: 'Aretes',
  cadena: 'Cadena',
  juguete: 'Juguete',
  tocado: 'Tocado',
  rosario: 'Rosario',
  misa: 'Misa',
  rosa: 'Rosa',
  vestido: 'Vestido',
  camara: 'Cámara',
};

function normalizar(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:¿¡?¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Devuelve la función canónica a partir de un texto/rol, si se reconoce. */
export function normalizarFuncion(texto: string): FuncionCanonica | undefined {
  const normal = normalizar(texto);
  if (!normal) return undefined;
  // Las claves más largas primero: "velación" antes que "vela",
  // "regalo sorpresa" antes que "regalo".
  const entradas = Object.entries(FUNCIONES_CANANICAS).sort(
    ([a], [b]) => b.length - a.length,
  );
  for (const [clave, valor] of entradas) {
    if (normal.includes(normalizar(clave))) return valor;
  }
  return undefined;
}

function titleCase(raw: string): string {
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Título visible de un padrino/madrina con función.
 * El género decide padrino vs madrina; si es ambiguo no se adivina y se usa
 * "Padrinos de …" (la capa de agrupación emite un aviso para revisión).
 */
export function tituloFuncion(role: string | undefined, gender?: Gender): string {
  if (!role) return 'Padrinos';
  const canonica = normalizarFuncion(role);
  const titulo = canonica ? FUNCION_TITULOS[canonica] : titleCase(role);
  if (gender === 'female') return `Madrina de ${titulo}`;
  if (gender === 'male') return `Padrino de ${titulo}`;
  return `Padrinos de ${titulo}`;
}
