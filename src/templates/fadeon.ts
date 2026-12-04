// Animación "Fade On" cinematográfica: entrada de texto con opacidad, desenfoque
// y tracking animados. Es SOLO de entrada: al terminar, el texto permanece visible.
//
// La entrada se mide en segundos (independiente de la duración total del crédito)
// y se evalúa fotograma a fotograma, por lo que es apta para Remotion.
// Funciones puras, sin dependencias: fáciles de probar con Vitest.

export interface FadeOnConfig {
  /** Duración de la entrada en segundos. Independiente de la duración del crédito. */
  entrySeconds: number;
  /** Desenfoque inicial en px. Al final de la entrada el blur es 0. */
  blurMaxPx: number;
  /** letter-spacing inicial en em (0 = separación normal). */
  letterSpacingStartEm: number;
  /** letter-spacing final en em (0 = separación normal). */
  letterSpacingEndEm: number;
  /** Curva de aceleración cubic-bezier(x1, y1, x2, y2). */
  curve: [number, number, number, number];
}

export const DEFAULT_FADE_ON_CONFIG: FadeOnConfig = {
  entrySeconds: 1,
  blurMaxPx: 10,
  letterSpacingStartEm: 0.11,
  letterSpacingEndEm: 0,
  // ease-out cinematográfico: arranque suave, aceleración breve y aterrizaje suave.
  curve: [0.33, 0, 0.2, 1],
};

// Constantes con los nombres históricos del módulo (se conservan por compatibilidad).
export const BLUR_MAX_PX = DEFAULT_FADE_ON_CONFIG.blurMaxPx;
export const LETTER_SPACING_START_EM = DEFAULT_FADE_ON_CONFIG.letterSpacingStartEm;
export const ENTRY_SECONDS = DEFAULT_FADE_ON_CONFIG.entrySeconds;

type Curve = readonly [number, number, number, number];

function bezierComponent(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

/** Resuelve x(t) = x y devuelve el t paramétrico (bisección estable). */
function solveBezierT(x: number, p1x: number, p2x: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bezierComponent(mid, p1x, p2x) < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Evalúa una curva cubic-bezier de easing en x (0..1). */
export function easeCubicBezier(x: number, curve: Curve): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const t = solveBezierT(x, curve[0], curve[2]);
  return bezierComponent(t, curve[1], curve[3]);
}

export interface FadeOnValues {
  opacity: number; // 0..1
  blur: number; // px (CSS blur)
  letterSpacingEm: number; // para CSS: letter-spacing en em
  progress: number; // 0..1 avance lineal de la entrada (sin easing)
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Calcula los valores de la animación para un fotograma.
 *
 * `frame` puede ser fraccionario. `fps` define cuántos fotogramas dura la entrada.
 * El resultado se mantiene en su estado final (opacidad 1, blur 0, tracking 0)
 * durante el resto del crédito: no hay fade out.
 */
export function fadeOnValues(
  frame: number,
  fps: number,
  config: Partial<FadeOnConfig> = {},
): FadeOnValues {
  const cfg: FadeOnConfig = { ...DEFAULT_FADE_ON_CONFIG, ...config };
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const entryFrames = Math.max(1, cfg.entrySeconds * safeFps);
  const progress = clamp01(frame / entryFrames);
  const eased = easeCubicBezier(progress, cfg.curve);

  return {
    opacity: eased,
    blur: Math.max(0, (1 - eased) * cfg.blurMaxPx),
    letterSpacingEm:
      cfg.letterSpacingStartEm + (cfg.letterSpacingEndEm - cfg.letterSpacingStartEm) * eased,
    progress,
  };
}
