import { describe, it, expect } from 'vitest';
import { evalSpline, fadeOnValues, normalizedTime, OPACITY_KEYS, BLUR_KEYS } from '../fadeon';

describe('fadeOnValues (réplica del macro Fade On)', () => {
  it('primer frame: invisible, borroso, tracking 1.2', () => {
    const v = fadeOnValues(0, 150);
    expect(v.opacity).toBeCloseTo(0, 5);
    expect(v.blur).toBeCloseTo(10, 5);
    expect(v.spacing).toBeCloseTo(1.2, 5);
  });
  it('último frame: invisible, borroso, tracking 1.4', () => {
    const v = fadeOnValues(149, 150);
    expect(v.opacity).toBeCloseTo(0, 5);
    expect(v.blur).toBeCloseTo(10, 5);
    expect(v.spacing).toBeCloseTo(1.4, 5);
  });
  it('mitad: opaco, nítido', () => {
    const v = fadeOnValues(Math.round(149 * 0.5), 150);
    expect(v.opacity).toBeCloseTo(1, 3);
    expect(v.blur).toBeLessThan(0.05);
  });
  it('opacidad sube hasta t≈0.31 y es 1 hasta t≈0.73', () => {
    let prev = -1;
    for (let t = 0; t <= 0.3098; t += 0.01) { const o = evalSpline(OPACITY_KEYS, t); expect(o).toBeGreaterThanOrEqual(prev - 1e-9); prev = o; }
    for (let t = 0.3098; t <= 0.7314; t += 0.01) expect(evalSpline(OPACITY_KEYS, t)).toBeGreaterThan(0.999);
  });
  it('opacidad baja de forma monótona de t≈0.73 a 1', () => {
    let prev = 2;
    for (let t = 0.7315; t <= 1; t += 0.01) { const o = evalSpline(OPACITY_KEYS, t); expect(o).toBeLessThanOrEqual(prev + 1e-9); prev = o; }
  });
  it('blur es 0 en la ventana nítida (t 0.44–0.61)', () => {
    for (let t = 0.4382; t <= 0.6138; t += 0.01) expect((1 - evalSpline(BLUR_KEYS, t)) * 10).toBeLessThan(1e-6);
  });
  it('tracking crece linealmente', () => {
    expect(fadeOnValues(75, 151).spacing).toBeCloseTo(1.3, 5);
  });
  it('normalizedTime maneja totalFrames=1', () => {
    expect(normalizedTime(0, 1)).toBe(0);
  });
});
