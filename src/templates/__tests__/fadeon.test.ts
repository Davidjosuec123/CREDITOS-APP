import { describe, it, expect } from 'vitest';
import { DEFAULT_FADE_ON_CONFIG, easeCubicBezier, fadeOnValues } from '../fadeon';

const FPS = 30;
const ENTRY_FRAMES = DEFAULT_FADE_ON_CONFIG.entrySeconds * FPS;

describe('fadeOnValues (Fade On de entrada, sin fade out)', () => {
  it('frame 0: invisible, 10 px de blur y tracking expandido', () => {
    const v = fadeOnValues(0, FPS);
    expect(v.opacity).toBe(0);
    expect(v.blur).toBeCloseTo(10, 6);
    expect(v.letterSpacingEm).toBeCloseTo(DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm, 6);
  });

  it('durante la entrada: opacidad sube, blur y tracking bajan', () => {
    const v = fadeOnValues(15, FPS);
    expect(v.opacity).toBeGreaterThan(0);
    expect(v.opacity).toBeLessThan(1);
    expect(v.blur).toBeGreaterThan(0);
    expect(v.blur).toBeLessThan(10);
    expect(v.letterSpacingEm).toBeGreaterThan(0);
    expect(v.letterSpacingEm).toBeLessThan(DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm);
  });

  it('fin de la entrada (1 s): opaco, nítido y tracking normal', () => {
    const v = fadeOnValues(ENTRY_FRAMES, FPS);
    expect(v.opacity).toBeCloseTo(1, 6);
    expect(v.blur).toBeCloseTo(0, 6);
    expect(v.letterSpacingEm).toBeCloseTo(0, 6);
  });

  it('después de la entrada permanece visible (no hay fade out)', () => {
    for (const frame of [31, 60, 120, 149, 239]) {
      const v = fadeOnValues(frame, FPS);
      expect(v.opacity).toBe(1);
      expect(v.blur).toBe(0);
      expect(v.letterSpacingEm).toBe(0);
    }
  });

  it('el último frame de un crédito de 5 s sigue completamente visible', () => {
    const v = fadeOnValues(149, FPS);
    expect(v.opacity).toBe(1);
    expect(v.blur).toBe(0);
  });

  it('es monótona y sin saltos bruscos durante la entrada', () => {
    let prev = fadeOnValues(0, FPS);
    for (let frame = 1; frame <= ENTRY_FRAMES; frame++) {
      const v = fadeOnValues(frame, FPS);
      expect(v.opacity).toBeGreaterThanOrEqual(prev.opacity);
      expect(v.blur).toBeLessThanOrEqual(prev.blur);
      expect(v.letterSpacingEm).toBeLessThanOrEqual(prev.letterSpacingEm);
      // Ningún salto visual: el mayor delta de opacidad entre frames es pequeño.
      expect(v.opacity - prev.opacity).toBeLessThan(0.15);
      prev = v;
    }
  });

  it('la entrada no depende de la duración total (4, 5 y 8 s)', () => {
    for (const duration of [4, 5, 8]) {
      const totalFrames = duration * FPS;
      expect(fadeOnValues(0, FPS).opacity).toBe(0);
      expect(fadeOnValues(ENTRY_FRAMES, FPS).opacity).toBeCloseTo(1, 6);
      expect(fadeOnValues(totalFrames - 1, FPS).opacity).toBe(1);
    }
  });

  it('funciona con otros FPS (24, 25, 60)', () => {
    for (const fps of [24, 25, 60]) {
      const entry = Math.round(DEFAULT_FADE_ON_CONFIG.entrySeconds * fps);
      expect(fadeOnValues(0, fps).opacity).toBe(0);
      expect(fadeOnValues(entry, fps).opacity).toBeCloseTo(1, 6);
      expect(fadeOnValues(entry * 4, fps).opacity).toBe(1);
    }
  });

  it('nunca devuelve NaN ni valores fuera de rango', () => {
    for (const frame of [-10, 0, 1, 29, 30, 149, 239, 999]) {
      const v = fadeOnValues(frame, FPS);
      expect(Number.isNaN(v.opacity)).toBe(false);
      expect(Number.isNaN(v.blur)).toBe(false);
      expect(Number.isNaN(v.letterSpacingEm)).toBe(false);
      expect(v.opacity).toBeGreaterThanOrEqual(0);
      expect(v.opacity).toBeLessThanOrEqual(1);
      expect(v.blur).toBeGreaterThanOrEqual(0);
      expect(v.blur).toBeLessThanOrEqual(DEFAULT_FADE_ON_CONFIG.blurMaxPx);
    }
  });

  it('la curva Bezier es continua, monótona y ancla en 0 y 1', () => {
    const curve = DEFAULT_FADE_ON_CONFIG.curve;
    expect(easeCubicBezier(0, curve)).toBe(0);
    expect(easeCubicBezier(1, curve)).toBe(1);
    let prev = 0;
    for (let x = 0; x <= 1; x += 0.01) {
      const y = easeCubicBezier(x, curve);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = y;
    }
  });

  it('permite configurar la duración de entrada', () => {
    const slower = fadeOnValues(30, FPS, { entrySeconds: 2 });
    expect(slower.opacity).toBeGreaterThan(0);
    expect(slower.opacity).toBeLessThan(1);
    expect(fadeOnValues(60, FPS, { entrySeconds: 2 }).opacity).toBeCloseTo(1, 6);
  });
});
