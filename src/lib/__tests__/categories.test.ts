import { describe, it, expect } from 'vitest';
import { canonicalCategory } from '../categories';
import { FUNCIONES_CANANICAS } from '../../config/funciones';

describe('canonicalCategory - variantes y acentos', () => {
  it('reconoce "madre" como padres', () => {
    const r = canonicalCategory('madre');
    expect(r.kind).toBe('padres');
    expect(r.label).toBe('Madre');
  });

  it('reconoce "papá" como padres', () => {
    const r = canonicalCategory('papá');
    expect(r.kind).toBe('padres');
  });

  it('reconoce "padres" (plural) como padres', () => {
    const r = canonicalCategory('padres');
    expect(r.kind).toBe('padres');
  });

  it('reconoce "abuelo" como abuelos', () => {
    const r = canonicalCategory('abuelo');
    expect(r.kind).toBe('abuelos');
  });

  it('reconoce "abuelas" como abuelos', () => {
    const r = canonicalCategory('abuelas');
    expect(r.kind).toBe('abuelos');
    expect(r.label).toBe('Abuelas');
  });

  it('reconoce "chambelán" como corte', () => {
    const r = canonicalCategory('chambelán');
    expect(r.kind).toBe('corte');
  });

  it('reconoce "chambelanes" como corte', () => {
    const r = canonicalCategory('chambelanes');
    expect(r.kind).toBe('corte');
  });

  it('reconoce "chambelán de honor" completo con label acentuado', () => {
    const r = canonicalCategory('chambelán de honor');
    expect(r.kind).toBe('corte');
    expect(r.label).toBe('Chambelán de Honor');
  });

  it('reconoce "chambelanes de honor" completo', () => {
    const r = canonicalCategory('chambelanes de honor');
    expect(r.kind).toBe('corte');
    expect(r.label).toBe('Chambelanes de Honor');
  });

  it('reconoce "damas de honor" completo', () => {
    const r = canonicalCategory('damas de honor');
    expect(r.kind).toBe('corte');
    expect(r.label).toBe('Damas de Honor');
  });

  it('reconoce "dama de honor" como corte', () => {
    const r = canonicalCategory('dama de honor');
    expect(r.kind).toBe('corte');
    expect(r.label).toBe('Dama de Honor');
  });

  it('reconoce "corte de honor" como corte', () => {
    const r = canonicalCategory('corte de honor');
    expect(r.kind).toBe('corte');
  });

  it('reconoce "padrino" como padrinos', () => {
    const r = canonicalCategory('padrino');
    expect(r.kind).toBe('padrinos');
  });

  it('reconoce "madrinas" como padrinos', () => {
    const r = canonicalCategory('madrinas');
    expect(r.kind).toBe('padrinos');
  });

  it('categoría desconocida devuelve otro', () => {
    const r = canonicalCategory('algo raro');
    expect(r.kind).toBe('otro');
  });
});

describe('canonicalCategory - función extraída', () => {
  it('extrae "corona" de "padrinos de corona"', () => {
    const r = canonicalCategory('padrinos de corona');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('corona');
  });

  it('extrae "anillos" de "madrina de anillos"', () => {
    const r = canonicalCategory('madrina de anillos');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('anillos');
  });

  it('extrae "arras" de "padrinos de arras"', () => {
    const r = canonicalCategory('padrinos de arras');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('arras');
  });

  it('extrae "biblia" de "padrino de bibli" (fix bibli)', () => {
    const r = canonicalCategory('padrino de bibli');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('biblia');
  });

  it('extrae "cojín" de "madrina de cojín"', () => {
    const r = canonicalCategory('madrina de cojín');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('cojín');
  });

  it('extrae "cojín" de "padrino de cojin" (fix cojin)', () => {
    const r = canonicalCategory('padrino de cojin');
    expect(r.kind).toBe('padrinos');
    expect(r.role).toBe('cojín');
  });
});

describe('FUNCIONES_CANANICAS', () => {
  it('contiene todas las funciones requeridas', () => {
    const requeridas = [
      'corona', 'regalo sorpresa', 'anillos', 'arras', 'biblia',
      'velas', 'cojín', 'lazo', 'ramo', 'brindis', 'pastel',
      'recuerdos', 'velación',
    ];
    for (const f of requeridas) {
      expect(FUNCIONES_CANANICAS).toHaveProperty(f);
    }
  });
});
