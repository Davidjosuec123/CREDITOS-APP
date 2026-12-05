import type { Gender } from '../data/schema';

/**
 * Inferencia de género para los créditos.
 *
 * Prioridad (ver REGLAS.md):
 * 1. `gender` explícito (campo del crédito o respuesta de IA).
 * 2. Nombre inequívoco según el diccionario de nombres comunes.
 * 3. Género declarado por una cabecera singular ("Madre", "Padrino", "Madrina"...).
 * 4. Ambiguo: no se adivina y se emite un aviso para revisión manual.
 *
 * El diccionario NO es la única fuente: es un apoyo determinista para el parser
 * local. La IA, cuando está disponible, puede aportar el género individual.
 */

const NOMBRES_FEMENINOS = new Set([
  'adriana', 'agustina', 'aida', 'ailen', 'alba', 'alejandra', 'alexa', 'alicia',
  'alma', 'amalia', 'amanda', 'ana', 'andrea', 'angela', 'ángela', 'anita', 'antonia',
  'araceli', 'aracely', 'arantza', 'areli', 'ariadna', 'ariana', 'aurora',
  'azucena', 'beatriz', 'belen', 'belén', 'berenice', 'berta', 'blanca', 'brenda',
  'camila', 'caridad', 'carla', 'carmen', 'carolina', 'catalina', 'cecilia', 'celia',
  'cintia', 'citlali', 'clara', 'claudia', 'concepcion', 'concepción', 'consuelo',
  'cristina', 'dalia', 'dana', 'daniela', 'danna', 'daphne', 'delfina', 'denisse',
  'diana', 'dolores', 'dulce', 'edith', 'elena', 'elisa', 'elizabeth', 'elvira',
  'emilia', 'emma', 'erika', 'estefania', 'estefanía', 'estela', 'esther', 'eugenia',
  'eva', 'evelyn', 'fatima', 'fátima', 'fernanda', 'florencia', 'francisca', 'gabriela',
  'gema', 'genesis', 'génesis', 'georgina', 'gloria', 'graciela', 'guadalupe',
  'haeley', 'hanna', 'hannah', 'haydee', 'heidi', 'helen', 'helena', 'herminia',
  'ivette', 'ivonne', 'isabel', 'isabela', 'isabella', 'isis', 'itzel', 'jasmin',
  'jazmin', 'jasmine', 'jennifer', 'jessica', 'jimena', 'jiyai', 'johana', 'josefina',
  'juana', 'julia', 'juliana', 'julieta', 'karla', 'karina', 'karen', 'katherine',
  'laura', 'leah', 'leidy', 'leticia', 'lidia', 'liliana', 'linda', 'lindsey',
  'lorena', 'lourdes', 'lucia', 'lucía', 'luisa', 'lupita', 'luz', 'magdalena',
  'maite', 'marcela', 'margarita', 'maria', 'maría', 'mariana', 'maribel', 'maricela',
  'marisol', 'martha', 'martina', 'mary', 'mayra', 'melanie', 'melissa', 'mercedes',
  'mia', 'michelle', 'migdalela', 'miriam', 'monica', 'mónica', 'nancy', 'natalia',
  'nayeli', 'nerea', 'nia', 'nicole', 'nidia', 'noemi', 'noemí', 'norma', 'nuria',
  'olga', 'olivia', 'paola', 'patricia', 'paula', 'perla', 'petra', 'pilar', 'rebeca',
  'regina', 'renata', 'rosa', 'rosalia', 'rosalía', 'rosario', 'roxana', 'rubi',
  'sabrina', 'sandra', 'sara', 'sarahi', 'sofia', 'sofía', 'soledad', 'sonia',
  'susana', 'tania', 'tatiana', 'tere', 'teresa', 'valentina', 'valeria', 'vanesa',
  'vanessa', 'veronica', 'verónica', 'victoria', 'virginia', 'viviana', 'wendy',
  'ximena', 'yadira', 'yamileth', 'yanet', 'yaretzi', 'yazmin', 'yolanda', 'zoe',
]);

