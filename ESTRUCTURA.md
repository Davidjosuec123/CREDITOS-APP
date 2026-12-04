# Credits Studio - Estructura del Proyecto

## Árbol de directorios

```
PROYECTO-CREDITOS/
├── index.html                      # Punto de entrada HTML (Vite)
├── package.json                    # Dependencias y scripts npm
├── tsconfig.json                   # Configuración TypeScript
├── vite.config.ts                  # Configuración Vite
├── remotion.config.ts              # Configuración Remotion
├── start.command                   # Script de arranque Mac (doble-clic)
├── start.bat                       # Script de arranque Windows (doble-clic)
├── REGLAS_NOMBRES.md               # Notas históricas de nombres (ver REGLAS.md)
├── FUNCIONALIDAD.md                # Funcionalidad de la app
├── ESTRUCTURA.md                   # Este documento (estructura)
├── REGLAS.md                       # Fuente de verdad: reglas de negocio
├── dist/                           # Build de producción
├── output/                         # Carpeta de videos renderizados
├── events/                         # Carpeta de proyectos guardados
├── node_modules/                   # Dependencias instaladas
├── public/
├── scripts/
│   ├── launcher.ts                 # Inicia servidor de render + Vite (npm start)
│   ├── render-server.ts            # Servidor Express (127.0.0.1:3001): IA, render, open-in-finder
│   └── render-cli.ts               # Script CLI de render por evento JSON
├── src/
│   ├── main.tsx                    # Punto de entrada React
│   ├── index.tsx                   # Registro de composición Remotion (Credit)
│   ├── index.css                   # Estilos globales + animación aiPulse
│   ├── App.tsx                     # Componente raíz (renderiza EventEditor)
│   ├── components/
│   │   ├── EventEditor.tsx         # Vista principal: lista, editor, exportación, parser local → revisión
│   │   ├── CreditForm.tsx          # Editor de crédito: IA, campos, plantilla, duración, Ver en Finder
│   │   └── ReviewScreen.tsx        # Pantalla de revisión: créditos propuestos, avisos, texto sin procesar
│   ├── compositions/
│   │   └── credit-comp.tsx         # Composición Remotion (Credit, 15s máx, 1920x1080)
│   ├── config/
│   │   └── funciones.ts            # Funciones canónicas de padrinos (editable)
│   ├── data/
│   │   ├── schema.ts               # Tipos TypeScript (Event, Credit, TemplateProps, etc.)
│   │   └── storage.ts              # Guardado/carga de eventos (JSON, File System Access API)
│   ├── lib/
│   │   ├── ai.ts                   # Re-export de proveedores de IA
│   │   ├── ai-providers.ts         # Adaptadores: Ollama, Groq, Gemini, OpenAI, Claude, DeepSeek
│   │   ├── batch.ts                # Renderizado por lote de créditos (renderBatch)
│   │   ├── categories.ts           # canonicalCategory() + extraerFuncion() (clave única de agrupación)
│   │   ├── grouping.ts             # agruparCreditos() con reglas de negocio (MAX_POR_VIDEO=4)
│   │   ├── outputs.ts              # planOutputs() + sanitizeFileName() (nombres de archivo)
│   │   ├── parser.ts               # parseParagraph() determinista + verificación cruzada
│   │   ├── render.ts               # Render individual con Remotion + ffmpeg trim
│   │   ├── __fixtures__/parrafos.ts    # Fixtures de párrafos con resultado esperado
│   │   └── __tests__/                  # Vitest: categories, grouping, parser, outputs, ai-providers
│   └── templates/
│       ├── animations.ts           # Curvas de opacidad y escala (ease-in/ease-out)
│       ├── registry.ts             # Registro de plantillas por tipo de evento
│       ├── xv-rose-gold/
│       │   └── index.tsx           # Plantilla XV: Trajan Pro nombre + Lato categoría
│       └── wedding-classic/
│           └── index.tsx           # Plantilla Boda: Trajan Pro nombre + Lato categoría
```

## Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Animación/Video | Remotion 4.0.548 |
| Servidor backend | Express.js (127.0.0.1:3001, solo local) |
| IA local | Ollama (127.0.0.1:11434) |
| Procesamiento video | FFmpeg / FFprobe |
| Tipado | TypeScript ~5.6 |
| Tests | Vitest |
| Estilos | CSS puro (index.css) |

## Scripts npm

| Script | Descripción |
|--------|-------------|
| `npm run dev` | Inicia Vite (puerto 5173) |
| `npm start` | Inicia launcher.ts (servidor de render + Vite + abre navegador) |
| `npm run render-server` | Inicia solo el servidor Express (127.0.0.1:3001) |
| `npm run render` | Render CLI de un evento JSON (`scripts/render-cli.ts`) |
| `npm run lint` | TypeScript type-check (`tsc --noEmit`) |
| `npm test` | Ejecuta la suite Vitest |
| `npm run studio` | Abre Remotion Studio |

## Endpoints del servidor (127.0.0.1:3001)

| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/health` | GET | Health check (+ estado del candado de render) |
| `/api/ai-parse-batch` | POST | Extrae créditos con IA seleccionada y agrupa con `agruparCreditos()` |
| `/api/render` | POST | Render batch síncrono (bloquea si hay otro render en curso) |
| `/api/render/stream` | POST | Render con progreso vía SSE (candado de render) |
| `/api/open-in-finder` | POST | Abre archivo en Finder/Explorer (`execFile`, sin shell) |

No existe `/api/ai-parse` (eliminado; usar `/api/ai-parse-batch`).

## Flujo de datos

1. Usuario pega párrafo en `CreditForm.tsx` → `EventEditor.tsx` ejecuta `parseParagraph()` **local** (sin red).
2. Se muestra `ReviewScreen.tsx` con créditos propuestos, avisos (`warnings`) y texto sin procesar (`unparsed`). Ningún nombre se descarta en silencio.
3. Si el parser local no reconoció nada (o el usuario pide reintentar), se llama a `/api/ai-parse-batch` con el proveedor configurado.
4. El usuario acepta → los créditos (con `role` y `hasSurname`) se agregan al evento.
5. Usuario hace clic en "Exportar" → `EventEditor` llama a `/api/render/stream`.
6. El servidor planifica rutas con `planOutputs()` (categoría sanitizada + sufijo `-2`, `-3`…), renderiza con Remotion + FFmpeg y envía progreso vía SSE. Candado: solo un render a la vez.
7. Archivos `.mov` se guardan en `output/<evento>/`.
8. "Ver en Finder" llama a `/api/open-in-finder` → `execFile` abre la carpeta del archivo.
