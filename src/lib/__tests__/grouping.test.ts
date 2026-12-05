import { describe, it, expect } from 'vitest';
import { agruparCreditos, MAX_POR_VIDEO } from '../grouping';

const baseCredit = (name: string, relationship: string, hasSurname = false) => ({
  name,
  relationship,
  template: 'xv-rose-gold' as const,
  hasSurname,
});

describe('agruparCreditos - padres y abuelos', () => {
  it('padres: un video por persona', () => {
    const r = agruparCreditos([
      baseCredit('María García', 'Padres', true),
      baseCredit('José López', 'Padres', true),
    ]);
    expect(r.credits.length).toBe(2);
    expect(r.warnings.length).toBe(0);
  });

  it('abuelos: un video por persona', () => {
    const r = agruparCreditos([
      baseCredit('Juan Pérez', 'Abuelos', true),
      baseCredit('Ana Gómez', 'Abuelos', true),
    ]);
    expect(r.credits.length).toBe(2);
  });
});

describe('agruparCreditos - corte/chambelanes/damas sin apellido', () => {
  it('solo nombres → todos juntos separados por coma', () => {
    const r = agruparCreditos([
      baseCredit('Juan', 'Chambelanes', false),
      baseCredit('Pedro', 'Chambelanes', false),
      baseCredit('Carlos', 'Chambelanes', false),
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan, Pedro, Carlos');
  });

  it('solo nombres > 4 → agrupar todos (sin tope cuando no hay apellido)', () => {
    const nombres = ['Juan', 'Pedro', 'Carlos', 'Luis', 'Ana', 'María'];
    const inputs = nombres.map((n) => baseCredit(n, 'Chambelanes', false));
    const r = agruparCreditos(inputs);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toContain('Ana');
    expect(r.credits[0].name).toContain('María');
  });
});

describe('agruparCreditos - corte/chambelanes/damas con apellido', () => {
  it('≤4 con apellido → un solo video', () => {
    const r = agruparCreditos([
      baseCredit('Juan García', 'Corte de Honor', true),
      baseCredit('María López', 'Corte de Honor', true),
      baseCredit('Carlos Ruiz', 'Corte de Honor', true),
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toContain('Juan García');
    expect(r.credits[0].name).toContain('María López');
    expect(r.credits[0].name).toContain('Carlos Ruiz');
  });

  it('5 con apellido → 2 videos (3+2)', () => {
    const nombres = ['Juan García', 'María López', 'Carlos Ruiz', 'Ana Torres', 'Pedro Mendoza'];
    const inputs = nombres.map((n) => baseCredit(n, 'Corte de Honor', true));
    const r = agruparCreditos(inputs);
    expect(r.credits.length).toBe(2);
    expect(r.credits[0].name.split(', ').length).toBe(3);
    expect(r.credits[1].name.split(', ').length).toBe(2);
  });

  it('8 con apellido → 2 videos (4+4)', () => {
    const nombres = ['Juan García', 'María López', 'Carlos Ruiz', 'Ana Torres', 'Pedro Mendoza', 'Lucía Ramírez', 'Diego Herrera', 'Elena Vargas'];
    const inputs = nombres.map((n) => baseCredit(n, 'Corte de Honor', true));
    const r = agruparCreditos(inputs);
    expect(r.credits.length).toBe(2);
    expect(r.credits[0].name.split(', ').length).toBe(4);
    expect(r.credits[1].name.split(', ').length).toBe(4);
  });

  it('9 con apellido → 3 videos (3+3+3)', () => {
    const nombres = ['Juan García', 'María López', 'Carlos Ruiz', 'Ana Torres', 'Pedro Mendoza', 'Lucía Ramírez', 'Diego Herrera', 'Elena Vargas', 'Sofía Muñoz'];
    const inputs = nombres.map((n) => baseCredit(n, 'Corte de Honor', true));
    const r = agruparCreditos(inputs);
    expect(r.credits.length).toBe(3);
    for (const c of r.credits) {
      expect(c.name.split(', ').length).toBe(3);
    }
  });

  it('15 con apellido → 4 videos equilibrados', () => {
    const nombres = Array.from({ length: 15 }, (_, i) => `Persona ${i} Apellido`);
    const inputs = nombres.map((n) => baseCredit(n, 'Corte de Honor', true));
    const r = agruparCreditos(inputs);
    expect(r.credits.length).toBe(4);
    // Verificar que no hay video con un solo nombre
    for (const c of r.credits) {
      expect(c.name.split(', ').length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('agruparCreditos - padrinos con función', () => {
  it('padrino/madrina con función → video individual y título según género', () => {
    const r = agruparCreditos([
      { ...baseCredit('Carlos Ruiz', 'Padrinos', true), role: 'corona' },
      { ...baseCredit('Elena Torres', 'Padrinos', true), role: 'corona' },
    ]);
    expect(r.credits.length).toBe(2);
    expect(r.credits[0].relationship).toBe('Padrino de Corona');
    expect(r.credits[1].relationship).toBe('Madrina de Corona');
    for (const c of r.credits) {
      expect(c.role).toBe('corona');
    }
  });
});

describe('agruparCreditos - mezcla con y sin apellido', () => {
  it('mezcla → warning y cada nombre en su propio video (opción B)', () => {
    const r = agruparCreditos([
      baseCredit('Juan García', 'Corte de Honor', true),
      baseCredit('María', 'Corte de Honor', false),
      baseCredit('Pedro', 'Corte de Honor', false),
    ]);
    const mezclaWarnings = r.warnings.filter((w) => w.type === 'mezcla_apellido');
    expect(mezclaWarnings.length).toBe(1);
    expect(r.credits.length).toBe(3);
    expect(r.credits.map((c) => c.name)).toEqual(['Juan García', 'María', 'Pedro']);
    expect(r.credits[0].hasSurname).toBe(true);
    expect(r.credits[1].hasSurname).toBe(false);
    expect(r.credits[2].hasSurname).toBe(false);
  });
});

describe('constantes', () => {
  it('MAX_POR_VIDEO es 4', () => {
    expect(MAX_POR_VIDEO).toBe(4);
  });
});
