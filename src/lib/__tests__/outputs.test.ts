import { describe, it, expect } from 'vitest';
import { planOutputs, sanitizeFileName } from '../outputs';
import type { Credit } from '../../data/schema';

function credit(id: string, relationship: string, name = 'Test'): Credit {
  return {
    id,
    name,
    relationship,
    template: 'xv-rose-gold',
    duration: 5,
    order: 0,
  };
}

describe('sanitizeFileName', () => {
  it('convierte a snake-kebab minúsculas', () => {
    expect(sanitizeFileName('Corte de Honor')).toBe('corte-de-honor');
  });

  it('quita acentos', () => {
    expect(sanitizeFileName('Padrino de Biblia')).toBe('padrino-de-biblia');
    expect(sanitizeFileName('Madrina de Velación')).toBe('madrina-de-velacion');
  });

  it('elimina caracteres raros y colapsa guiones', () => {
    expect(sanitizeFileName('¡Padres! (xv)')).toBe('padres-xv');
    expect(sanitizeFileName('---')).toBe('credito');
    expect(sanitizeFileName('')).toBe('credito');
  });

  it('trunca a 60 caracteres', () => {
    const long = 'a'.repeat(100);
    expect(sanitizeFileName(long).length).toBeLessThanOrEqual(60);
  });
});

describe('planOutputs', () => {
  it('asigna nombre de categoría sin sufijo la primera vez', () => {
    const plan = planOutputs([credit('1', 'Corte de Honor')], 'quince-de-ana');
    expect(plan[0].fileName).toBe('corte-de-honor');
    expect(plan[0].outputPath).toBe('output/quince-de-ana/corte-de-honor.mov');
  });

  it('agrega -2, -3 en categorías repetidas', () => {
    const plan = planOutputs(
      [credit('1', 'Padrinos'), credit('2', 'Padrinos'), credit('3', 'Padrinos')],
      'boda-luis',
    );
    expect(plan.map((p) => p.fileName)).toEqual(['padrinos', 'padrinos-2', 'padrinos-3']);
  });

  it('no mezcla contadores entre categorías distintas', () => {
    const plan = planOutputs(
      [credit('1', 'Padres'), credit('2', 'Abuelos'), credit('3', 'Padres')],
      'ev',
    );
    expect(plan.map((p) => p.fileName)).toEqual(['padres', 'abuelos', 'padrinos-2'.replace('padrinos', 'padres')]);
    expect(plan[2].fileName).toBe('padres-2');
  });

  it('usa sanitize en la categoría', () => {
    const plan = planOutputs([credit('1', 'Corte de Honor')], 'ev');
    expect(plan[0].fileName).toBe('corte-de-honor');
  });

  it('respeta outputRoot custom', () => {
    const plan = planOutputs([credit('1', 'Padres')], 'ev', '/tmp/out');
    expect(plan[0].outputPath).toBe('/tmp/out/ev/padres.mov');
  });

  it('preserva creditId para mapear de vuelta', () => {
    const plan = planOutputs([credit('abc', 'Padres')], 'ev');
    expect(plan[0].creditId).toBe('abc');
  });

  it('nombre vacío de categoría cae a name y luego a credito', () => {
    const plan = planOutputs([credit('1', '', 'María García')], 'ev');
    expect(plan[0].fileName).toBe('maria-garcia');
  });
});
