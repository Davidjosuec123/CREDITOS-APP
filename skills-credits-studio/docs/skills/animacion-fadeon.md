---
name: animacion-fadeon
description: Especificación exacta de la animación "Fade On" de DaVinci Resolve (opacidad, desenfoque y espaciado de letras) para las plantillas de video de Remotion. Leer antes de tocar plantillas, animaciones o render.
---

# Animación "Fade On" (DaVinci Resolve → Remotion)

El usuario quiere que los créditos se animen **igual** que el título "Fade On" de DaVinci Resolve. Los números de abajo salen del archivo de Fusion que él adjuntó (macro `FadeOn`: nodos `Text1`, `Calculation1`, `AnimCurves1/2/3`, `Blur1`). El código de referencia ya está escrito y **probado** (8 tests): úsalo, no lo reescribas.

## Idea en una frase
Durante la duración del crédito (t de 0 a 1): el texto **aparece** (opacidad 0→1 con desenfoque 10→0), se **mantiene** nítido, y **se va** (opacidad 1→0 con desenfoque 0→10), mientras el **espaciado entre letras crece lentamente** de 1.2 a 1.4.

## Especificación
| Parámetro | En Fusion | Valor | En el código |
|---|---|---|---|
| Tiempo | fuente `Duration` (0–1 sobre el clip) | `t = frame / (totalFrames − 1)` | `normalizedTime()` |
| Opacidad | `AnimCurves2` (Bezier) | 0→1 de t=0 a 0.31 (suave), 1 hasta t=0.73, 1→0 de 0.73 a 1 (suave) | `OPACITY_KEYS` |
| Desenfoque | `Blur1` Fast Gaussian, X = Y, `AnimCurves3` **invertida × 10** | 10→0 de t=0 a 0.44, 0 de 0.44 a 0.61, 0→10 de 0.61 a 1 | `BLUR_KEYS`, `BLUR_MAX_PX = 10` |
| Espaciado de letras | `Calculation1` = `AnimCurves1` × Tracking (1) ; `AnimCurves1 = 1.2 + 0.2·t` | 1.2 → 1.4, **lineal** | `letterSpacingEm` |
| Escala | **no existe** | — | **No escalar** |
| Posición | centro, alineación centro-centro | — | flex centrado (ya está) |

**Importante — diferencias con la implementación actual (`src/templates/animations.ts`):**
- Hoy usa rampas lineales de **10 frames fijos**. El macro usa **curvas suaves proporcionales a la duración** (el fundido de entrada dura el 31 % del clip).
- Hoy anima **escala** (0.85→1). El macro **no** anima escala. Quítala.
- Hoy el desenfoque máximo es 12 y el espaciado es fijo (`3px`/`1px`). El macro usa 10 y espaciado animado.

## Línea de tiempo resultante (aprox.)
| Momento | 4 s | 5 s | 8 s |
|---|---|---|---|
| Opacidad llega a 100 % (31 %) | 1.2 s | 1.5 s | 2.5 s |
| Texto totalmente nítido desde (44 %) | 1.8 s | 2.2 s | 3.5 s |
| Empieza a desenfocarse otra vez (61 %) | 2.4 s | 3.1 s | 4.9 s |
| Empieza a desvanecerse (73 %) | 2.9 s | 3.7 s | 5.8 s |
| Último frame (opacidad 0) | 4.0 s | 5.0 s | 8.0 s |

Detalle fiel al macro: el texto ya es 100 % opaco antes de estar 100 % nítido (el enfoque termina un poco después), y empieza a desenfocarse antes de desvanecerse. **No lo "corrijas".**

Valores de control para un crédito de **5 s (150 frames)** — úsalos para verificar:
| frame | t | opacidad | desenfoque | espaciado Fusion | letter-spacing |
|---|---|---|---|---|---|
| 0 | 0.00 | 0.000 | 10.00 px | 1.200 | 0.110 em |
| 22 | 0.15 | 0.465 | 7.36 px | 1.230 | 0.126 em |
| 46 | 0.31 | 1.000 | 2.10 px | 1.262 | 0.144 em |
| 75 | 0.50 | 1.000 | 0.00 px | 1.301 | 0.165 em |
| 109 | 0.73 | 1.000 | 2.22 px | 1.346 | 0.190 em |
| 127 | 0.85 | 0.575 | 6.73 px | 1.370 | 0.204 em |
| 149 | 1.00 | 0.000 | 10.00 px | 1.400 | 0.220 em |

## Archivos de referencia (ya probados)
- `docs/skills/referencia/fadeon.ts.txt` → se copia a `src/templates/fadeon.ts`. Funciones puras, sin dependencias. Exporta `fadeOnValues(frame, totalFrames)` que devuelve `{ opacity, blur, spacing, letterSpacingEm }`.
- `docs/skills/referencia/fadeon.test.ts.txt` → se copia a `src/templates/__tests__/fadeon.test.ts` (8 tests).

