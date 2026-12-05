import { describe, expect, it } from 'vitest';
import {
  COLOR_GROUPS,
  DARK_COLOR_PALETTE,
  DEFAULT_TEXT_COLOR,
  LIGHT_COLOR_PALETTE,
  TEMPLATE_DEFAULT_TEXT_COLOR,
  describeColor,
  findColorPreset,
  isValidHex,
  normalizeHex,
} from '../colors';

describe('paletas de color', () => {
  it('incluye los 7 colores oscuros con sus HEX exactos', () => {
    expect(DARK_COLOR_PALETTE).toEqual([
      { name: 'Jet Black', hex: '#002F3E' },
      { name: 'Prussian Blue', hex: '#001934' },
      { name: 'Black Forest', hex: '#0D3309' },
      { name: 'Rich Mahogany', hex: '#420000' },
      { name: 'Evergreen', hex: '#0B2A23' },
      { name: 'Rich Mahogany 2', hex: '#3C161F' },
      { name: 'Gris oscuro', hex: '#343A40' },
    ]);
  });

  it('incluye los 5 colores claros con sus HEX exactos', () => {
    expect(LIGHT_COLOR_PALETTE).toEqual([
      { name: 'Light Cyan', hex: '#CEF3FF' },
      { name: 'White', hex: '#FEFEFF' },
      { name: 'Pastel Pink', hex: '#FFBFC5' },
      { name: 'Tea Green', hex: '#C3FFE0' },
      { name: 'Periwinkle', hex: '#D4D6FF' },
    ]);
  });

  it('agrupa las paletas en Oscuros y Claros', () => {
    expect(COLOR_GROUPS.map((g) => g.label)).toEqual(['Oscuros', 'Claros']);
    expect(COLOR_GROUPS[0].colors).toBe(DARK_COLOR_PALETTE);
    expect(COLOR_GROUPS[1].colors).toBe(LIGHT_COLOR_PALETTE);
  });

  it('todos los HEX de las paletas son válidos y únicos', () => {
    const hexes = [...DARK_COLOR_PALETTE, ...LIGHT_COLOR_PALETTE].map((c) => c.hex);
    expect(hexes.every(isValidHex)).toBe(true);
    expect(new Set(hexes).size).toBe(hexes.length);
  });
});

describe('normalizeHex / isValidHex', () => {
  it('acepta #RRGGBB y lo deja en mayúsculas', () => {
    expect(normalizeHex('#cef3ff')).toBe('#CEF3FF');
    expect(normalizeHex(' 001934 ')).toBe('#001934');
  });

  it('expande #RGB a #RRGGBB', () => {
    expect(normalizeHex('#abc')).toBe('#AABBCC');
    expect(normalizeHex('f0a')).toBe('#FF00AA');
  });

  it('rechaza formatos inválidos', () => {
    for (const bad of ['', '#', '#12', '#12345', '#GGGGGG', 'rojo', '#1234567', '#12 34 56']) {
      expect(normalizeHex(bad)).toBeNull();
      expect(isValidHex(bad)).toBe(false);
    }
  });
});

describe('colores por defecto de plantilla', () => {
  it('el color original es el blanco que ya usaban las plantillas', () => {
    expect(DEFAULT_TEXT_COLOR).toBe('#FFFFFF');
    expect(TEMPLATE_DEFAULT_TEXT_COLOR['xv-rose-gold']).toBe('#FFFFFF');
    expect(TEMPLATE_DEFAULT_TEXT_COLOR['wedding-classic']).toBe('#FFFFFF');
  });
});

describe('descripción y búsqueda de presets', () => {
  it('encuentra presets sin importar mayúsculas ni el #', () => {
    expect(findColorPreset('cef3ff')?.name).toBe('Light Cyan');
    expect(findColorPreset('#420000')?.name).toBe('Rich Mahogany');
  });

  it('describe un color personalizado', () => {
    expect(describeColor('#FF00AA')).toBe('Personalizado');
    expect(describeColor('#cef3ff')).toBe('Light Cyan');
  });

  it('devuelve undefined para colores inválidos', () => {
    expect(findColorPreset('no-es-color')).toBeUndefined();
    expect(describeColor('no-es-color')).toBe('no-es-color');
  });
});
