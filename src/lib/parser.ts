import type { ParsedCredit } from './ai-providers';
import { canonicalCategory, type CanonicalCategory } from './categories';
import { FUNCIONES_CANANICAS, type FuncionCanonica } from '../config/funciones';
import { agruparCreditos, tieneApellido } from './grouping';

export interface Warning {
  type:
    | 'nombre_inventado'
    | 'nombre_omitido'
    | 'categoria_desconocida'
    | 'fallo_ia'
    | 'mezcla_apellido'
    | 'genero_ambiguo'
    | 'nombre_duplicado';
  message: string;
  context?: string;
}

export interface ParsedBlock {
  category: CanonicalCategory;
  names: string[];
  role?: FuncionCanonica;
  rawBlock: string;
}

export interface ParserResult {
  credits: ParsedCredit[];
  warnings: Warning[];
  unparsed: string[];
  nombresEnTexto: number;
  nombresEnCreditos: number;
}

const TRATAMIENTOS = ['sr', 'sra', 'dra', 'dr', 'lic', 'ing', 'arq', 'prof', 'srta'];

const PARTICULAS = ['de', 'del', 'la', 'el', 'y', 'e', 'los', 'las'];

const COMPUESTOS_FEMENINOS = ['maría josé', 'ana maría', 'luisa maría', 'rosa maría'];
const COMPUESTOS_MASCULINOS = ['juan carlos', 'luis alberto', 'josé maría', 'julio césar'];

/** Palabras que pueden seguir a una categoría en la misma línea sin ser nombres. */
const PALABRAS_CATEGORIA = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'dela',
  'honor', 'quinceañera', 'quinceanera', 'quinceañero', 'quinceanero',
  'recuerdo', 'recuerdos', 'hermanos', 'hermano', 'hermana',
  'misa', 'accion', 'acción', 'gracias', 'tocado', 'rosario',
  'juguete', 'juguetes', 'brindis', 'brindys', 'aretes', 'cadena', 'esclava',
  'anillo', 'anillos', 'pastel', 'biblia', 'arras', 'corona', 'coronas',
  'velas', 'cojin', 'cojín', 'lazo', 'ramo', 'velacion', 'velación',
  'regalo', 'sorpresa', 'ultimo', 'último', 'nombre', 'nombres',
  'lista', 'listado', 'integrantes',
  'rosa', 'rosas', 'vestido', 'vestidos', 'camara', 'cámara', 'camaras', 'cámaras',
  'niña', 'niñas', 'niño', 'niños', 'mama', 'mamá', 'papa', 'papá',
  'cortejo', 'cortejos',
]);

/**
 * Palabras de funciones (incluidas variantes con typos) que pueden aparecer
 * dentro de una cabecera: "Padrinos de coroma:", "Madrina de bivlia:".
 * Se derivan del catálogo de `funciones.ts` para no duplicar listas.
 */
const PALABRAS_FUNCION = new Set<string>();
for (const clave of Object.keys(FUNCIONES_CANANICAS)) {
  for (const palabra of normalizeText(clave).split(/\s+/)) {
    if (palabra) PALABRAS_FUNCION.add(palabra);
  }
}
PALABRAS_FUNCION.add('sorpresa');

