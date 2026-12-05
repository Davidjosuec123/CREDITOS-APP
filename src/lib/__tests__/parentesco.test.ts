import { describe, it, expect } from 'vitest';
import { parseParagraph } from '../parser';
import { agruparCreditos } from '../grouping';
import { loadEventFromText } from '../../data/storage';
import type { Gender } from '../../data/schema';

function parse(text: string) {
  return parseParagraph(text, 'xv');
}

describe('REGLA 1 - padres unidos en pareja', () => {
  it('A) papá y mamá en entradas separadas → un crédito con ambos', () => {
    const r = parse('Papá: Juan. Mamá: Petra.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan y Petra');
    expect(r.credits[0].relationship).toBe('Padres');
  });

  it('B) mamá primero → se conserva el orden de aparición y se empareja igual', () => {
    const r = parse('Mamá: Petra. Papá: Juan.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Petra y Juan');
    expect(r.credits[0].relationship).toBe('Padres');
  });

  it('C) dos parejas → dos créditos en orden, sin cruzar personas', () => {
    const r = parse('Papá: Juan. Mamá: Petra. Papá: Pedro. Mamá: Ana.');
    expect(r.credits.map((c) => c.name)).toEqual(['Juan y Petra', 'Pedro y Ana']);
    expect(r.credits.every((c) => c.relationship === 'Padres')).toBe(true);
  });

  it('D) solo uno de los padres → conserva el nombre, no inventa pareja', () => {
    const r = parse('Papá: Juan.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan');
    const nombres = r.credits.map((c) => c.name).join(' ');
    expect(nombres).not.toMatch(/Petra|María|Ana/);
  });

  it('no une personas que no son padres', () => {
    const r = parse('Abuelos: Juan Pérez, Petra Gómez.');
    expect(r.credits.length).toBe(2);
    expect(r.credits.map((c) => c.name)).toEqual(['Juan Pérez', 'Petra Gómez']);
  });
});

describe('REGLA 2 - padrinos/madrinas genéricos agrupados', () => {
  it('E) tres nombres → un solo crédito, separados por coma', () => {
    const r = parse('Padrinos: Ana, Luis, Pedro.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Ana, Luis, Pedro');
    expect(r.credits[0].relationship).toBe('Padrinos');
    expect(r.credits[0].role).toBeUndefined();
  });

  it('F) seis nombres → se agrupan y luego se reparten 3 + 3', () => {
    const r = parse('Padrinos: Ana, Luis, Pedro, María, Elena, Carlos.');
    expect(r.credits.map((c) => c.name)).toEqual([
      'Ana, Luis, Pedro',
      'María, Elena, Carlos',
    ]);
    expect(r.credits.map((c) => c.name.split(', ').length)).toEqual([3, 3]);
  });

  it('G) solo nombres sin apellido → no se divide por apellidos', () => {
    const r = parse('Madrinas: Ana, María, Petra, Lucía.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Ana, María, Petra, Lucía');
  });

  it('evita duplicados y avisa', () => {
    const r = parse('Padrinos: Ana, Luis, Ana.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Ana, Luis');
    expect(r.warnings.some((w) => w.type === 'nombre_duplicado')).toBe(true);
  });
});

describe('REGLA 3 - función específica: una persona por crédito', () => {
  it('H) padrino de corona con nombre femenino → manda el término explícito', () => {
    const r = parse('Padrino de corona: María López.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('María López');
    expect(r.credits[0].relationship).toBe('Padrino de Corona');
    expect(r.credits[0].role).toBe('corona');
  });

  it('I) madrina de biblia con nombre masculino → manda el término explícito', () => {
    const r = parse('Madrina de biblia: Juan Pérez.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Juan Pérez');
    expect(r.credits[0].relationship).toBe('Madrina de Biblia');
    expect(r.credits[0].role).toBe('biblia');
  });

  it('J) varias funciones → un crédito por persona con su título', () => {
    const r = parse(
      'Padrinos de corona: Carlos Ruiz. Madrina de biblia: Ana Torres. Padrinos de anillos: Pedro Gómez.',
    );
    expect(r.credits.map((c) => c.name)).toEqual(['Carlos Ruiz', 'Ana Torres', 'Pedro Gómez']);
    expect(r.credits.map((c) => c.role)).toEqual(['corona', 'biblia', 'anillos']);
    expect(r.credits.map((c) => c.relationship)).toEqual([
      'Padrino de Corona',
      'Madrina de Biblia',
      'Padrino de Anillos',
    ]);
  });

  it('M) misma función con varias personas → cada una en su crédito', () => {
    const r = parse('Padrinos de corona: Carlos Ruiz, Elena Torres, Pedro Gómez.');
    expect(r.credits.length).toBe(3);
    expect(r.credits.map((c) => c.name)).toEqual(['Carlos Ruiz', 'Elena Torres', 'Pedro Gómez']);
    expect(r.credits.every((c) => c.role === 'corona')).toBe(true);
    expect(r.credits.map((c) => c.relationship)).toEqual([
      'Padrino de Corona',
      'Madrina de Corona',
      'Padrino de Corona',
    ]);
  });
});

describe('REGLA 4 - prioridad del género', () => {
  it('K) género explícito contrario al nombre gana', () => {
    const r = agruparCreditos([
      {
        name: 'Carlos Ruiz',
        relationship: 'Padrinos',
        role: 'corona',
        gender: 'female' as Gender,
        template: 'xv-rose-gold',
      },
    ]);
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].name).toBe('Carlos Ruiz');
    expect(r.credits[0].relationship).toBe('Madrina de Corona');
    expect(r.credits[0].gender).toBe('female');
  });

  it('L) nombre ambiguo → no adivina, usa título plural y avisa', () => {
    const r = parse('Padrinos de corona: Guadalupe.');
    expect(r.credits.length).toBe(1);
    expect(r.credits[0].relationship).toBe('Padrinos de Corona');
    expect(r.warnings.some((w) => w.type === 'genero_ambiguo')).toBe(true);
  });
});

describe('REGLA 5 - variantes y typos de funciones', () => {
  it('N) reconoce coroma, bivlia y aras sin confundirlos con nombres', () => {
    const r = parse(
      'Padrinos de coroma: Carlos Ruiz. Madrina de bivlia: María López. Padrinos de aras: Pedro Gómez.',
    );
    expect(r.credits.map((c) => c.role)).toEqual(['corona', 'biblia', 'arras']);
    expect(r.credits.map((c) => c.name)).toEqual(['Carlos Ruiz', 'María López', 'Pedro Gómez']);
    expect(r.credits.map((c) => c.relationship)).toEqual([
      'Padrino de Corona',
      'Madrina de Biblia',
      'Padrino de Arras',
    ]);
  });
});

describe('REGLA 6 - compatibilidad con JSON antiguos', () => {
  it('O) proyecto sin gender se carga sin romperse', () => {
    const json = JSON.stringify({
      id: 'evt-1',
      name: 'Prueba',
      type: 'xv',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      credits: [
        {
          id: 'cred-1',
          name: 'Carlos Ruiz',
          relationship: 'Padrinos',
          role: 'corona',
          template: 'xv-rose-gold',
          duration: 5,
          order: 0,
        },
      ],
    });

    const ev = loadEventFromText(json);
    expect(ev).not.toBeNull();
    expect(ev!.credits[0].name).toBe('Carlos Ruiz');
    expect(ev!.credits[0].role).toBe('corona');
    expect(ev!.credits[0].gender).toBeUndefined();
  });
});
