import { describe, it, expect } from 'vitest';
import type { Credit } from '../../data/schema';
import { validarCreditos, resumirValidacion } from '../validation';

function credit(id: string, name: string, relationship: string, extra: Partial<Credit> = {}): Credit {
  return {
    id,
    name,
    relationship,
    template: 'xv-rose-gold',
    duration: 5,
    order: 0,
    ...extra,
  };
}

function issuesOf(result: ReturnType<typeof validarCreditos>, category: string) {
  return result.issues.filter((issue) => issue.category === category);
}

describe('validarCreditos - integridad', () => {
  it('proyecto vacío produce un error crítico y pide confirmación', () => {
    const result = validarCreditos([]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].severity).toBe('error');
    expect(result.summary.needsConfirmation).toBe(true);
  });

  it('crédito sin nombre y separador vacío se reportan como error', () => {
    const result = validarCreditos([
      credit('a', '', 'Padres'),
      credit('b', 'Ana, , Luis', 'Chambelanes'),
    ]);
    const integrity = issuesOf(result, 'integridad');
    expect(integrity.some((issue) => issue.severity === 'error' && issue.title.includes('sin nombre'))).toBe(true);
    expect(integrity.some((issue) => issue.severity === 'error' && issue.title.includes('Separador vacío'))).toBe(true);
  });

  it('duración fuera de rango propone un ajuste, sin mutar el crédito', () => {
    const original = credit('a', 'Ana López', 'Quinceañera', { duration: 2 });
    const snapshot = JSON.parse(JSON.stringify(original));
    const result = validarCreditos([original]);

    const issue = result.issues.find((i) => i.id === 'integrity-duration:a');
    expect(issue?.fix).toEqual({
      kind: 'patches',
      patches: [{ creditId: 'a', patch: { duration: 4 } }],
    });
    expect(original).toEqual(snapshot);
  });
});

describe('validarCreditos - duplicados y ortografía', () => {
  it('detecta el mismo nombre con mayúsculas, tildes y espacios distintos', () => {
    const result = validarCreditos([
      credit('a', 'María  García', 'Chambelanes'),
      credit('b', 'MARIA GARCIA', 'Chambelanes'),
    ]);
    const duplicate = result.issues.find((issue) => issue.id.startsWith('duplicate:'));
    expect(duplicate).toBeDefined();
    expect(duplicate?.severity).toBe('warning');
    expect(duplicate?.targets).toHaveLength(2);
  });

  it('no marca como duplicado entre funciones distintas, solo informa', () => {
    const result = validarCreditos([
      credit('a', 'Ana López', 'Chambelanes'),
      credit('b', 'Ana López', 'Corte de Honor'),
    ]);
    expect(result.issues.some((issue) => issue.id.startsWith('duplicate:'))).toBe(false);
    const samePerson = result.issues.find((issue) => issue.id.startsWith('same-person:'));
    expect(samePerson?.severity).toBe('info');
  });

  it('nombres parecidos pero distintos generan advertencia sin corrección automática', () => {
    const result = validarCreditos([
      credit('a', 'Carla Gómez', 'Chambelanes'),
      credit('b', 'Carlo Gómez', 'Chambelanes'),
    ]);
    const typo = result.issues.find((issue) => issue.id.startsWith('typo:'));
    expect(typo).toBeDefined();
    expect(typo?.severity).toBe('warning');
    // Dos apariciones distintas: no hay una forma "dominante" que aplicar sola.
    expect(typo?.fix).toBeUndefined();
  });

  it('propone la corrección ortográfica usando la forma más frecuente', () => {
    const result = validarCreditos([
      credit('a', 'Carla Gómez', 'Chambelanes'),
      credit('b', 'Carla Gómez', 'Chambelanes'),
      credit('c', 'Carlo Gómez', 'Chambelanes'),
    ]);
    const typo = result.issues.find((issue) => issue.id.startsWith('typo:'));
    expect(typo?.fix).toEqual({
      kind: 'patches',
      patches: [{ creditId: 'c', patch: { name: 'Carla Gómez' } }],
    });
  });
});