const HEADER_KEYS = [
  'damas y chambelanes',
  'damas y chambelan',
  'chambelanes y damas',
  'chambelan y damas',
  'corte de honor',
  'cortejos',
  'cortejo',
  'dama de honor',
  'damas de honor',
  'chambelanes de honor',
  'chambelán de honor',
  'chambelan de honor',
  'padrinos de misa de acción de gracias',
  'padrinos de misa de accion de gracias',
  'padrino de misa de acción de gracias',
  'padrino de misa de accion de gracias',
  'madrina de misa de acción de gracias',
  'madrina de misa de accion de gracias',
  'padrinos de ramo y tocado',
  'padrino de ramo y tocado',
  'madrina de ramo y tocado',
  'madrinas de ramo y tocado',
  'madrina de biblia y rosario',
  'madrinas de biblia y rosario',
  'padrino de biblia y rosario',
  'padrinos de biblia y rosario',
  'madrina de último juguete',
  'madrina de ultimo juguete',
  'padrina de último juguete',
  'padrina de ultimo juguete',
  'padrinos de regalo sorpresa',
  'padrino de regalo sorpresa',
  'madrina de regalo sorpresa',
  'madrinas de regalo sorpresa',
  'padrinos de honor',
  'madrinas de honor',
  'padrino de honor',
  'madrina de honor',
  'padrinos de brindis',
  'padrinos de brindys',
  'padrino de brindis',
  'padrino de brindys',
  'madrina de brindis',
  'madrina de brindys',
  'padrinos de aretes',
  'padrino de aretes',
  'madrina de aretes',
  'madrinas de aretes',
  'padrinos de cadena',
  'padrino de cadena',
  'madrina de cadena',
  'madrinas de cadena',
  'padrinos de esclava',
  'padrino de esclava',
  'madrina de esclava',
  'madrinas de esclava',
  'padrinos de anillo',
  'padrino de anillo',
  'madrina de anillo',
  'madrinas de anillo',
  'padrinos de anillos',
  'padrino de anillos',
  'madrina de anillos',
  'madrinas de anillos',
  'padrinos de pastel',
  'padrino de pastel',
  'madrina de pastel',
  'madrinas de pastel',
  'padrinos de biblia',
  'padrinos de la biblia',
  'padrino de biblia',
  'padrino de la biblia',
  'madrina de biblia',
  'madrinas de biblia',
  'padrinos de arras',
  'padrino de arras',
  'madrina de arras',
  'madrinas de arras',
  'padrinos de corona',
  'padrinos de coronas',
  'padrino de corona',
  'padrino de coronas',
  'madrina de corona',
  'madrinas de corona',
  'padrinos de rosa',
  'padrino de rosa',
  'madrina de rosa',
  'madrinas de rosa',
  'padrinos de vestido',
  'padrino de vestido',
  'madrina de vestido',
  'madrinas de vestido',
  'padrinos de juguete',
  'padrino de juguete',
  'madrina de juguete',
  'madrinas de juguete',
  'padrinos de camara',
  'padrinos de cámara',
  'padrino de camara',
  'padrino de cámara',
  'madrina de camara',
  'madrina de cámara',
  'padrinos de velas',
  'padrino de velas',
  'madrina de velas',
  'madrinas de velas',
  'padrinos de cojín',
  'padrino de cojín',
  'madrina de cojín',
  'madrinas de cojín',
  'padrinos de lazo',
  'padrino de lazo',
  'madrina de lazo',
  'madrinas de lazo',
  'padrinos de ramo',
  'padrino de ramo',
  'madrina de ramo',
  'madrinas de ramo',
  'padrinos de recuerdos',
  'padrino de recuerdos',
  'madrina de recuerdos',
  'madrinas de recuerdos',
  'padrinos de velación',
  'padrino de velación',
  'madrina de velación',
  'madrinas de velación',
  'abuelos dela quinceañera',
  'abuelos de la quinceañera',
  'abuelos dela quinceanera',
  'abuelos de la quinceanera',
  'hermanos de quinceañera',
  'hermanos de quinceanera',
  'niña de recuerdo',
  'nina de recuerdo',
  'niñas de recuerdo',
  'ninas de recuerdo',
  'niño de recuerdo',
  'nino de recuerdo',
  'padrinos de honor',
  'madrinas de honor',
  'chambelanes',
  'chambelán',
  'chambelan',
  'damas',
  'dama',
  'quinceañera',
  'quinceanera',
  'quinceañero',
  'quinceanero',
  'hermanos',
  'hermano',
  'hermana',
  'padres',
  'madre',
  'padre',
  'papás',
  'papas',
  'papá',
  'papa',
  'mamás',
  'mamas',
  'mamá',
  'mama',
  'abuelos',
  'abuelas',
  'abuelo',
  'abuela',
  'padrinos',
  'padrino',
  'madrinas',
  'madrina',
];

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

function esTratamiento(palabra: string): boolean {
  const base = palabra.replace(/[.,;:]$/, '').toLowerCase();
  return TRATAMIENTOS.includes(base);
}

function esParticula(palabra: string): boolean {
  return PARTICULAS.includes(palabra.replace(/[.,;:]$/, '').toLowerCase());
}

function esCompuesto(palabra: string, siguiente?: string): boolean {
  const lower = palabra.toLowerCase();
  const conSiguiente = siguiente ? `${lower} ${siguiente.toLowerCase()}` : '';
  return (
    COMPUESTOS_FEMENINOS.includes(conSiguiente) ||
    COMPUESTOS_MASCULINOS.includes(conSiguiente) ||
    COMPUESTOS_FEMENINOS.includes(lower) ||
    COMPUESTOS_MASCULINOS.includes(lower)
  );
}