const NOMBRES_MASCULINOS = new Set([
  'aaron', 'aarón', 'abel', 'abraham', 'adrian', 'adrián', 'agustin', 'agustín',
  'alan', 'alberto', 'alejandro', 'alex', 'alexis', 'alfonso', 'alfredo', 'ali',
  'alonso', 'alvaro', 'álvaro', 'amex', 'andres', 'andrés', 'angel', 'ángel',
  'anthony', 'antonio', 'armando', 'arturo', 'axel', 'benito', 'benjamin', 'benjamín',
  'bernardo', 'brandon', 'bruno', 'camilo', 'carlos', 'cesar', 'césar', 'christian',
  'cristian', 'cristobal', 'cristóbal', 'daniel', 'dante', 'dario', 'darío', 'david',
  'diego', 'dorian', 'edgar', 'edison', 'eduardo', 'efrain', 'efraín', 'elias',
  'elías', 'eloy', 'emiliano', 'emilio', 'enrique', 'eric', 'ernesto', 'esteban',
  'ethan', 'eugenio', 'fabian', 'fabián', 'felipe', 'felix', 'félix', 'fernando',
  'fidel', 'francisco', 'gabriel', 'gael', 'gerardo', 'gilberto', 'gonzalo',
  'gregorio', 'guillermo', 'gustavo', 'hector', 'héctor', 'hiram', 'hipolito',
  'hipólito', 'hugo', 'ian', 'ignacio', 'iker', 'isaac', 'isaias', 'isaías', 'ismael',
  'ivan', 'iván', 'jacobo', 'jairo', 'javier', 'jesus', 'jesús', 'joaquin', 'joaquín',
  'joel', 'jorge', 'jose', 'josé', 'joseantonio', 'jovan', 'juan', 'julian', 'julián',
  'julio', 'kevin', 'leonardo', 'leonel', 'leopoldo', 'lorenzo', 'lucas', 'luciano',
  'luis', 'manuel', 'marcelo', 'marcos', 'mario', 'martin', 'martín', 'mateo',
  'matias', 'matías', 'mauricio', 'maximiliano', 'miguel', 'milton', 'misael',
  'moises', 'moisés', 'nathaniel', 'nestor', 'néstor', 'nicolas', 'nicolás', 'noe',
  'noé', 'octavio', 'omar', 'orlando', 'oscar', 'óscar', 'osvaldo', 'pablo', 'patricio',
  'pedro', 'rafael', 'ramiro', 'ramon', 'ramón', 'raul', 'raúl', 'ricardo', 'roberto',
  'rodolfo', 'rodrigo', 'roger', 'rolando', 'roman', 'román', 'ruben', 'rubén',
  'salvador', 'samuel', 'santiago', 'saul', 'saúl', 'sebastian', 'sebastián',
  'sergio', 'simon', 'simón', 'tadeo', 'thiago', 'tomas', 'tomás', 'ulises', 'uriel',
  'victor', 'víctor', 'vincent', 'walter', 'william', 'xavier', 'yahir', 'yair',
  'yeison', 'yoel', 'zak', 'zuriel',
]);

/** Nombres que pueden ser de ambos géneros o que no deben asumirse. */
const NOMBRES_AMBIGUOS = new Set([
  'alexis', 'ariel', 'azul', 'cruz', 'dominic', 'eden', 'eli', 'guadalupe', 'israel',
  'jesus', 'jesús', 'jordan', 'jordán', 'lian', 'lindsay', 'lindsey', 'mar', 'natz',
  'noa', 'noah', 'paz', 'quetzal', 'rafa', 'rey', 'rio', 'río', 'rosario', 'sasha',
  'saul', 'saúl', 'sharon', 'sol', 'yahir', 'zuri',
]);

const COMPUESTOS: Record<string, Gender> = {
  'ana maria': 'female',
  'ana maría': 'female',
  'ana sofia': 'female',
  'ana sofía': 'female',
  'maria fernanda': 'female',
  'maría fernanda': 'female',
  'maria jose': 'female',
  'maría josé': 'female',
  'maria luisa': 'female',
  'maría luisa': 'female',
  'rosa maria': 'female',
  'rosa maría': 'female',
  'luz maria': 'female',
  'luz maría': 'female',
  'juan carlos': 'male',
  'juan jose': 'male',
  'juan josé': 'male',
  'juan pablo': 'male',
  'jose maria': 'male',
  'josé maría': 'male',
  'jose luis': 'male',
  'josé luis': 'male',
  'luis alberto': 'male',
  'luis fernando': 'male',
  'julio cesar': 'male',
  'julio césar': 'male',
  'carlos alberto': 'male',
  'diego armando': 'male',
};

const TRATAMIENTOS = new Set(['sr', 'sra', 'srta', 'dra', 'dr', 'lic', 'ing', 'arq', 'prof']);

