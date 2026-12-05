import { describe, it, expect } from 'vitest';
import { parseParagraph } from '../parser';
import { FIXTURES } from '../__fixtures__/parrafos';

describe('parseParagraph - fixtures', () => {
  it('padres y abuelos - uno por video', () => {
    const f = FIXTURES[0];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(f.expectedCredits.length);
    for (const ec of f.expectedCredits) {
      expect(r.credits.some((c) => c.name === ec.name && c.relationship === ec.relationship)).toBe(true);
    }
  });

  it('chambelanes 5 nombres - se reparten 2+3', () => {
    const f = FIXTURES[1];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(2);
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([2, 3]);
    const todos = r.credits.flatMap((c) => c.name.split(', ')).join(' ');
    expect(todos).toContain('Juan');
    expect(todos).toContain('Pedro');
    expect(todos).toContain('Ana');
  });

  it('corte de honor 5 con apellido - 2 videos (2+3)', () => {
    const f = FIXTURES[2];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(2);
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([2, 3]);
  });

  it('corte de honor 8 con apellido - 3 videos (2+3+3)', () => {
    const f = FIXTURES[3];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(3);
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([2, 3, 3]);
  });

  it('corte de honor 9 con apellido - 3 videos (3+3+3)', () => {
    const f = FIXTURES[4];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(3);
    for (const c of r.credits) {
      expect(c.name.split(', ').length).toBe(3);
    }
  });

  it('padrinos con función - video individual cada uno', () => {
    const f = FIXTURES[5];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(3);
    const roles = r.credits.map((c) => c.role).sort();
    expect(roles).toEqual(['anillos', 'corona', 'corona']);
    for (const c of r.credits) {
      expect(c.relationship).toMatch(/Padrino|Madrina/);
      expect(c.role).toBeDefined();
    }
  });

  it('padrino de biblia - función extraída', () => {
    const f = FIXTURES[6];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].relationship).toMatch(/Padrino|Madrina/);
    expect(r.credits[0].role).toBe('biblia');
  });

  it('párrafo mixto desordenado', () => {
    const f = FIXTURES[7];
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(f.expectedCredits.length);
    for (const ec of f.expectedCredits) {
      expect(r.credits.some((c) => c.name === ec.name)).toBe(true);
    }
  });

  it('formato real de David (prefijos, líneas, &, categorías mixtas)', () => {
    const f = FIXTURES.find((x) => x.id === 'formato-real-david-xv')!;
    const r = parseParagraph(f.paragraph, f.eventType);
    expect(r.credits.length).toBe(f.expectedCredits.length);
    expect(r.unparsed).toEqual([]);
    for (const ec of f.expectedCredits) {
      const match = r.credits.find((c) => c.name === ec.name);
      expect(match, `falta crédito: ${ec.name}`).toBeDefined();
      expect(match!.relationship).toBe(ec.relationship);
      if (ec.hasSurname !== undefined) expect(match!.hasSurname).toBe(ec.hasSurname);
    }
    // Sin falsos positivos de "Nombre de" ni inventados
    const inventados = r.warnings.filter((w) => w.type === 'nombre_inventado');
    expect(inventados).toEqual([]);
    const omitidos = r.warnings.filter((w) => w.type === 'nombre_omitido');
    expect(omitidos).toEqual([]);
  });
});

describe('parseParagraph - nombres compuestos y tratamientos', () => {
  it('protege "María José" como un solo nombre', () => {
    const r = parseParagraph('Chambelanes: María José, Juan Pérez', 'xv');
    const mariaJose = r.credits.find((c) => c.name.includes('María José'));
    expect(mariaJose).toBeDefined();
  });

  it('protege "Juan Carlos" como un solo nombre', () => {
    const r = parseParagraph('Chambelanes: Juan Carlos, María López', 'xv');
    const juanCarlos = r.credits.find((c) => c.name.includes('Juan Carlos'));
    expect(juanCarlos).toBeDefined();
  });

  it('protege "Dra. López" como tratamiento + nombre', () => {
    const r = parseParagraph('Padrinos: Dra. López, Juan García', 'wedding');
    const dra = r.credits.find((c) => c.name.includes('Dra.'));
    expect(dra).toBeDefined();
  });

  it('"Juan y María" van juntos (pareja) en categorías no-padres', () => {
    const r = parseParagraph('Padrinos: Juan y María', 'wedding');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan y María');
  });

  it('"Juan y María" van juntos incluso en padres (pareja)', () => {
    const r = parseParagraph('Padres: Juan y María', 'xv');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan y María');
  });

  it('"Padres: María García, José López" → separados por coma', () => {
    const r = parseParagraph('Padres: María García, José López', 'xv');
    expect(r.credits.length).toBe(2);
    expect(r.credits[0].name).toBe('María García');
    expect(r.credits[1].name).toBe('José López');
  });

  it('"chambelán de honor" → categoría completa con acento', () => {
    const r = parseParagraph('Chambelán de honor: Juan García, María López', 'xv');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].relationship).toBe('Chambelán de Honor');
  });

  it('"damas de honor" → categoría completa', () => {
    const r = parseParagraph('Damas de honor: Ana Torres, Sofía Ruiz', 'xv');
    expect(r.credits[0].relationship).toBe('Damas de Honor');
  });

  it('encabezado desconocido va a unparsed', () => {
    const r = parseParagraph('Algo raro: Juan Pérez', 'xv');
    expect(r.unparsed.length).toBeGreaterThan(0);
  });
});

describe('parseParagraph - verificación cruzada', () => {
  it('adviértede nombre omitido', () => {
    const r = parseParagraph('Padres: María García. También está Carlos López.', 'xv');
    const omitidos = r.warnings.filter((w) => w.type === 'nombre_omitido');
    expect(omitidos.length).toBeGreaterThan(0);
  });
});