function esMayuscula(p: string): boolean {
  const c = p.charAt(0);
  return c === c.toUpperCase() && c !== c.toLowerCase();
}

/** Palabras comunes en español que no son parte de un nombre de crédito. */
const STOPWORDS_ES = new Set([
  'también', 'tambien', 'esta', 'está', 'estas', 'estos', 'están', 'estan',
  'hay', 'puede', 'deben', 'donde', 'cuando', 'desde', 'hasta', 'entre',
  'sobre', 'bajo', 'contra', 'para', 'por', 'con', 'como', 'pero', 'más',
  'mas', 'muy', 'bien', 'gracias', 'estara', 'estará', 'fue', 'era', 'son',
  'son', 'los', 'las', 'una', 'uno', 'unos', 'unas', 'del', 'al', 'lo',
]);

function esNombreValido(name: string): boolean {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  // Rechaza restos de cabecera con puntuación: "Coronas:", "Rosa:"
  const limpio = name.replace(/[.:;,]+$/, '').trim().toLowerCase();
  if (limpio && PALABRAS_CATEGORIA.has(limpio)) return false;
  let hasNombre = false;
  for (const w of words) {
    const clean = w.replace(/[.,;:]$/, '');
    if (!clean) continue;
    if (clean === '&') continue;
    if (esTratamiento(w)) continue;
    if (esParticula(clean)) continue;
    if (/^[A-Za-zÁÉÍÓÚáéíóúÑñ]\.$/.test(clean)) continue;
    if (STOPWORDS_ES.has(clean.toLowerCase())) return false;
    if (PALABRAS_CATEGORIA.has(clean.toLowerCase()) && !esMayuscula(clean)) {
      continue;
    }
    hasNombre = true;
  }
  return hasNombre;
}

function esPalabraCategoria(palabra: string): boolean {
  const clean = palabra.replace(/[.,;:]+$/, '').toLowerCase();
  return PALABRAS_CATEGORIA.has(clean) || PALABRAS_FUNCION.has(clean);
}

interface CabeceraMatch {
  inicio: number;
  fin: number;
  headerText: string;
}

/**
 * Encuentra cabeceras con patrones reales de David:
 * - Inicio de línea (con o sin sangría): "papa jose sanchez", "chambelanes", "Quinceañera."
 * - Terminadas en ":" ";" o ".": "Corte de honor.", "padrinos de honor Armida..." no aplica aquí
 * - Medio de línea tras nombres si terminan en puntuación: "Jessica Padres ."
 * - La cabecera en inicio de línea se extiende por palabras de categoría hasta encontrar un nombre
 */
function encontrarTodasCabeceras(texto: string): CabeceraMatch[] {
  const resultados: CabeceraMatch[] = [];
  const original = texto;
  const lowerOrig = original.toLowerCase();
  const keys = [...HEADER_KEYS].sort((a, b) => b.length - a.length);
  const ocupado = new Array(original.length).fill(false) as boolean[];

  const esInicioLinea = (pos: number): boolean => {
    let j = pos - 1;
    while (j >= 0 && (original[j] === ' ' || original[j] === '\t' || original[j] === '\r')) j--;
    return j < 0 || original[j] === '\n';
  };

  /** Inicio de línea o tras coma/punto: "papa X, mama Y", "Carlos. Madrina de biblia: ..." */
  const esBuenComienzo = (pos: number): boolean => {
    if (esInicioLinea(pos)) return true;
    let j = pos - 1;
    while (j >= 0 && (original[j] === ' ' || original[j] === '\t')) j--;
    return j >= 0 && (original[j] === ',' || original[j] === ';' || original[j] === '.');
  };

  for (const key of keys) {
    let idx = 0;
    while (idx < original.length) {
      const pos = lowerOrig.indexOf(key, idx);
      if (pos === -1) break;
      const end = pos + key.length;
      const beforeOk = pos === 0 || !/[a-záéíóúñ]/.test(lowerOrig[pos - 1]);
      const afterOk = end >= original.length || !/[a-záéíóúñ]/.test(lowerOrig[end]);

      let fin = -1;
      let inicio = pos;

      if (beforeOk && afterOk && !ocupado.slice(pos, end).some(Boolean)) {
        const buenComienzo = esBuenComienzo(pos);
        const resto = original.slice(end);

        // Caso A: termina en puntuación de cabecera (":" ";" ".")
        const mPunt = resto.match(/^\s*[:;.]/);
        if (mPunt) {
          fin = end + mPunt[0].length;
        } else if (buenComienzo) {
          // Caso B: inicio de línea o tras coma — extiende por palabras de categoría
          fin = extenderCabeceraLinea(original, end);
        }

        if (fin > 0 && !ocupado.slice(inicio, fin).some(Boolean)) {
          const antes = lowerOrig.slice(Math.max(0, pos - 30), pos);
          const prefijo = antes.match(/(nombres?|lista|listado)\s+(de|del)\s+$/);
          if (prefijo) {
            const nuevoInicio = pos - prefijo[0].length;
            if (!ocupado.slice(nuevoInicio, pos).some(Boolean)) {
              inicio = nuevoInicio;
            }
          }
          for (let i = inicio; i < fin; i++) ocupado[i] = true;
          resultados.push({ inicio, fin, headerText: original.slice(inicio, fin) });
          idx = fin;
          continue;
        }
      }
      idx = pos + 1;
    }
  }

  resultados.sort((a, b) => a.inicio - b.inicio);
  return resultados;
}

