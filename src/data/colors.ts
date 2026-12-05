import type { TemplateId } from './schema';

export interface ColorPreset {
  name: string;
  /** Color sólido normalizado en formato #RRGGBB (mayúsculas). */
  hex: string;
}

/** Paleta de colores oscuros (texto claro no aplica: son sólidos). */
export const DARK_COLOR_PALETTE: ColorPreset[] = [
  { name: 'Jet Black', hex: '#002F3E' },
  { name: 'Prussian Blue', hex: '#001934' },
  { name: 'Black Forest', hex: '#0D3309' },
  { name: 'Rich Mahogany', hex: '#420000' },
  { name: 'Evergreen', hex: '#0B2A23' },
  { name: 'Rich Mahogany 2', hex: '#3C161F' },
  { name: 'Gris oscuro', hex: '#343A40' },
];

/** Paleta de colores claros. */
export const LIGHT_COLOR_PALETTE: ColorPreset[] = [
  { name: 'Light Cyan', hex: '#CEF3FF' },
  { name: 'White', hex: '#FEFEFF' },
  { name: 'Pastel Pink', hex: '#FFBFC5' },
  { name: 'Tea Green', hex: '#C3FFE0' },
  { name: 'Periwinkle', hex: '#D4D6FF' },
];

export interface ColorGroup {
  id: 'dark' | 'light';
  label: string;
  colors: ColorPreset[];
}

export const COLOR_GROUPS: ColorGroup[] = [
  { id: 'dark', label: 'Oscuros', colors: DARK_COLOR_PALETTE },
  { id: 'light', label: 'Claros', colors: LIGHT_COLOR_PALETTE },
];

/** Color blanco que usaban las plantillas antes de este selector. */
export const DEFAULT_TEXT_COLOR = '#FFFFFF';

/** Color original de cada plantilla (valor de "Restaurar color original"). */
export const TEMPLATE_DEFAULT_TEXT_COLOR: Record<TemplateId, string> = {
  'xv-rose-gold': DEFAULT_TEXT_COLOR,
  'wedding-classic': DEFAULT_TEXT_COLOR,
};

const HEX_PATTERN = /^#?([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

/**
 * Normaliza un HEX escrito por el usuario.
 * Acepta `fff`, `#fff`, `FF00AA`, `#ff00aa`… y devuelve `#RRGGBB` en mayúsculas.
 * Devuelve `null` si el formato no es válido.
 */
export function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  if (!HEX_PATTERN.test(trimmed)) return null;

  let hex = trimmed.replace(/^#/, '').toUpperCase();
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => char + char)
      .join('');
  }
  return `#${hex}`;
}

export function isValidHex(input: string): boolean {
  return normalizeHex(input) !== null;
}

/** Devuelve el preset de paleta cuyo HEX coincide con el valor dado (si existe). */
export function findColorPreset(hex: string): ColorPreset | undefined {
  const normalized = normalizeHex(hex);
  if (!normalized) return undefined;
  return [...DARK_COLOR_PALETTE, ...LIGHT_COLOR_PALETTE].find(
    (preset) => preset.hex === normalized,
  );
}

/** Nombre legible del color: preset conocido o el propio HEX. */
export function describeColor(hex: string): string {
  const normalized = normalizeHex(hex);
  if (!normalized) return hex;
  const preset = findColorPreset(normalized);
  return preset ? preset.name : 'Personalizado';
}
