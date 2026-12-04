import { interpolate } from 'remotion';

export const FADE_IN_FRAMES = 10;
export const FADE_OUT_FRAMES = 10;

const BLUR_MAX = 12;
const SCALE_MIN = 0.85;

/**
 * Efecto "Fade On" al estilo DaVinci Resolve.
 * Entrada: opacidad 0, blur alto, escala pequeña -> opacidad 1, blur 0, escala 1.
 * Medio: estatico, nitido, tamaño final.
 * Salida: espejo (opacidad 1 -> 0, blur 0 -> alto, escala 1 -> pequena).
 */
export function fadeOnValues(
  frame: number,
  totalFrames: number,
  inFrames = FADE_IN_FRAMES,
  outFrames = FADE_OUT_FRAMES
): { opacity: number; blur: number; scale: number } {
  const outStart = Math.max(0, totalFrames - outFrames);

  const opacity = interpolate(
    frame,
    [0, inFrames, outStart, totalFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const blur = interpolate(
    frame,
    [0, inFrames, outStart, totalFrames],
    [BLUR_MAX, 0, 0, BLUR_MAX],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const scale = interpolate(
    frame,
    [0, inFrames, outStart, totalFrames],
    [SCALE_MIN, 1, 1, SCALE_MIN],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return { opacity, blur, scale };
}
