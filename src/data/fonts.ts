/**
 * Fuentes disponibles para los créditos. Se guarda la pila CSS completa en el
 * proyecto, así que los proyectos antiguos (sin estos campos) conservan los
 * valores por defecto: Trajan Pro para nombres y Lato para categorías.
 */
export interface FontOption {
  id: string;
  label: string;
  /** Pila CSS lista para usar en plantillas, medición y vista previa. */
  family: string;
}

export const DEFAULT_NAME_FONT_FAMILY = '"Trajan Pro", Trajan, serif';
export const DEFAULT_RELATIONSHIP_FONT_FAMILY = '"Lato", sans-serif';

export const NAME_FONT_OPTIONS: FontOption[] = [
  { id: 'trajan', label: 'Trajan Pro', family: DEFAULT_NAME_FONT_FAMILY },
  { id: 'didot', label: 'Didot', family: '"Didot", "Bodoni 72", "Times New Roman", serif' },
  {
    id: 'baskerville',
    label: 'Baskerville',
    family: 'Baskerville, "Hoefler Text", Georgia, serif',
  },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, "Times New Roman", serif' },
  { id: 'times', label: 'Times New Roman', family: '"Times New Roman", Times, serif' },
  {
    id: 'system-serif',
    label: 'Serif del sistema',
    family: 'ui-serif, "New York", Georgia, serif',
  },
];

export const RELATIONSHIP_FONT_OPTIONS: FontOption[] = [
  { id: 'lato', label: 'Lato', family: DEFAULT_RELATIONSHIP_FONT_FAMILY },
  {
    id: 'helvetica',
    label: 'Helvetica Neue',
    family: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  },
  {
    id: 'avenir',
    label: 'Avenir Next',
    family: '"Avenir Next", Avenir, "Helvetica Neue", sans-serif',
  },
  {
    id: 'futura',
    label: 'Futura',
    family: 'Futura, "Avenir Next", "Helvetica Neue", sans-serif',
  },
  {
    id: 'gill',
    label: 'Gill Sans',
    family: '"Gill Sans", "Trebuchet MS", sans-serif',
  },
  { id: 'georgia-italic', label: 'Georgia', family: 'Georgia, serif' },
  {
    id: 'system-sans',
    label: 'Sans del sistema',
    family: '-apple-system, "SF Pro Text", "Helvetica Neue", sans-serif',
  },
];