function normalizar(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:¿¡?¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normaliza un género recibido de IA/JSON. "unknown" o dudoso → undefined. */
export function normalizarGenero(value: unknown): Gender | undefined {
  if (value === undefined || value === null) return undefined;
  const v = normalizar(String(value));
  if (['male', 'masculino', 'hombre', 'varon', 'm', 'h'].includes(v)) return 'male';
  if (['female', 'femenino', 'mujer', 'f'].includes(v)) return 'female';
  return undefined;
}

/** True si el nombre es una entrada conjunta ("Juan y María", "A & B"). */
export function esNombreConjunto(name: string): boolean {
  return /\s+(?:y|e|&)\s+/i.test(name.trim());
}

/**
 * Infiere el género por el primer nombre. Devuelve undefined si no hay
 * evidencia suficiente o el nombre es ambiguo (nunca adivina).
 */
export function inferirGeneroPorNombre(name: string): Gender | undefined {
  let limpio = normalizar(name);
  if (!limpio) return undefined;

  // Quita tratamientos ("Dra. López" → "lopez").
  limpio = limpio
    .split(/\s+/)
    .filter((w) => !TRATAMIENTOS.has(w))
    .join(' ')
    .trim();
  if (!limpio) return undefined;

  // Una pareja no tiene un género único.
  if (esNombreConjunto(limpio)) return undefined;

  const palabras = limpio.split(/\s+/);
  for (const largo of [3, 2]) {
    if (palabras.length >= largo) {
      const compuesto = palabras.slice(0, largo).join(' ');
      if (COMPUESTOS[compuesto]) return COMPUESTOS[compuesto];
    }
  }

  const primero = palabras[0];
  if (!primero) return undefined;
  if (NOMBRES_AMBIGUOS.has(primero)) return undefined;
  const femenino = NOMBRES_FEMENINOS.has(primero);
  const masculino = NOMBRES_MASCULINOS.has(primero);
  if (femenino && !masculino) return 'female';
  if (masculino && !femenino) return 'male';
  return undefined;
}

const PALABRAS_FEMENINAS = new Set([
  'madre', 'mama', 'mami', 'abuela', 'hermana', 'hija', 'nina', 'quinceanera',
  'reina', 'madrina', 'dama', 'damas', 'senora', 'sra',
]);
const PALABRAS_MASCULINAS = new Set([
  'padre', 'papa', 'papi', 'abuelo', 'hermano', 'hijo', 'nino', 'quinceanero',
  'rey', 'padrino', 'chambelan', 'senor', 'sr',
]);

/**
 * Género declarado por una cabecera/etiqueta singular.
 * Los plurales ("padrinos", "madrinas", "padres") NO declaran género para
 * todos: cada persona se evalúa por separado (REGLA 4).
 */
export function generoDeRelacion(text: string): Gender | undefined {
  // Solo la primera palabra: "Abuelos de la quinceañera" no hereda el
  // femenino de "quinceañera"; "Madrina de corona" sí declara femenino.
  const primera = normalizar(text).split(/\s+/).filter(Boolean)[0];
  if (!primera) return undefined;
  if (PALABRAS_FEMENINAS.has(primera)) return 'female';
  if (PALABRAS_MASCULINAS.has(primera)) return 'male';
  return undefined;
}

export interface FuentesGenero {
  /** Género explícito (campo del crédito o IA). Máxima prioridad. */
  gender?: Gender;
  /** Nombre de la persona. */
  name?: string;
  /** Género deducido de una cabecera singular (fallback). */
  declaredGender?: Gender;
  /** Etiqueta/categoría de la que deducir el género si falta `declaredGender`. */
  relationship?: string;
}

/**
 * Resolución estándar: explícito > cabecera singular ("Madrina", "Padrino")
 * > nombre > etiqueta de relación. La cabecera singular manda sobre el nombre
 * porque es una declaración explícita del texto (REGLA 4).
 */
export function resolverGenero(fuentes: FuentesGenero): Gender | undefined {
  if (fuentes.gender) return fuentes.gender;
  if (fuentes.declaredGender) return fuentes.declaredGender;
  const porNombre = fuentes.name ? inferirGeneroPorNombre(fuentes.name) : undefined;
  if (porNombre) return porNombre;
  return fuentes.relationship ? generoDeRelacion(fuentes.relationship) : undefined;
}

/**
 * Para padres la cabecera es la evidencia principal: "Papá: María" sigue
 * siendo padre. Un `gender` explícito del crédito sigue ganando.
 */
export function resolverGeneroPadre(fuentes: FuentesGenero): Gender | undefined {
  if (fuentes.gender) return fuentes.gender;
  if (fuentes.declaredGender) return fuentes.declaredGender;
  return fuentes.name ? inferirGeneroPorNombre(fuentes.name) : undefined;
}