/**
 * Desde `desde` (fin de la clave de categoría), avanza mientras haya
 * palabras de categoría hasta encontrar un nombre, puntuación fuerte o salto de línea.
 */
function extenderCabeceraLinea(texto: string, desde: number): number {
  let i = desde;
  const n = texto.length;
  while (i < n) {
    // salto de línea → fin de cabecera
    if (texto[i] === '\n') return i;
    // puntuación que cierra cabecera (pero no coma de nombres)
    if (texto[i] === ':' || texto[i] === ';') return i + 1;
    // punto final de cabecera "Quinceañera."
    if (texto[i] === '.') {
      // solo si no hay más texto de nombres en la línea después (o es fin)
      return i + 1;
    }
    // espacios
    if (texto[i] === ' ' || texto[i] === '\t' || texto[i] === '\r') {
      i++;
      continue;
    }
    // coma → empezaron nombres en la misma línea
    if (texto[i] === ',') return i;

    // leer palabra
    let j = i;
    while (j < n && !/[\s,.;:]/.test(texto[j])) j++;
    const palabra = texto.slice(i, j);
    if (!palabra) {
      i = j + 1;
      continue;
    }
    const esCat = esPalabraCategoria(palabra);
    if (!esCat) {
      // nombre encontrado → la cabecera termina antes de esta palabra
      return i;
    }
    i = j;
  }
  return i;
}

/** Palabras de categoría que, si aparecen tras un nombre, abren nueva cabecera. */
const HEADER_MID_LINE = new Set([
  'papa', 'papá', 'papas', 'papás', 'mama', 'mamá', 'mamas', 'mamás',
  'padre', 'madre', 'padres', 'abuelo', 'abuela', 'abuelos', 'abuelas',
  'quinceañera', 'quinceanera', 'quinceañero', 'quinceanero',
  'padrinos', 'padrino', 'madrinas', 'madrina',
]);

