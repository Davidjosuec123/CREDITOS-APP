// Réplica numérica del macro "Fade On" de DaVinci Resolve (Fusion).
// Fuente: curvas LUTBezier del macro (AnimCurves1/2/3). Tiempo normalizado t = 0..1 (fuente "Duration").
// Sin dependencias: funciones puras, fáciles de probar con Vitest.

type Pt = [number, number];
interface Key { x: number; y: number; lh?: Pt; rh?: Pt }

// Opacidad (AnimCurves2): sube 0→1 hasta t≈0.31, se mantiene hasta t≈0.73 y baja 1→0 hasta t=1.
export const OPACITY_KEYS: Key[] = [
  { x: 0, y: 0, rh: [0.103274587960167, 0] },
  { x: 0.3098237638805, y: 1, lh: [0.206549175920334, 1], rh: [0.450376230391993, 1] },
  { x: 0.731481163414978, y: 1, lh: [0.590928696903485, 1], rh: [0.820987442276652, 1] },
  { x: 1, y: 0, lh: [0.910493721138326, 0] },
];

// Enfoque (AnimCurves3 / Blur1): misma forma, pero invertida y multiplicada por BLUR_MAX_PX.
export const BLUR_KEYS: Key[] = [
  { x: 0, y: 0, rh: [0.146055336623268, 0] },
  { x: 0.438166009869805, y: 1, lh: [0.292110673246537, 1], rh: [0.496722041443686, 1] },
  { x: 0.613834104591448, y: 1, lh: [0.555278073017567, 1], rh: [0.742556069727632, 1] },
  { x: 1, y: 0, lh: [0.871278034863816, 0] },
];

export const BLUR_MAX_PX = 10;      // Scale = 10 en AnimCurves3. Calibrar contra Resolve si se ve distinto.
export const SPACING_START = 1.2;   // AnimCurves1: Offset 1.2
export const SPACING_END = 1.4;     // Offset 1.2 + Scale 0.2 (lineal en t)
export const ADVANCE_EM = 0.55;     // Ancho medio de un glifo en em; convierte "CharacterSpacing" de Fusion a letter-spacing CSS.

function bez(p0: number, p1: number, p2: number, p3: number, s: number): number {
  const u = 1 - s;
  return u * u * u * p0 + 3 * u * u * s * p1 + 3 * u * s * s * p2 + s * s * s * p3;
}

/** Evalúa una spline Bezier estilo Fusion (puntos con manejadores absolutos) en t (0..1). */
export function evalSpline(keys: Key[], t: number): number {
  const x = Math.min(1, Math.max(0, t));
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (x <= first.x) return first.y;
  if (x >= last.x) return last.y;
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1].x) i++;
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const p1: Pt = k0.rh ?? [k0.x + (k1.x - k0.x) / 3, k0.y];
  const p2: Pt = k1.lh ?? [k1.x - (k1.x - k0.x) / 3, k1.y];
  let lo = 0;
  let hi = 1;
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    if (bez(k0.x, p1[0], p2[0], k1.x, mid) < x) lo = mid; else hi = mid;
  }
  return bez(k0.y, p1[1], p2[1], k1.y, (lo + hi) / 2);
}

/** Tiempo normalizado: frame 0 → 0, último frame (totalFrames - 1) → 1. */
export function normalizedTime(frame: number, totalFrames: number): number {
  if (totalFrames <= 1) return 0;
  return Math.min(1, Math.max(0, frame / (totalFrames - 1)));
}

export interface FadeOnValues {
  opacity: number;        // 0..1
  blur: number;           // px (CSS blur)
  spacing: number;        // CharacterSpacing de Fusion (1.0 = normal)
  letterSpacingEm: number; // para CSS: letter-spacing en em
}

export function fadeOnValues(frame: number, totalFrames: number): FadeOnValues {
  const t = normalizedTime(frame, totalFrames);
  const opacity = evalSpline(OPACITY_KEYS, t);
  const blur = (1 - evalSpline(BLUR_KEYS, t)) * BLUR_MAX_PX;
  const spacing = SPACING_START + (SPACING_END - SPACING_START) * t;
  return { opacity, blur, spacing, letterSpacingEm: (spacing - 1) * ADVANCE_EM };
}
