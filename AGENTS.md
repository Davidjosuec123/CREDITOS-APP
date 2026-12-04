# AGENTS.md — Reglas para el asistente (léelas SIEMPRE antes de actuar)

Proyecto: **Credits Studio** (uso personal, macOS). React 18 + TypeScript + Vite + Remotion + Express local (127.0.0.1:3001) + FFmpeg.
Genera créditos animados (.mov ProRes 4444 con alfa) para videos de XV y bodas.

## Cómo trabajar (obligatorio)
1. Tu lista de trabajo está en `TAREAS.md`. Haz **UNA sola tarea por vez**: la primera sin marcar `[x]` y que no esté `BLOQUEADA`, salvo que el usuario te pida otra por su número.
2. Lee SOLO los archivos que la tarea indica (y `src/index.css` si tocas UI). No leas todo el proyecto.
3. Haz el cambio más pequeño que cumpla la tarea. No refactorices nada que la tarea no pida.
4. Al terminar, ejecuta: `npm run lint` y `npm test`. Ambos deben pasar.
   - Estado base verificado: lint limpio y **70 tests pasan**. Si un test que ya existía falla por tu cambio, arréglalo; no lo borres ni lo debilites.
5. Si todo pasa: marca la tarea `[x]` en `TAREAS.md`, haz commit: `git add -A && git commit -m "T##: resumen corto"` y luego `git push origin main`.
6. Después **detente** y responde en máximo 5 líneas: qué cambiaste, en qué archivos y el resultado de lint/test. No empieces la siguiente tarea sin que te lo pidan.
7. Si fallas 2 veces en la misma tarea: deshaz tus cambios sin commit (`git restore <archivo>` solo de los archivos que tú editaste), escribe `BLOQUEADA: <motivo>` junto a la tarea y detente. No inventes soluciones raras.

## Skills (léelas COMPLETAS cuando la tarea toque ese tema)
- **Interfaz / CSS / componentes en `src/components/`** → `docs/skills/estilo-apple.md` (estilo minimalista tipo Apple; el CSS listo está en `docs/skills/estilo-apple.css`).
- **Plantillas de video / animaciones / render** (`src/templates/`, `src/compositions/`, `src/lib/render.ts`) → `docs/skills/animacion-fadeon.md` (animación "Fade On" copiada de DaVinci Resolve; código de referencia probado en `docs/skills/referencia/`).
- Si una tarea contradice una skill, detente y pregunta.

## Prohibido
- `git reset --hard`, `git push --force`, `rm -rf`, borrar tests, borrar el tag `pre-refactor`.
- Instalar dependencias nuevas, salvo que la tarea lo diga.
- Inventar nombres de modelos de IA ni versiones: usa solo los que ya están en el código o en `src/config/ai-models.ts`.
- Tocar `events/`, `output/`, `node_modules/`, `.env*`.
- Escribir API keys en el código, en logs o en commits.
- Colores en línea (`#fff`, `#0a0a0a`, `rgb(...)`) en componentes: usa variables CSS y las clases de `estilo-apple.md`.
- `transition`, `animation`, `@keyframes` o `setTimeout` dentro de plantillas de video (Remotion calcula todo por frame).
- Animar escala en los créditos (el macro de DaVinci no la usa) o cambiar los números de las curvas de `fadeon.ts`.
- Cambiar las reglas de negocio de `REGLAS.md` (es la fuente de verdad). Si una tarea parece contradecirla, detente y pregunta.

## Comandos
- `npm run lint` → TypeScript (`tsc --noEmit`)
- `npm test` → Vitest
- `npm run dev` → UI en http://localhost:5173
- `npm run render-server` → servidor en 127.0.0.1:3001
(No puedes probar el render real ni la UI en navegador: eso lo verifica el usuario. Cuando una tarea diga "Verificación manual", pídesela al usuario al terminar.)

## Datos clave del proyecto
- Tipos: `src/data/schema.ts` (`Credit`, `Event`, constantes `MIN_DURATION=4`, `MAX_DURATION=8`, `DEFAULT_DURATION=5`, `FPS=30`).
- Plantillas: `src/templates/registry.ts` (ids: `xv-rose-gold`, `wedding-classic`). No cambies esos ids (rompe proyectos guardados).
- Parser local: `src/lib/parser.ts`. Agrupación: `src/lib/grouping.ts` (`MAX_POR_VIDEO = 4`). Categorías: `src/lib/categories.ts`.
- Proveedores de IA: `src/lib/ai-providers.ts`. Servidor: `scripts/render-server.ts`.
- Duración válida: 4–8 segundos (por defecto 5). El README que dice 1–15 está desactualizado.
- Regla de oro del parseo: **ningún nombre se descarta en silencio** (todo lo dudoso va a avisos o a "texto sin procesar").
- Textos de la UI en español.

## Estilo de código
- TypeScript estricto, sin `any` nuevos. Estado de React siempre inmutable (nunca mutar objetos del estado).
- Respeta el estilo existente (comillas simples, 2 espacios, punto y coma).
- Comentarios solo cuando el porqué no es obvio.