function separarNombres(texto: string): string[] {
  const nombres: string[] = [];
  let actual = '';
  const palabras = texto
    .replace(/\r?\n/g, ' , ')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/,/g, ' , ')
    .split(/\s+/);

  for (let i = 0; i < palabras.length; i++) {
    const palabra = palabras[i];
    if (!palabra) continue;

    if (palabra === ',' || palabra === ';') {
      if (actual.trim()) {
        nombres.push(actual.trim());
        actual = '';
      }
      continue;
    }

    // Cabecera en medio de línea tras nombre: "michelle rezendiz Mama"
    const baseMid = palabra.replace(/[.:;,]+$/, '').toLowerCase();
    if (actual.trim() && HEADER_MID_LINE.has(baseMid)) {
      nombres.push(actual.trim());
      actual = '';
      continue;
    }

    if (palabra === '&') {
      if (actual.trim()) {
        actual = actual.trimEnd() + ' & ';
      }
      continue;
    }

    if (palabra === 'y' || palabra === 'e') {
      if (actual.trim()) {
        actual += ' ' + palabra;
      }
      continue;
    }

    if (esTratamiento(palabra) && palabra.includes('.')) {
      if (actual) actual += ' ';
      actual += palabra;
      if (i + 1 < palabras.length) {
        actual += ' ' + palabras[i + 1];
        i++;
      }
      continue;
    }

    // Inicial sola con punto: "Juan D. Sánchez" → pega la inicial y sigue
    if (/^[A-Za-zÁÉÍÓÚáéíóúÑñ]\.$/.test(palabra)) {
      if (actual) actual += ' ';
      actual += palabra;
      if (i + 1 < palabras.length) {
        actual += ' ' + palabras[i + 1];
        i++;
      }
      continue;
    }

    if (palabra.endsWith('.') && !esTratamiento(palabra)) {
      const sinPunto = palabra.slice(0, -1);
      if (sinPunto) {
        if (actual) actual += ' ';
        actual += sinPunto;
      }
      if (actual.trim()) {
        nombres.push(actual.trim());
        actual = '';
      }
      continue;
    }

    const siguiente = palabras[i + 1];
    if (siguiente && esCompuesto(palabra, siguiente)) {
      if (actual) actual += ' ';
      actual += palabra + ' ' + siguiente;
      i++;
      continue;
    }

    if (actual) actual = actual.trimEnd() + ' ';
    actual += palabra;
  }

  if (actual.trim()) nombres.push(actual.trim());
  return nombres.filter((n) => n.length > 0);
}

function segmentarBloques(texto: string): ParsedBlock[] {
  const cabeceras = encontrarTodasCabeceras(texto);
  const bloques: ParsedBlock[] = [];

  for (let i = 0; i < cabeceras.length; i++) {
    const cab = cabeceras[i];
    const inicioContenido = cab.fin;
    const finContenido = cabeceras[i + 1] ? cabeceras[i + 1].inicio : texto.length;
    const contenido = texto.slice(inicioContenido, finContenido).trim();

    const cat = canonicalCategory(cab.headerText);
    const names = separarNombres(contenido).filter(esNombreValido);

    bloques.push({
      category: cat,
      names,
      role: cat.role,
      rawBlock: contenido || cab.headerText,
    });
  }

  return bloques;
}

function normalizarNombreParaComparar(name: string): string {
  return normalizeText(name.replace(/[^a-z0-9\s]/gi, ' '));
}

function tokensCapitalizados(texto: string): string[] {
  const tokens: string[] = [];
  const lineas = texto.split(/\r?\n/);

  for (const linea of lineas) {
    let actual = '';
    const palabras = linea.split(/\s+/);
    for (let i = 0; i < palabras.length; i++) {
      const palabra = palabras[i];
      if (!palabra) continue;
      const tieneCorte = /[:;¿¡?¡!.]$/.test(palabra);
      const base = palabra.replace(/[:,;¿¡?¡!.]+$/g, '');
      if (!base) {
        if (actual) {
          tokens.push(actual);
          actual = '';
        }
        continue;
      }
      const esCap = esMayuscula(base);
      const esTratamientoConPunto =
        TRATAMIENTOS.some((t) => base.toLowerCase().startsWith(t) && palabra.includes('.'));

      if (esCap || esTratamientoConPunto) {
        if (actual) actual += ' ';
        actual += base;
        if (esTratamientoConPunto && !tieneCorte && i + 1 < palabras.length) {
          actual += ' ' + palabras[i + 1];
          i++;
        }
      } else {
        if (actual) {
          tokens.push(actual);
          actual = '';
        }
      }
      if (tieneCorte && actual) {
        tokens.push(actual);
        actual = '';
      }
    }
    if (actual) tokens.push(actual);
  }

  return tokens.filter((t) => t.length > 1);
}

