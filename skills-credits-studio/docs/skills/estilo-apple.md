---
name: estilo-apple
description: Reglas de diseño del frontend de Credits Studio al estilo Apple (minimalista, bordes finos, radios suaves). Leer antes de tocar cualquier archivo de interfaz o CSS.
---

# Estilo Apple — Credits Studio

Objetivo: una interfaz que parezca una app nativa de macOS. **Calma, espacio, poco ruido.**
El CSS ya está escrito y probado en `docs/skills/estilo-apple.css`. Tu trabajo es **usar sus clases**, no inventar estilos.

## Cómo aplicarlo
1. Copia el CSS: `cp docs/skills/estilo-apple.css src/index.css` (lo hace la tarea T27A; no lo repitas).
2. Para ver cómo debe verse: abre `docs/skills/estilo-apple-mock.html` en el navegador (modo claro y oscuro).
3. En los componentes usa **clases**, no colores en línea.

## Reglas de oro (no negociables)
1. **Colores solo con variables**: `var(--ink)`, `var(--surface)`, `var(--accent)`… Nunca `#0a0a0a`, `#fff`, `#4ade80` ni `rgb(...)` en un `.tsx` ni en `style={{}}`.
2. **Bordes finos y suaves**: siempre `1px solid var(--line)`. Nada de 2 px, nada de bordes blancos o de color fuerte. Si un elemento ya tiene fondo (`--fill`), **no le pongas borde**.
3. **Radios**: `--r-sm` 8 px (botones), `--r-md` 10 px (campos), `--r-lg` 14 px (tarjetas), `--r-xl` 18 px (hojas modales), `980px` (píldoras y etiquetas). No uses 0 ni valores sueltos.
4. **Sombras casi invisibles**: solo `--shadow-sm` en tarjetas. `--shadow-lg` únicamente en la hoja modal.
5. **Un solo color de acento** (`--accent`, azul). Los botones primarios son azules y llenos; los demás son grises translúcidos sin borde. Máximo **un botón primario por zona**.
6. **Tipografía del sistema** (`var(--font)`, ya es SF Pro en Mac). Cuerpo 14 px, etiquetas 12 px, títulos con peso 600 y `letter-spacing` negativo. **Sin MAYÚSCULAS** en títulos ni etiquetas, **sin emojis** (quita el ✨), sin negritas pesadas (700+).
7. **Espacio generoso**: múltiplos de 4/8 px (`4, 8, 12, 16, 20, 24`). Prefiere más aire a más líneas divisorias.
8. **Sin degradados, sin neón, sin colores saturados** de fondo. Los avisos usan fondos suaves (`--danger-soft`, `--warning-soft`, `--success-soft`).
9. **Movimiento sutil**: `transition: … 0.2s var(--ease)`. Nada de rebotes ni animaciones largas. (Esto es la interfaz; las animaciones del *video* siguen `animacion-fadeon.md` y no usan CSS transitions.)
10. Todo debe verse bien en **claro y oscuro**: si solo usas variables, ya funciona.

## Clases disponibles (úsalas tal cual)
| Para… | Clase / elemento |
|---|---|
| Contenedor de página | `.app` |
| Barra superior translúcida (fija arriba) | `.header` |
| Pestañas tipo píldora | `.nav` con `a` y `a.active` |
| Tarjeta | `.card` (título `h2` dentro) |
| Fila flexible con huecos | `.row` |
| Campo con etiqueta | `.field` > `label` + `input/select/textarea` |
| Texto secundario | `.small` |
| Elegir entre 2–3 opciones (XV / Boda) | `.segmented` > `button` (`.active` en el elegido) |
| Etiqueta redonda | `.badge` |
| Botones | `button` (gris), `button.primary` (azul), `button.danger` (rojo, texto), `button.icon` (28 px cuadrado, para ↑ ↓ ⧉ ×), `button.link` (texto azul) |
| Lista de créditos | `.credit-list` > `.credit-row` > `.credit-row-main` (rejilla: `.credit-index`, clave, valor, `.credit-actions`) |
| Opciones colapsables por fila | `<details>` + `<summary>` dentro de `.credit-row`; contenido en `.credit-options` |
| Panel de IA | `.ai-box`; punto de estado `.status-dot` + `.ok` / `.bad` |
| Avisos | `.result` (verde), `.result.warn` (ámbar), `.result.fail` (rojo) |
| Tabla | `.table` |
| Progreso | `.progress-card`, `.progress-text`, `.progress-bar` > `.progress-fill` |
| Pantalla de revisión (modal) | `.sheet-backdrop` > `.sheet` |
| Mensaje flotante | `.toast` |
| Estado vacío | `.empty` |

Si necesitas una clase que no existe, **añádela al final de `src/index.css`** usando solo variables, y respeta las reglas de oro.

## Cómo migrar un componente (receta)
1. Busca colores fijos: `grep -nE "#[0-9a-fA-F]{3,8}\b" src/components/<Archivo>.tsx`.
2. Para cada `style={{ background: '#…', border: '1px solid #…', color: '#…' }}`: bórralo y usa la clase de la tabla.
3. Se **permiten** estilos en línea solo de *distribución* (`display`, `gap`, `flex`, `gridTemplateColumns`, `marginTop`…), nunca de color, borde, radio o sombra.
4. Verifica: el `grep` del paso 1 no devuelve nada (salvo un color dentro de un `.tsx` de plantilla de video, que no es interfaz).
5. `npm run lint` y `npm test` pasan.

## Conversión de ReviewScreen (la más pendiente)
- Contenedor `position: fixed` → `<div className="sheet-backdrop">` y el panel interno → `<div className="sheet">`.
- Caja amarilla de avisos → `<div className="result warn">`; caja naranja de texto sin procesar → `<div className="result warn">` con los `textarea` dentro.
- Los `input` de cada fila usan el estilo global (borra su `style` de color/borde).
- Botones `×` → `button className="icon danger"`.

## Pantalla principal: composición esperada (de arriba a abajo)
1. `.header`: ← Proyectos (`button.link`), nombre del evento, `.segmented` XV/Boda, "Guardar proyecto" (`primary`), estado del servidor con `.status-dot`.
2. Tarjeta con el **panel de IA** (`.ai-box`) y el **cuadro grande de texto** + "Analizar con IA" (`primary`) y "Limpiar".
3. Tarjeta **Créditos** con `.credit-list`; cada crédito es una `.credit-row` compacta (clave → valor + 4 `button.icon`) y "Opciones" cerrado por defecto.
4. `.progress-card` solo cuando se exporta.

## Qué NO hacer
- No instales librerías de UI (Tailwind, MUI, shadcn…). Es CSS puro.
- No cambies la lógica de negocio mientras haces diseño.
- No uses `!important` (salvo el bloque `prefers-reduced-motion` que ya existe).
- No cambies el texto de la interfaz fuera del español.

## Cómo comprobar tu trabajo
- `grep -rnE "#[0-9a-fA-F]{3,8}\b" src/components/` → vacío.
- `grep -rn "border: '2px\|borderRadius: 0" src/components/` → vacío.
- `npm run lint` y `npm test` pasan.
- **Verificación manual (usuario):** abrir la app en claro y oscuro (Ajustes del sistema → Apariencia) y comparar con `estilo-apple-mock.html`.