describe('validarCreditos - funciones y parentesco', () => {
  it('función desconocida sugiere la función conocida más parecida', () => {
    const result = validarCreditos([
      credit('a', 'Carlos Ruiz', 'Padrinos de Coron'),
    ]);
    const issue = result.issues.find((i) => i.id === 'unknown-function:a');
    expect(issue).toBeDefined();
    expect(issue?.fix).toEqual({
      kind: 'patches',
      patches: [{ creditId: 'a', patch: { role: 'corona', relationship: 'Padrino de Corona' } }],
    });
  });

  it('función realmente desconocida queda como personalizada y ofrece IA', () => {
    const result = validarCreditos([
      credit('a', 'Carlos Ruiz', 'Padrinos de Zapatos'),
    ]);
    const issue = result.issues.find((i) => i.id === 'unknown-function:a');
    expect(issue?.fix).toBeUndefined();
    expect(issue?.aiAssist).toBe('unknown_function');
  });

  it('padrinos y padrinos con función no se confunden', () => {
    const result = validarCreditos([
      credit('a', 'Ana López', 'Padrinos'),
      credit('b', 'Luis Pérez', 'Padrinos de Corona'),
    ]);
    expect(result.issues.some((issue) => issue.id.startsWith('unknown-function:'))).toBe(false);
    expect(result.issues.some((issue) => issue.id.startsWith('duplicate:'))).toBe(false);
  });

  it('padres separados proponen unirlos en un solo crédito', () => {
    const result = validarCreditos([
      credit('a', 'José López', 'Papá'),
      credit('b', 'María Pérez', 'Mamá'),
    ]);
    const issue = result.issues.find((i) => i.id.startsWith('parents-pair:'));
    expect(issue?.fix).toEqual({
      kind: 'merge',
      creditIds: ['a', 'b'],
      patch: { name: 'José López y María Pérez', relationship: 'Padres' },
    });
  });

  it('padrinos genéricos solo con mujeres sugieren "Madrinas"', () => {
    const result = validarCreditos([
      credit('a', 'Ana López, María Pérez', 'Padrinos'),
    ]);
    const issue = result.issues.find((i) => i.id === 'generic-gender:a');
    expect(issue?.severity).toBe('info');
    expect(issue?.fix).toEqual({
      kind: 'patches',
      patches: [{ creditId: 'a', patch: { relationship: 'Madrinas' } }],
    });
  });
});

describe('validarCreditos - grupos y longitud', () => {
  it('un grupo de 6 personas propone dividirlo en 3 + 3', () => {
    const result = validarCreditos([
      credit('a', 'A, B, C, D, E, F', 'Chambelanes'),
    ]);
    const issue = result.issues.find((i) => i.id.startsWith('distribution-single:'));
    expect(issue?.fix?.kind).toBe('split');
    if (issue?.fix?.kind === 'split') {
      expect(issue.fix.groups).toEqual(['A, B, C', 'D, E, F']);
    }
  });

  it('un grupo de 5 personas se reparte 2 + 3', () => {
    const result = validarCreditos([
      credit('a', 'A, B, C, D, E', 'Cortejos'),
    ]);
    const issue = result.issues.find((i) => i.id.startsWith('distribution-single:'));
    expect(issue?.fix?.kind).toBe('split');
    if (issue?.fix?.kind === 'split') {
      expect(issue.fix.groups.map((group) => group.split(', ').length)).toEqual([2, 3]);
    }
  });

  it('detecta una distribución no equilibrada sin perder personas', () => {
    const result = validarCreditos([
      credit('a', 'A, B', 'Chambelanes'),
      credit('b', 'C, D, E, F', 'Chambelanes'),
    ]);
    const issue = result.issues.find((i) => i.id.startsWith('distribution-uneven:'));
    expect(issue).toBeDefined();
    const targets = issue?.targets ?? [];
    expect(targets).toHaveLength(2);
  });

  it('texto que no cabe en el ancho seguro activa la advertencia de longitud', () => {
    const longName = 'Nombre '.repeat(30).trim();
    const result = validarCreditos(
      [credit('a', longName, 'Padres')],
      { measureText: (text) => text.length * 300 },
    );
    const issue = result.issues.find((i) => i.id === 'long-name:a');
    expect(issue?.severity).toBe('warning');
    expect(issue?.message).toContain('mínimo legible');
  });

  it('un nombre normal no dispara avisos de longitud', () => {
    const result = validarCreditos(
      [credit('a', 'María García', 'Quinceañera')],
      { measureText: (text) => text.length * 50 },
    );
    expect(result.issues.some((issue) => issue.id.startsWith('long-'))).toBe(false);
  });
});

describe('validarCreditos - proyectos antiguos y resumen', () => {
  it('un crédito antiguo sin categoría, role ni gender no rompe la validación', () => {
    const old = {
      id: 'old',
      name: 'Ana López',
      template: 'xv-rose-gold',
      duration: 5,
      order: 0,
    } as unknown as Credit;
    const result = validarCreditos([old]);
    expect(result.summary.credits).toBe(1);
    expect(result.summary.needsConfirmation).toBe(false);
    expect(result.issues.some((issue) => issue.id === 'integrity-empty-relationship:old')).toBe(true);
  });

  it('no muta los créditos ni aplica correcciones', () => {
    const credits = [
      credit('a', 'Jose  Perez', 'Padrinos de Coron', { duration: 2 }),
      credit('b', 'María García', 'Chambelanes'),
    ];
    const snapshot = JSON.parse(JSON.stringify(credits));
    validarCreditos(credits);
    expect(credits).toEqual(snapshot);
  });

  it('el resumen separa errores, advertencias, información y datos correctos', () => {
    const credits = [
      credit('a', 'María García', 'Quinceañera'),
      credit('b', 'María García', 'Quinceañera'),
      credit('c', 'Luis Pérez', 'Quinceañera'),
    ];
    const result = validarCreditos(credits);
    const summary = resumirValidacion(result.issues, credits);
    expect(summary.errors).toBe(0);
    expect(summary.warnings).toBe(1);
    expect(summary.correct).toBe(1);
    expect(summary.credits).toBe(3);
  });
});