export function parseParagraph(
  paragraph: string,
  eventType: 'xv' | 'wedding',
): ParserResult {
  const warnings: Warning[] = [];
  const bloques = segmentarBloques(paragraph);
  const unparsed: string[] = [];
  const individual: ParsedCredit[] = [];

  if (bloques.length === 0 && paragraph.trim()) {
    unparsed.push(paragraph.trim());
    warnings.push({
      type: 'categoria_desconocida',
      message: 'No se reconoció ninguna categoría en el párrafo',
      context: paragraph,
    });
  }

  for (const bloque of bloques) {
    const catLabel = bloque.category.label;

    for (const name of bloque.names) {
      individual.push({
        name,
        relationship: catLabel,
        role: bloque.role,
        declaredGender: bloque.category.declaredGender,
        template: eventType === 'xv' ? 'xv-rose-gold' : 'wedding-classic',
        duration: 5,
        hasSurname: tieneApellido(name),
      } as ParsedCredit);
    }

    if (bloque.names.length === 0 && bloque.rawBlock.trim().length > 0) {
      // No avisar si rawBlock es solo el header residual (contenido vacío)
      const esSoloHeader = bloque.rawBlock.trim() === '' || /^\s*(nombre|nombres|lista)\s+(de|del)\s+/i.test(bloque.rawBlock.trim());
      const contenidoReal = esSoloHeader ? '' : bloque.rawBlock;
      if (contenidoReal.trim().length > 0) {
        const pareceNombre = separarNombres(contenidoReal).some((n) => {
          const parts = n.split(/\s+/).filter((w) => !esParticula(w) && !esTratamiento(w));
          return parts.length > 0;
        });
        if (pareceNombre) {
          unparsed.push(contenidoReal);
          warnings.push({
            type: 'categoria_desconocida',
            message: `Bloque sin nombres reconocibles: "${contenidoReal.trim().slice(0, 80)}"`,
            context: contenidoReal.trim().slice(0, 80),
          });
        }
      }
    }
  }

  // Verificación cruzada
  const NO_ES_NOMBRE = new Set([
    'nombre', 'nombres', 'de', 'del', 'los', 'las', 'y', 'e',
    'honor', 'quinceañera', 'quinceanera', 'quinceañero', 'quinceanero',
    'recuerdo', 'hermanos', 'misa', 'gracias', 'accion', 'acción',
  ]);
  const tokensTexto = tokensCapitalizados(paragraph).filter((t) => {
    if (esTratamiento(t) || esParticula(t)) return false;
    const nt = normalizarNombreParaComparar(t);
    if (NO_ES_NOMBRE.has(nt)) return false;
    // Token compuesto solo de palabras de categoría ("Regalo Sorpresa")
    const palabrasTok = t.split(/\s+/);
    if (palabrasTok.every((p) => esPalabraCategoria(p))) return false;
    if (esPalabraCategoria(t)) return false;
    // Parte de cabecera conocida ("Niña" de "Niña de recuerdo")
    if (HEADER_MID_LINE.has(nt) || HEADER_MID_LINE.has(palabrasTok[0]?.toLowerCase() ?? '')) {
      return false;
    }
    return canonicalCategory(t).kind === 'otro';
  });

  const textoNormalizado = normalizarNombreParaComparar(paragraph);
  const nombresEnCreditos = individual.map((c) => normalizarNombreParaComparar(c.name));

  // omitido: token capitalizado del texto que no aparece en créditos
  for (const token of tokensTexto) {
    const normalizado = normalizarNombreParaComparar(token);
    if (!normalizado) continue;
    const encontrado = nombresEnCreditos.some(
      (c) => c === normalizado || c.includes(normalizado) || normalizado.includes(c),
    );
    if (!encontrado) {
      warnings.push({
        type: 'nombre_omitido',
        message: `Posible nombre omitido: "${token}" no aparece en ningún crédito`,
        context: token,
      });
    }
  }

  // inventado: el nombre del crédito debe aparecer (subcadena) en el texto original normalizado
  for (const credit of individual) {
    const normalizado = normalizarNombreParaComparar(credit.name);
    if (!normalizado) continue;
    if (!textoNormalizado.includes(normalizado)) {
      warnings.push({
        type: 'nombre_inventado',
        message: `Posible nombre inventado: "${credit.name}" no aparece en el texto original`,
        context: credit.name,
      });
    }
  }

  const grouped = agruparCreditos(individual);
  for (const w of grouped.warnings) warnings.push(w as Warning);

  const credits: ParsedCredit[] = grouped.credits.map((c) => ({
    name: c.name,
    relationship: c.relationship,
    role: c.role,
    gender: c.gender,
    template: c.template,
    duration: c.duration,
    hasSurname: c.hasSurname,
  })) as ParsedCredit[];

  return {
    credits,
    warnings,
    unparsed,
    nombresEnTexto: tokensTexto.length,
    nombresEnCreditos: individual.length,
  };
}

export { parseParagraph as parse };
