import { describe, expect, it } from 'vitest';
import type { Event } from '../../data/schema';
import { newCredit, newEvent } from '../../data/schema';
import {
  DEFAULT_NAME_FONT_FAMILY,
  DEFAULT_RELATIONSHIP_FONT_FAMILY,
  NAME_FONT_OPTIONS,
  RELATIONSHIP_FONT_OPTIONS,
} from '../../data/fonts';
import { fontMeasure } from '../autofit';
import { validarEvento } from '../validation';

function proyecto(overrides: Partial<Event> = {}): Event {
  return newEvent({
    name: 'Prueba de fuentes',
    credits: [newCredit({ name: 'María García', relationship: 'Madre' })],
    ...overrides,
  });
}

describe('fuentes de los créditos', () => {
  it('usa Trajan Pro para nombres y Lato para categorías por defecto', () => {
    expect(DEFAULT_NAME_FONT_FAMILY).toContain('Trajan Pro');
    expect(DEFAULT_RELATIONSHIP_FONT_FAMILY).toContain('Lato');
    expect(NAME_FONT_OPTIONS[0].family).toBe(DEFAULT_NAME_FONT_FAMILY);
    expect(RELATIONSHIP_FONT_OPTIONS[0].family).toBe(DEFAULT_RELATIONSHIP_FONT_FAMILY);
  });

  it('construye la fuente de medición con el peso y estilo correctos', () => {
    expect(fontMeasure('Georgia, serif')).toBe('400 100px Georgia, serif');
    expect(fontMeasure('Georgia, serif', true)).toBe('italic 400 100px Georgia, serif');
  });

  it('la validación mide con las fuentes guardadas en el proyecto', () => {
    const fonts: string[] = [];
    const event = proyecto({
      nameFontFamily: 'Georgia, serif',
      relationshipFontFamily: 'Futura, sans-serif',
    });

    validarEvento(event, {
      measureText: (_text, font) => {
        fonts.push(font);
        return 100;
      },
    });

    expect(fonts).toContain('400 100px Georgia, serif');
    expect(fonts).toContain('italic 400 100px Futura, sans-serif');
  });

  it('los proyectos antiguos miden con Trajan Pro y Lato', () => {
    const fonts: string[] = [];

    validarEvento(proyecto(), {
      measureText: (_text, font) => {
        fonts.push(font);
        return 100;
      },
    });

    expect(fonts).toContain(`400 100px ${DEFAULT_NAME_FONT_FAMILY}`);
    expect(fonts).toContain(`italic 400 100px ${DEFAULT_RELATIONSHIP_FONT_FAMILY}`);
  });
});
