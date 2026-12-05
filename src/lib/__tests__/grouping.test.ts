import { describe, it, expect } from 'vitest';
import {
  agruparCreditos,
  distribuirEnGrupos,
  MAX_POR_GRUPO,
  MAX_SIN_DIVIDIR,
} from '../grouping';

const baseCredit = (name: string, relationship: string, hasSurname = false) => ({
  name,
  relationship,
  template: 'xv-rose-gold' as const,
  hasSurname,
});

/** Tabla obligatoria de distribución (sección 2 del requerimiento). */
const DISTRIBUCIONES: Record<number, number[]> = {
  1: [1],
  2: [2],
  3: [3],
  4: [4],
  5: [2, 3],
  6: [3, 3],
  7: [2, 2, 3],
  8: [2, 3, 3],
  9: [3, 3, 3],
  10: [2, 2, 3, 3],
  11: [2, 3, 3, 3],
  12: [3, 3, 3, 3],
  13: [2, 2, 3, 3, 3],
  14: [2, 3, 3, 3, 3],
  15: [3, 3, 3, 3, 3],
};

const CATEGORIAS_GRUPALES = ['Chambelanes', 'Corte de Honor', 'Cortejos', 'Padrinos', 'Madrinas'];

function nombresConApellido(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `Persona ${i + 1} Apellido`);
}

describe('agruparCreditos - padres y abuelos', () => {
  it('padres genéricos: un video por persona', () => {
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

  it('padres y abuelos no se reparten aunque superen 5', () => {
    const padres = nombresConApellido(6).map((n) => baseCredit(n, 'Padres', true));
    const abuelos = nombresConApellido(6).map((n) => baseCredit(n, 'Abuelos', true));
    expect(agruparCreditos(padres).credits.length).toBe(6);
    expect(agruparCreditos(abuelos).credits.length).toBe(6);
  });
});

describe('distribuirEnGrupos - tabla 1..15', () => {
  for (const [total, esperado] of Object.entries(DISTRIBUCIONES)) {
    const n = Number(total);
    it(`${n} personas → ${esperado.join(' + ')}`, () => {
      const grupos = distribuirEnGrupos(nombresConApellido(n));
      expect(grupos.map((g) => g.length)).toEqual(esperado);
      expect(grupos.flat()).toEqual(nombresConApellido(n));
    });
  }
});

describe.each(CATEGORIAS_GRUPALES)('distribución en %s', (categoria) => {
  for (const [total, esperado] of Object.entries(DISTRIBUCIONES)) {
    const n = Number(total);
    it(`${n} personas → ${esperado.join(' + ')}`, () => {
      const nombres = nombresConApellido(n);
      const r = agruparCreditos(nombres.map((name) => baseCredit(name, categoria, true)));

      const tamanos = r.credits.map((c) => c.name.split(', ').length);
      expect(tamanos).toEqual(esperado);

      // Nunca se pierde, duplica ni modifica un nombre.
      const nombresFinales = r.credits.flatMap((c) => c.name.split(', '));
      expect(nombresFinales).toEqual(nombres);
      expect(new Set(nombresFinales).size).toBe(n);
      expect(tamanos.reduce((suma, t) => suma + t, 0)).toBe(n);

      // Misma categoría/estilo en todos los grupos.
      expect(new Set(r.credits.map((c) => c.relationship)).size).toBe(1);
      expect(new Set(r.credits.map((c) => c.template)).size).toBe(1);

      if (n > MAX_SIN_DIVIDIR) {
        for (const tamano of tamanos) {
          expect(tamano).toBeLessThanOrEqual(MAX_POR_GRUPO);
          expect(tamano).toBeGreaterThan(1);
        }
      }
    });
  }
});

describe('agruparCreditos - corte/chambelanes/damas', () => {
  it('3 integrantes → un solo video', () => {
    const r = agruparCreditos([
      baseCredit('Juan', 'Chambelanes', false),
      baseCredit('Pedro', 'Chambelanes', false),
      baseCredit('Carlos', 'Chambelanes', false),
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan, Pedro, Carlos');
  });

  it('6 integrantes sin apellido → 3 + 3', () => {
    const nombres = ['Juan', 'Pedro', 'Carlos', 'Luis', 'Ana', 'María'];
    const r = agruparCreditos(nombres.map((n) => baseCredit(n, 'Chambelanes', false)));
    expect(r.credits.map((c) => c.name)).toEqual([
      'Juan, Pedro, Carlos',
      'Luis, Ana, María',
    ]);
  });

  it('≤4 con apellido → un solo video', () => {
    const r = agruparCreditos([
      baseCredit('Juan García', 'Corte de Honor', true),
      baseCredit('María López', 'Corte de Honor', true),
      baseCredit('Carlos Ruiz', 'Corte de Honor', true),
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan García, María López, Carlos Ruiz');
  });

  it('5 con apellido → 2 + 3', () => {
    const nombres = ['Juan García', 'María López', 'Carlos Ruiz', 'Ana Torres', 'Pedro Mendoza'];
    const r = agruparCreditos(nombres.map((n) => baseCredit(n, 'Corte de Honor', true)));
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([2, 3]);
  });

  it('8 con apellido → 2 + 3 + 3', () => {
    const nombres = nombresConApellido(8);
    const r = agruparCreditos(nombres.map((n) => baseCredit(n, 'Corte de Honor', true)));
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([2, 3, 3]);
  });

  it('9 con apellido → 3 + 3 + 3', () => {
    const nombres = nombresConApellido(9);
    const r = agruparCreditos(nombres.map((n) => baseCredit(n, 'Corte de Honor', true)));
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([3, 3, 3]);
  });

  it('15 con apellido → 3 + 3 + 3 + 3 + 3', () => {
    const nombres = nombresConApellido(15);
    const r = agruparCreditos(nombres.map((n) => baseCredit(n, 'Corte de Honor', true)));
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([3, 3, 3, 3, 3]);
  });

  it('mezcla con y sin apellido ≤5 → un solo video, sin aviso de mezcla', () => {
    const r = agruparCreditos([
      baseCredit('Juan García', 'Corte de Honor', true),
      baseCredit('María', 'Corte de Honor', false),
      baseCredit('Pedro', 'Corte de Honor', false),
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan García, María, Pedro');
    expect(r.warnings.filter((w) => w.type === 'mezcla_apellido').length).toBe(0);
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

  it('función con más de 5 personas → siguen siendo individuales', () => {
    const nombres = nombresConApellido(6);
    const r = agruparCreditos(
      nombres.map((name) => ({ ...baseCredit(name, 'Padrinos', true), role: 'corona' })),
    );
    expect(r.credits.length).toBe(6);
    expect(r.credits.map((c) => c.name)).toEqual(nombres);
  });
});

describe('constantes', () => {
  it('máximo 3 por grupo y 4 sin dividir (5 → 2+3)', () => {
    expect(MAX_POR_GRUPO).toBe(3);
    expect(MAX_SIN_DIVIDIR).toBe(4);
  });
});
