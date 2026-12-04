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

## Especificación

| Parámetro | Cálculo | Valor |
|---|---|---|
| Tiempo de entrada | `entryFrames = entrySeconds × fps` | `entrySeconds = 1` (configurable) |
| Progreso | `x = clamp(frame / entryFrames, 0, 1)` | 0 → 1 |
| Curva | cubic-bezier del progreso | `0.33, 0, 0.2, 1` (ease-out) |
| Opacidad | `eased` | 0 → 1 |
| Desenfoque | `(1 − eased) × blurMaxPx` | 10 → 0 px |
| Tracking | `start + (end − start) × eased` | 0.11 → 0 em (`letter-spacing` CSS) |
| Escala | **no existe** | — |
| Posición | centro, alineación centro-centro | — |
| Después de la entrada | valores finales constantes | opacidad 1, blur 0, tracking normal |

La animación **no depende de la duración total** del crédito: un crédito de 4, 5 u 8 s
siempre tiene ~1 s de entrada. `fadeOnValues(frame, fps, config)` devuelve
`{ opacity, blur, letterSpacingEm, progress }`.

## Valores de control — crédito de 5 s (150 frames, 30 fps)

| frame | t (s) | opacidad | desenfoque | letter-spacing |
|---|---|---|---|---|
| 0 | 0.00 | 0.000 | 10.00 px | 0.110 em |
| 4 | 0.13 | 0.074 | 9.26 px | 0.102 em |
| 8 | 0.27 | 0.359 | 6.41 px | 0.071 em |
| 15 | 0.50 | 0.791 | 2.09 px | 0.023 em |
| 22 | 0.73 | 0.954 | 0.46 px | 0.005 em |
| 30 | 1.00 | 1.000 | 0.00 px | 0.000 em |
| 60 | 2.00 | 1.000 | 0.00 px | 0.000 em |
| 120 | 4.00 | 1.000 | 0.00 px | 0.000 em |
| 149 | 4.97 | 1.000 | 0.00 px | 0.000 em |

## Uso en las plantillas

La animación se calcula una sola vez en `src/compositions/credit-comp.tsx` y se pasa a las
plantillas como props (`opacity`, `blur`, `letterSpacingEm`):

```tsx
const frame = useCurrentFrame();
const { opacity, blur, letterSpacingEm } = fadeOnValues(frame, FPS, animation);
```

Las plantillas aplican esos valores al nombre y a la categoría (sin retraso entre ellos):

```tsx
opacity,
filter: blur > 0 ? `blur(${blur}px)` : 'none',
letterSpacing: `${letterSpacingEm}em`,
paddingLeft: `${letterSpacingEm}em`, // compensa el espacio tras la última letra (centrado)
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
npx tsx scripts/render-test.ts
# fotogramas
for t in 0 0.25 0.5 0.75 1 2 4 4.9; do
  ffmpeg -y -ss $t -i output/_fadeon-test/maria-fernanda.mov -frames:v 1 /tmp/f_$t.png
done
# alfa (8 bits): t=0 debe dar 0; desde 1 s debe ser idéntico hasta 4.9 s
ffmpeg -v error -i /tmp/f_0.png -vf "format=rgba,alphaextract,format=gray,signalstats,metadata=print" -f null -
```

- El render debe conservar `prores`, `4444`, `yuva…`, 1920×1080, 30 fps y duración exacta.
