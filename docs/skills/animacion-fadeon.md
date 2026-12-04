---
name: animacion-fadeon
description: Especificación de la animación "Fade On" (entrada con opacidad, desenfoque y tracking) para las plantillas de video de Remotion. Leer antes de tocar plantillas, animaciones o render.
---

# Animación "Fade On" (DaVinci Resolve → Remotion)

> **Nota de vigencia:** la primera versión de esta skill copiaba el macro `FadeOn` completo
> (entrada + permanencia + **salida**) y repartía la animación por toda la duración del crédito.
> El usuario pidió expresamente un **Fade On solo de entrada**: ~1 s de animación y el texto
> visible hasta el final, sin Fade Out. Esta especificación es la vigente.

## Idea en una frase

El texto **aparece** durante ~1 segundo (opacidad 0→1, desenfoque 10→0 px y tracking expandido→normal)
y después **permanece completamente visible y nítido** hasta el final del crédito. No hay salida.
Terminado el Fade On, arranca un **zoom dinámico muy sutil** (scale 1 → 1.06) que continúa hasta el último fotograma.

## Especificación

| Parámetro | Cálculo | Valor |
|---|---|---|
| Tiempo de entrada | `entryFrames = entrySeconds × fps` | `entrySeconds = 1` (configurable) |
| Progreso | `x = clamp(frame / entryFrames, 0, 1)` | 0 → 1 |
| Curva | cubic-bezier del progreso | `0.33, 0, 0.2, 1` (ease-out) |
| Opacidad | `eased` | 0 → 1 |
| Desenfoque | `(1 − eased) × blurMaxPx` | 10 → 0 px |
| Tracking | `start + (end − start) × eased` | 0.11 → 0 em (`letter-spacing` CSS) |
| Escala | `1 + (zoomEndScale − 1) × zoomProgress` | 1 → 1.06 (lineal, tras la entrada) |
| Posición | centro, alineación centro-centro | — |
| Después de la entrada | valores finales constantes | opacidad 1, blur 0, tracking normal, zoom activo |

La animación **no depende de la duración total** del crédito: un crédito de 4, 5 u 8 s
siempre tiene ~1 s de entrada. `fadeOnValues(frame, fps, totalFrames, config)` devuelve
`{ opacity, blur, letterSpacingEm, scale, progress }`.

El zoom empieza en el frame exacto en que termina el Fade On y llega a `zoomEndScale`
en `totalFrames − 1` (último fotograma). Es lineal, sin temporizadores ni CSS aparte,
y se aplica con `transform: scale()` + `transform-origin: center center`.

## Valores de control — crédito de 5 s (150 frames, 30 fps)

| frame | t (s) | opacidad | desenfoque | letter-spacing | escala |
|---|---|---|---|---|---|
| 0 | 0.00 | 0.000 | 10.00 px | 0.110 em | 1.000 |
| 4 | 0.13 | 0.074 | 9.26 px | 0.102 em | 1.000 |
| 8 | 0.27 | 0.359 | 6.41 px | 0.071 em | 1.000 |
| 15 | 0.50 | 0.791 | 2.09 px | 0.023 em | 1.000 |
| 22 | 0.73 | 0.954 | 0.46 px | 0.005 em | 1.000 |
| 30 | 1.00 | 1.000 | 0.00 px | 0.000 em | 1.000 |
| 60 | 2.00 | 1.000 | 0.00 px | 0.000 em | 1.015 |
| 120 | 4.00 | 1.000 | 0.00 px | 0.000 em | 1.045 |
| 149 | 4.97 | 1.000 | 0.00 px | 0.000 em | 1.060 |

## Uso en las plantillas

La animación se calcula una sola vez en `src/compositions/credit-comp.tsx` y se pasa a las
plantillas como props (`opacity`, `blur`, `letterSpacingEm`):

```tsx
const frame = useCurrentFrame();
const { opacity, blur, letterSpacingEm, scale } = fadeOnValues(frame, FPS, totalFrames, animation);
```

Las plantillas aplican esos valores al nombre y a la categoría (sin retraso entre ellos):

```tsx
opacity,
filter: blur > 0 ? `blur(${blur}px)` : 'none',
letterSpacing: `${letterSpacingEm}em`,
paddingLeft: `${letterSpacingEm}em`, // compensa el espacio tras la última letra (centrado)
transform: `scale(${scale})`,
transformOrigin: 'center center',
```

- Todo se calcula **por frame** con `useCurrentFrame()`. Prohibido `transition`, `animation`,
  `@keyframes` o `setTimeout` dentro de plantillas.
- `filter: blur()` conserva el canal alfa: el fondo sigue transparente.
- No se anima escala ni posición.

## Configuración (Fase 4)

`CreditCompositionProps.animation?: Partial<FadeOnConfig>` permite ajustar sin tocar plantillas:

```ts
interface FadeOnConfig {
  entrySeconds: number;        // 1
  blurMaxPx: number;           // 10
  letterSpacingStartEm: number;// 0.11
  letterSpacingEndEm: number;  // 0
  zoomEndScale: number;        // 1.06
  curve: [number, number, number, number]; // [0.33, 0, 0.2, 1]
}
```

## Cómo comprobar tu trabajo

- `npm test` → tests de `fadeon.test.ts`: frame 0 invisible, progresión monótona,
  fin de entrada opaco/nítido, y **último frame visible** (sin Fade Out).
- `npm run lint` sin errores.
- **Verificación con MOV real** (obligatoria antes de dar por buena la animación):

```bash
# render de prueba (5 s)
npx tsx scripts/render-test.ts   # genera 4 s, 5 s y 8 s
# fotogramas (5 s)
for t in 0 0.5 1 2 3 4 4.9; do
  ffmpeg -y -ss $t -i output/_fadeon-test/maria-fernanda-5s.mov -frames:v 1 /tmp/f_$t.png
done
# alfa (8 bits): t=0 debe dar 0; texto visible desde 1 s
ffmpeg -v error -i /tmp/f_0.png -vf "format=rgba,alphaextract,format=gray,signalstats,metadata=print" -f null -
# escala: la caja del texto debe crecer ~6 % entre 1 s y el último frame
for t in 1 4.9; do
  ffmpeg -v info -i /tmp/f_$t.png -vf "format=rgba,alphaextract,format=gray,cropdetect=limit=0:round=2:reset=0:skip=0" -f null - 2>&1 | grep -o "crop=[0-9:]*"
done
```

- El render debe conservar `prores`, `4444`, `yuva…`, 1920×1080, 30 fps y duración exacta.
