import { describe, it, expect } from 'vitest';
import { DEFAULT_FADE_ON_CONFIG, easeCubicBezier, fadeOnValues } from '../fadeon';

const FPS = 30;
const ENTRY_FRAMES = DEFAULT_FADE_ON_CONFIG.entrySeconds * FPS;

describe('fadeOnValues (Fade On de entrada, sin fade out)', () => {
  it('frame 0: invisible, 10 px de blur y tracking expandido', () => {
    const v = fadeOnValues(0, FPS, 150);
    expect(v.opacity).toBe(0);
    expect(v.blur).toBeCloseTo(10, 6);
    expect(v.letterSpacingEm).toBeCloseTo(DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm, 6);
  });

  it('durante la entrada: opacidad sube, blur y tracking bajan', () => {
    const v = fadeOnValues(15, FPS, 150);
    expect(v.opacity).toBeGreaterThan(0);
    expect(v.opacity).toBeLessThan(1);
    expect(v.blur).toBeGreaterThan(0);
    expect(v.blur).toBeLessThan(10);
    expect(v.letterSpacingEm).toBeGreaterThan(0);
    expect(v.letterSpacingEm).toBeLessThan(DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm);
  });

  it('fin de la entrada (1 s): opaco, nítido y tracking normal', () => {
    const v = fadeOnValues(ENTRY_FRAMES, FPS, 150);
    expect(v.opacity).toBeCloseTo(1, 6);
    expect(v.blur).toBeCloseTo(0, 6);
    expect(v.letterSpacingEm).toBeCloseTo(0, 6);
  });

  it('después de la entrada permanece visible (no hay fade out)', () => {
    for (const frame of [31, 60, 120, 149, 239]) {
      const v = fadeOnValues(frame, FPS, 150);
      expect(v.opacity).toBe(1);
      expect(v.blur).toBe(0);
      expect(v.letterSpacingEm).toBe(0);
    }
  });

  it('el último frame de un crédito de 5 s sigue completamente visible', () => {
    const v = fadeOnValues(149, FPS, 150);
    expect(v.opacity).toBe(1);
    expect(v.blur).toBe(0);
  });

  it('es monótona y sin saltos bruscos durante la entrada', () => {
    let prev = fadeOnValues(0, FPS, 150);
    for (let frame = 1; frame <= ENTRY_FRAMES; frame++) {
      const v = fadeOnValues(frame, FPS, 150);
      expect(v.opacity).toBeGreaterThanOrEqual(prev.opacity);
      expect(v.blur).toBeLessThanOrEqual(prev.blur);
      expect(v.letterSpacingEm).toBeLessThanOrEqual(prev.letterSpacingEm);
      expect(v.opacity - prev.opacity).toBeLessThan(0.15);
      prev = v;
    }
  });

  it('la entrada no depende de la duración total (4, 5 y 8 s)', () => {
    for (const duration of [4, 5, 8]) {
      const totalFrames = duration * FPS;
      expect(fadeOnValues(0, FPS, totalFrames).opacity).toBe(0);
      expect(fadeOnValues(ENTRY_FRAMES, FPS, totalFrames).opacity).toBeCloseTo(1, 6);
      expect(fadeOnValues(totalFrames - 1, FPS, totalFrames).opacity).toBe(1);
    }
  });

  it('funciona con otros FPS (24, 25, 60)', () => {
    for (const fps of [24, 25, 60]) {
      const entry = Math.round(DEFAULT_FADE_ON_CONFIG.entrySeconds * fps);
      const total = 5 * fps;
      expect(fadeOnValues(0, fps, total).opacity).toBe(0);
      expect(fadeOnValues(entry, fps, total).opacity).toBeCloseTo(1, 6);
      expect(fadeOnValues(entry * 4, fps, total).opacity).toBe(1);
    }
  });

  it('nunca devuelve NaN ni valores fuera de rango', () => {
    for (const frame of [-10, 0, 1, 29, 30, 149, 239, 999]) {
      const v = fadeOnValues(frame, FPS, 150);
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
    const slower = fadeOnValues(30, FPS, 150, { entrySeconds: 2 });
    expect(slower.opacity).toBeGreaterThan(0);
    expect(slower.opacity).toBeLessThan(1);
    expect(fadeOnValues(60, FPS, 150, { entrySeconds: 2 }).opacity).toBeCloseTo(1, 6);
  });
});

describe('zoom dinámico después del Fade On', () => {
  it('durante el Fade On la escala permanece exactamente en 1', () => {
    for (let frame = 0; frame <= ENTRY_FRAMES; frame++) {
      expect(fadeOnValues(frame, FPS, 150).scale).toBe(1);
    }
  });

  it('el zoom arranca justo después del Fade On', () => {
    expect(fadeOnValues(ENTRY_FRAMES, FPS, 150).scale).toBe(1);
    expect(fadeOnValues(ENTRY_FRAMES + 1, FPS, 150).scale).toBeGreaterThan(1);
  });

  it('crece de forma lineal hasta 1.06 en el último frame (5 s)', () => {
    const v2s = fadeOnValues(60, FPS, 150).scale;
    const v3s = fadeOnValues(90, FPS, 150).scale;
    const v4s = fadeOnValues(120, FPS, 150).scale;
    const vEnd = fadeOnValues(149, FPS, 150).scale;
    expect(v2s).toBeCloseTo(1.0151, 3);
    expect(v3s).toBeCloseTo(1.0303, 3);
    expect(v4s).toBeCloseTo(1.0454, 3);
    expect(vEnd).toBeCloseTo(1.06, 6);
  });

  it('es monótono y sin saltos entre frames', () => {
    let prev = fadeOnValues(0, FPS, 150).scale;
    for (let frame = 1; frame < 150; frame++) {
      const scale = fadeOnValues(frame, FPS, 150).scale;
      expect(scale).toBeGreaterThanOrEqual(prev);
      expect(scale - prev).toBeLessThan(0.001);
      prev = scale;
    }
  });

  it('respeta duraciones de 4, 5 y 8 s', () => {
    for (const duration of [4, 5, 8]) {
      const total = duration * FPS;
      expect(fadeOnValues(total - 1, FPS, total).scale).toBeCloseTo(1.06, 6);
      expect(fadeOnValues(ENTRY_FRAMES, FPS, total).scale).toBe(1);
      // A mitad de la fase de zoom la escala ya es mayor que 1 y menor que 1.06.
      const mid = ENTRY_FRAMES + Math.floor((total - 1 - ENTRY_FRAMES) / 2);
      const scaleMid = fadeOnValues(mid, FPS, total).scale;
      expect(scaleMid).toBeGreaterThan(1);
      expect(scaleMid).toBeLessThan(1.06);
    }
  });

  it('funciona con otros FPS y mantiene la escala final', () => {
    for (const fps of [24, 25, 60]) {
      const total = 5 * fps;
      const entry = Math.round(DEFAULT_FADE_ON_CONFIG.entrySeconds * fps);
      expect(fadeOnValues(entry, fps, total).scale).toBe(1);
      expect(fadeOnValues(total - 1, fps, total).scale).toBeCloseTo(1.06, 6);
    }
  });

  it('nunca devuelve NaN ni escala fuera de [1, 1.06]', () => {
    for (const frame of [-10, 0, 30, 31, 149, 150, 239, 999]) {
      for (const duration of [4, 5, 8]) {
        const s = fadeOnValues(frame, FPS, duration * FPS).scale;
        expect(Number.isNaN(s)).toBe(false);
        expect(s).toBeGreaterThanOrEqual(1);
        expect(s).toBeLessThanOrEqual(1.06);
      }
    }
  });
});