## Cómo usarlo en una plantilla (Remotion)
```tsx
import { useCurrentFrame } from 'remotion';
import { fadeOnValues } from '../fadeon';
import { FPS } from '../../data/schema';

const frame = useCurrentFrame();
const totalFrames = Math.max(1, Math.round(duration * FPS));
const f = fadeOnValues(frame, totalFrames);

const animStyle = {
  opacity: f.opacity,
  filter: `blur(${f.blur}px)`,
  letterSpacing: `${f.letterSpacingEm}em`,
  paddingLeft: `${f.letterSpacingEm}em`, // compensa el espacio que CSS añade tras la última letra: mantiene el texto centrado
};
```
- Aplica **los mismos valores** al nombre y a la categoría (sin retraso entre ellos).
- Quita `transform: scale(...)`, `transformOrigin` y los `letterSpacing` fijos (`'3px'`, `'1px'`).
- Mantén las fuentes del proyecto (Trajan Pro / Cinzel y Lato, ver `REGLAS.md` §7) y sus tamaños; esta skill solo define el **movimiento**.
- `filter: blur()` conserva el canal alfa: el fondo sigue transparente.

## Reglas
1. **Todo se calcula por frame** con `useCurrentFrame()`. **Prohibido** `transition`, `animation`, `@keyframes` o `setTimeout` dentro de plantillas: Remotion renderiza frame a frame y no se sincronizan.
2. No cambies los números de `OPACITY_KEYS` / `BLUR_KEYS` (vienen del archivo de DaVinci). Si el usuario quiere un cambio, cambia solo las constantes `BLUR_MAX_PX`, `SPACING_START`, `SPACING_END`, `ADVANCE_EM`.
3. La animación depende de `duration`: no uses frames fijos.
4. El render debe incluir hasta el último frame (`totalFrames − 1`) para que el crédito termine en opacidad 0 (ver tarea T15).
5. No cambies los ids de plantilla (`xv-rose-gold`, `wedding-classic`).

## Dudas conocidas (decisiones tomadas; ajustables)
1. **Primer tramo ¿suave o recto?** En el archivo, el primer punto de las curvas de opacidad y desenfoque lleva `Linear = true`, pero sus manejadores describen un arranque suave. No pude comprobar en Resolve cuál prevalece; se implementaron los **manejadores tal como están escritos** (arranque suave). Si al comparar con Resolve la entrada se ve más recta, usa esta variante en el primer par de puntos de cada curva:
   ```ts
   // opacidad (x1 = 0.3098237638805):  tramo recto de (0,0) a (x1,1)
   { x: 0, y: 0, rh: [0.3098237638805 / 3, 1 / 3] },
   { x: 0.3098237638805, y: 1, lh: [(0.3098237638805 * 2) / 3, 2 / 3], rh: [0.450376230391993, 1] },
   // desenfoque (x1 = 0.438166009869805): igual, con su propio x1
   ```
2. **Operador de `Calculation1` = 2** se interpretó como *multiplicar* (el control "Tracking" va de 0.5 a 1.5 con valor 1, típico de un multiplicador).
3. **Unidad del desenfoque**: se asume que el 10 de Fusion equivale a ~10 px de `blur()` en 1920×1080. Si en Resolve se ve más o menos borroso, ajusta `BLUR_MAX_PX`.
4. **Espaciado**: en Fusion `CharacterSpacing` multiplica el avance de cada letra (1.0 = normal); CSS usa `em`. Se convierte con `(spacing − 1) × ADVANCE_EM` (0.55 em ≈ ancho medio de letra). Si las letras se ven más juntas o separadas que en Resolve, ajusta `ADVANCE_EM` (0.5–0.7).
5. El macro usa **Open Sans Bold** tamaño 0.0709 (≈ 77 px en 1080p) solo como texto de ejemplo; aquí se conservan las fuentes y tamaños del proyecto.

## Cómo comprobar tu trabajo
- `npm test` → pasan los 8 tests nuevos (más los 70 existentes).
- `grep -rn "transition\|@keyframes\|scale(" src/templates/` → no debe aparecer nada en plantillas (la palabra `scale` puede aparecer solo en comentarios).
- **Verificación manual (usuario):** exportar un crédito de 5 s y revisar fotogramas:
  `ffmpeg -ss 0.73 -i output/<evento>/<archivo>.mov -frames:v 1 f_073.png` (repite con 1.53, 2.5, 3.63, 4.23). Compararlos con los valores de control de arriba y con el mismo título en Resolve. Revisar además con el comando `ffprobe` del README (`prores`, `4444`, `yuva…`, 1920×1080, 30 fps, duración ≈ 5.0).
