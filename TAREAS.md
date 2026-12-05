# TAREAS.md — Lista de trabajo (una tarea por vez; ver AGENTS.md)

Formato: `[ ]` pendiente · `[x]` hecha · `BLOQUEADA:` motivo.
"Listo cuando" siempre incluye: `npm run lint` y `npm test` pasan.

---------------------------------------------------------------
## FASE 1 — Bugs críticos
---------------------------------------------------------------

### [x] T01 — Duplicar crédito copia el `id`
- Archivo: `src/components/EventEditor.tsx` (`duplicateCredit`).
- Problema: `newCredit({ ...src })` pisa el `id` nuevo con el del original → dos créditos con el mismo id; editar uno modifica ambos.
- Cambio:
  ```ts
  const { id: _omitId, outputPath: _omitPath, ...rest } = src;
  const copy = newCredit({ ...rest, name: `${src.name} (copia)`, order: current.credits.length });
  ```
- Listo cuando: lint/test pasan y el duplicado ya no copia `id` ni `outputPath`.

### [ ] T02 — La config de IA se borra al recargar (StrictMode)
- Archivo: `src/components/EventEditor.tsx`.
- Problema: hay un `useEffect` que carga de localStorage y otro que guarda; en dev (StrictMode) el de guardado pisa lo cargado con los valores por defecto.
- Cambio: inicializa con función perezosa y BORRA el `useEffect` de carga:
  ```ts
  const [aiProvider, setAiProvider] = useState<AIProvider>(() => loadAIConfig()?.provider ?? 'ollama');
  const [aiApiKey, setAiApiKey] = useState<string>(() => loadAIConfig()?.apiKey ?? '');
  ```
  Deja solo el `useEffect` de guardado.
- Verificación manual (usuario): elegir proveedor, recargar la página, comprobar que se mantiene.

### [ ] T03 — `handleExport` falla sin avisar
- Archivo: `src/components/EventEditor.tsx`.
- Cambios:
  1. Cambia `const RENDER_SERVER = 'http://localhost:3001'` por `'http://127.0.0.1:3001'`.
  2. Envuelve `await saveCurrent()` en su propio try/catch: si falla, `alert('No se pudo guardar el proyecto: ' + mensaje)` y `return` SIN iniciar el render.
  3. Después del `fetch`, si `res.status === 409` lanza `new Error('Ya hay un render en curso, espera a que termine.')`.
  4. `setRendering(false)` debe seguir en el `finally`.
- Listo cuando: no queda ningún `await` fuera de try/catch en `handleExport`.

### [ ] T04 — Lectura SSE frágil y contador de progreso
- Archivo: `src/components/EventEditor.tsx` (`handleExport`).
- Cambios:
  1. Envuelve `JSON.parse(line.slice(6))` en try/catch por línea: una línea mala se ignora (`continue`), no aborta.
  2. Al terminar el `while`, procesa lo que quede en `buffer` con la misma lógica (extrae la lógica de procesar un mensaje a una función local `handleMsg(msg)` para no duplicar).
  3. En `msg.type === 'end'` NO sobrescribas `done` con `msg.done` (el servidor manda solo los exitosos y la barra retrocede). Deja `done` como número de créditos procesados.
  4. En la tarjeta de progreso muestra también cuántos fallaron: `results.filter(r => !r.ok).length`.

### [ ] T05 — "Ver en Finder" nunca se activa (outputPath no se guarda)
- Archivo: `src/components/EventEditor.tsx` (`handleExport`, dentro de `handleMsg` para `progress`).
- Problema: `credit.outputPath` nunca se actualiza; el botón queda deshabilitado siempre.
- Cambio: cuando `msg.type === 'progress' && msg.ok && msg.creditId`, actualiza el crédito con estado funcional (el `current` del cierre queda viejo dentro del bucle):
  ```ts
  setCurrent((prev) => prev ? {
    ...prev,
    credits: prev.credits.map((c) => c.id === msg.creditId ? { ...c, outputPath: msg.outputPath } : c),
  } : prev);
  ```
- Verificación manual (usuario): exportar y comprobar que "Ver en Finder" se habilita.

### [ ] T06 — "Reintentar con IA" no muestra resultados
- Archivos: `src/components/EventEditor.tsx`, `src/components/ReviewScreen.tsx`.
- Problema: `ReviewScreen` hace `useState(items)` y `useState(unparsed)` SOLO al montarse. Cuando el reintento agrega ítems vía `setReview`, la pantalla no se entera (el usuario gasta la llamada y no ve nada). Además `unparsed: []` borra avisos y reintentar dos veces duplica.
- Cambio:
  1. En `EventEditor`: convierte `handleRetryWithAI` en `requestAI(text: string): Promise<ReviewItem[]>` que NO llama a `setReview`: valida API key, hace el fetch, y devuelve los ítems (si hay error: `alert` y devuelve `[]`).
  2. En `handleAiParseBatch` (fallback IA): `const items = await requestAI(paragraph); if (items.length) setReview({ items, warnings: [], unparsed: [] }); else alert('La IA no devolvió créditos.');`
  3. En `ReviewScreen`: cambia el tipo de la prop a `onRetryWithAI?: (text: string) => Promise<ReviewItem[]>`. En `handleRetryAI`: `const nuevos = await onRetryWithAI(text); if (!nuevos.length) return;` y luego agrega a `drafts` SOLO los que no existan ya (compara clave `nombre|categoría` en minúsculas, sin tildes, sin espacios extra) y limpia `unparsedDrafts` solo si hubo nuevos.
  4. Pasa `onRetryWithAI={requestAI}` al `ReviewScreen`.
- Listo cuando: reintentar dos veces seguidas no duplica ítems y los nuevos aparecen en la lista.

### [ ] T07 — Al aceptar se descarta texto sin procesar en silencio
- Archivo: `src/components/ReviewScreen.tsx` (`handleAccept`).
- Problema: solo pide confirmación si NO hay créditos aceptados. Si hay créditos aceptados y texto sin procesar, ese texto se pierde sin avisar (rompe la regla de oro).
- Cambio: si `unparsedDrafts.some(u => u.trim())` (con o sin créditos aceptados) y aún no confirmó, activa `confirmingClear` y no continúes. Cambia el texto del aviso a: "Hay texto sin procesar que se descartará. ¿Continuar?". El botón "Aceptar" debe seguir habilitado cuando hay texto sin procesar.

---------------------------------------------------------------
## FASE 2 — Consistencia de datos
---------------------------------------------------------------

### [ ] T08 — `moveCredit` muta el estado y `removeCredit` deja huecos
- Archivo: `src/components/EventEditor.tsx`.
- Cambios: en `moveCredit`, después de intercambiar usa `const reindexed = credits.map((c, i) => ({ ...c, order: i }));` (no `forEach` mutando). En `removeCredit`, reindexa `order` igual tras filtrar.

### [ ] T09 — Borrar sin confirmar y estado que se arrastra entre eventos
- Archivo: `src/components/EventEditor.tsx`.
- Cambios:
  1. `deleteEvent`: pide `window.confirm('¿Eliminar este proyecto de la lista?')`; si cancela, no hace nada.
  2. Al abrir/crear un evento o volver a la lista, reinicia `renderProgress` a `{ done: 0, total: 0, results: [] }` y `review` a `null`.

### [ ] T10 — Cambiar el tipo de evento deja plantillas inválidas
- Archivo: `src/components/EventEditor.tsx` (`updateEvent` / el `<select>` de tipo).
- Cambio: cuando cambia `type`, reasigna a cada crédito `template: defaultTemplateForEventType(nuevoTipo)` si su plantilla actual no está en `TEMPLATES_BY_EVENT[nuevoTipo]` (importar de `schema.ts`).

### [ ] T11 — Constantes de duración repetidas
- Archivos: `EventEditor.tsx`, `CreditForm.tsx`, `ReviewScreen.tsx`, `src/lib/ai-providers.ts`.
- Cambio: reemplaza `Math.max(4, Math.min(8, x || 5))` por `Math.max(MIN_DURATION, Math.min(MAX_DURATION, x || DEFAULT_DURATION))` y los atributos `min="4" max="8"` por las constantes (importadas de `src/data/schema.ts`). Busca con grep: `Math.min(8`, `min={4}`, `min="4"`.
- Nota: `credit-comp.tsx` tiene `MAX_DURATION_SECONDS = 8`; haz que use `MAX_DURATION` de schema.

### [ ] T12 — Validar proyectos cargados
- Archivos: `src/data/storage.ts` (`loadEventFromText`), nuevo `src/data/__tests__/storage.test.ts`.
- Problema: solo hace `JSON.parse` sin validar. Un JSON incompleto rompe la UI o el servidor después.
- Cambio: tras `JSON.parse`, valida a mano: objeto con `id`/`name` string, `type` en `'xv'|'wedding'`, `credits` array; cada crédito con `id` string (si falta, `crypto.randomUUID()`), `name`/`relationship` string, `template` válido para el tipo (si no, la plantilla por defecto del tipo), `duration` limitada a MIN..MAX, `order` número. Devuelve `null` si la estructura base es inválida.
- Escribe tests: JSON roto → null; sin `credits` → null; duración 99 → 8; plantilla desconocida → la del tipo.

### [ ] T13 — Párrafo vacío a la IA
- Archivo: `src/components/EventEditor.tsx` (`handleAiParseBatch`).
- Cambio: si `paragraph.trim()` está vacío, `alert('Pega un párrafo primero.')` y `return` (sin parser ni IA).

---------------------------------------------------------------
## FASE 3 — Render (solo código; el render real lo prueba el usuario)
---------------------------------------------------------------

### [ ] T14 — Un crédito vacío o con plantilla inválida se reporta como éxito
- Archivo: `src/lib/render.ts` (`renderCredit`).
- Problema: si la plantilla no existe o el nombre está vacío, se genera un video transparente vacío y `assertTransparentProRes` lo da por bueno.
- Cambio: al inicio de `renderCredit`: si `inputProps.template` no está en `Object.values(TEMPLATES_BY_EVENT).flat()` (de `schema.ts`, NO importes el registry de plantillas) lanza `Error('Plantilla inválida: ...')`; si `!inputProps.name.trim()` lanza `Error('El crédito no tiene nombre')`.

### [ ] T15 — Renderizar solo los frames necesarios
- Archivo: `src/lib/render.ts`.
- Problema: renderiza siempre 8 s (240 frames) y luego recorta con ffmpeg.
- Cambio:
  1. `const secs = Math.max(MIN_DURATION, Math.min(MAX_DURATION, inputProps.duration)); const frames = Math.round(secs * FPS);`
  2. En `renderMedia` agrega `frameRange: [0, frames - 1]`.
  3. Elimina el paso `exec('ffmpeg', [... '-c', 'copy', '-t' ...])`. Renderiza a `tempOutput` y al terminar `fs.renameSync(tempOutput, outputLocation)`. Mantén `exec` solo para `ffprobe`.
  4. En `assertTransparentProRes(probe, expectedSeconds?)`: si se pasa `expectedSeconds`, falla si `Math.abs(Number(probe.duration) - expectedSeconds) > 0.1`. En `render-server.ts` pásale `credit.duration` (clamp igual que arriba).
- Verificación manual (usuario): exportar 1 crédito de 5 s y revisar con el comando ffprobe del README: `prores`, `4444`, `yuva444p…`, 1920x1080, 30 fps, duración ≈ 5.0.

### [ ] T16 — Archivos `.part.mov` huérfanos y bundle cacheado para siempre
- Archivo: `src/lib/render.ts`, `scripts/render-server.ts`.
- Cambios:
  1. En `renderCredit` usa `try { ... } finally { si existe tempOutput, bórralo con fs.rmSync(tempOutput, { force: true }) }`.
  2. Exporta `resetBundleCache()` (pone `serveUrlCache = null`) y llámala UNA vez al inicio de cada exportación en `/api/render/stream` y `/api/render` (así los cambios en plantillas se reflejan sin reiniciar el servidor).

### [ ] T17 — `REMOTION_BROWSER` quizá no se aplica
- Archivo: `src/lib/render.ts`.
- Problema: `browserExecutable` solo se pasa a `bundle()`; debería pasarse a `selectComposition` y `renderMedia`.
- Cambio: crea `const browserOpts = process.env.REMOTION_BROWSER ? { browserExecutable: process.env.REMOTION_BROWSER } : {};` y esparce `...browserOpts` en `selectComposition` y `renderMedia`; quita la línea de `bundle()` si TypeScript la rechaza. Si lint falla por tipos, revierte y marca BLOQUEADA.

---------------------------------------------------------------
## FASE 4 — Fuentes y plantillas
---------------------------------------------------------------

### [ ] T18 — Fuentes sin cargar (caen a genéricas sin avisar)
- Archivos: `package.json`, nuevo `src/templates/fonts.ts`, las dos plantillas.
- Cambio:
  1. `npm install @remotion/google-fonts@4.0.548` (misma versión que remotion; esta es la ÚNICA dependencia nueva permitida).
  2. `src/templates/fonts.ts`: carga Lato (400, itálica) y Cinzel (400) con `loadFont` de `@remotion/google-fonts/Lato` y `@remotion/google-fonts/Cinzel`; exporta `NAME_FONT = '"Trajan Pro", "Cinzel", serif'` y `LABEL_FONT = '"Lato", sans-serif'`.
  3. Las plantillas usan esas constantes. NO quites "Trajan Pro" (si el usuario la tiene instalada se usa; Cinzel es solo respaldo).
- Verificación manual (usuario): renderizar un crédito y ver la tipografía.

### [ ] T19 — Plantillas duplicadas
- Archivos: nuevo `src/templates/CreditLayout.tsx`, las dos plantillas.
- Cambio: extrae el JSX común a `CreditLayout` con props `{ name, relationship, duration, width, height, nameColor?, labelColor? }` (colores por defecto `#FFFFFF`). `XVRoseGold` y `WeddingClassic` lo usan. Mantén los nombres exportados y los ids del registry sin cambios.

### [ ] T20 — Detalles visuales
- Archivo: `src/templates/CreditLayout.tsx`.
- Cambios: (1) si `relationship` está vacío no renderices ese bloque ni el `marginBottom`; (2) agrega `textShadow: '0 2px 8px rgba(0,0,0,0.45)'` a ambos textos.

### [ ] T20A — Animación "Fade On" de DaVinci: módulo y tests
- Lee COMPLETA `docs/skills/animacion-fadeon.md`.
- Pasos exactos (no reescribas el código, ya está probado):
  ```
  cp docs/skills/referencia/fadeon.ts.txt src/templates/fadeon.ts
  mkdir -p src/templates/__tests__
  cp docs/skills/referencia/fadeon.test.ts.txt src/templates/__tests__/fadeon.test.ts
  ```
- No toques las plantillas todavía.
- Listo cuando: `npm test` pasa con 8 tests nuevos (78 en total) y `npm run lint` pasa.

### [x] T20B — Las plantillas usa Fade On
- Archivos: `src/templates/CreditLayout.tsx` (de T19; si T19 no se hizo, las dos plantillas), `src/templates/animations.ts`.
- Cambio: sigue la sección "Cómo usarlo en una plantilla" de `animacion-fadeon.md`:
  1. Importa `fadeOnValues` de `../fadeon` y usa `opacity`, `filter: blur()`, `letterSpacing` y `paddingLeft` (ambos en `em`) en el nombre Y en la categoría, con los mismos valores.
  2. Elimina `transform: scale(...)`, `transformOrigin` y los `letterSpacing` fijos (`'3px'`, `'1px'`).
  3. Si ningún archivo importa ya `src/templates/animations.ts` (usa `grep -rn "animations'" src`), bórralo con `git rm`.
  4. Mantén fuentes, tamaños, `textShadow` de T20 y los ids del registry.
- Listo cuando: lint/test pasan y `grep -rn "scale(\|transition\|@keyframes" src/templates/` no muestra nada en código (solo comentarios).
- Verificación manual (usuario): exportar un crédito de 5 s y comparar fotogramas (comando en `animacion-fadeon.md`) con el título en Resolve.

### BLOQUEADA: T21 — ¿Mostrar la "función" (`role`) en el video? (decide el usuario)
- Hallazgo: `role` (corona, anillos, biblia…) se guarda en el crédito pero NUNCA llega al video: ni `render-server.ts`, ni `credit-comp.tsx`, ni las plantillas lo usan. Un "Padrinos / corona" sale solo como "Padrinos".
- No hagas nada aquí hasta que el usuario decida el formato (ej.: "Padrinos de corona").

---------------------------------------------------------------
## FASE 5 — Servidor e IA
---------------------------------------------------------------

### [ ] T22 — CORS abierto y body enorme
- Archivo: `scripts/render-server.ts`. Antes revisa el puerto de Vite en `vite.config.ts`/`launcher.ts` (esperado 5173).
- Cambio:
  ```ts
  const ALLOWED_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];
  app.use(cors({ origin: (origin, cb) => (!origin || ALLOWED_ORIGINS.includes(origin)) ? cb(null, true) : cb(new Error('Origen no permitido')) }));
  app.use(express.json({ limit: '1mb' }));
  ```

### [ ] T23 — `open-in-finder` sin validar la ruta
- Archivo: `scripts/render-server.ts`. Importa `fs from 'node:fs'`.
- Cambio: antes de `execFile`:
  ```ts
  const OUTPUT_ROOT = path.resolve(process.cwd(), 'output');
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) return res.status(404).json({ error: 'No existe' });
  const real = fs.realpathSync(resolved);
  const rootReal = fs.existsSync(OUTPUT_ROOT) ? fs.realpathSync(OUTPUT_ROOT) : OUTPUT_ROOT;
  if (real !== rootReal && !real.startsWith(rootReal + path.sep)) return res.status(400).json({ error: 'Ruta fuera de output/' });
  ```
  y usa `real` en los `execFile`.

### [ ] T24 — Modelos de IA en un solo archivo
- Archivos: nuevo `src/config/ai-models.ts`, `src/lib/ai-providers.ts`.
- Cambio: mueve `DEFAULT_MODELS` y `DEFAULT_BASE_URLS` a `ai-models.ts` (exportados) con un comentario arriba: "Los nombres de modelo cambian seguido: verifícalos en la documentación de cada proveedor". NO cambies ni inventes nombres (usa exactamente los actuales). `ai-providers.ts` los importa. Exporta también `OLLAMA_DEFAULT_MODEL = DEFAULT_MODELS.ollama`.

### [ ] T25 — Ollama en el servidor pierde datos
- Archivo: `scripts/render-server.ts` (`/api/ai-parse-batch`, rama Ollama).
- Problemas: parte el párrafo también por coma (el nombre pierde su categoría); el `catch {}` descarta fragmentos sin avisar; modelo `gemma3:12b` fijo; el prompt pide duración 1–15.
- Cambios:
  1. Quita `,\s+` del regex que divide fragmentos (deja `\.\s+`, saltos de línea, `;` y guiones).
  2. Usa `ai?.model ?? OLLAMA_DEFAULT_MODEL` (de `ai-models.ts`) en vez de `'gemma3:12b'`.
  3. En el prompt `buildOllamaPayload` cambia "entre 1 y 15" por "entre 4 y 8". En `parseOllamaResponse` usa MIN/MAX_DURATION de schema.
  4. Conserva `role` si el modelo lo devuelve.
  5. Junta en `failed: string[]` cada fragmento que falle (error de red, `!response.ok`, o sin `name` ni `relationship`). Cambia la respuesta del endpoint a `{ credits: [...], failed: [...] }`.
  6. En `EventEditor.requestAI` lee `{ credits, failed }`; si hay `failed`, avisa con `alert` listando los fragmentos que no se pudieron procesar (para que el usuario los vea).
- Verificación manual (usuario): con Ollama, probar "Padrinos: Juan Pérez, Pedro López".

### [ ] T26 — Adaptadores de IA: errores opacos, sin timeout, key en la URL
- Archivo: `src/lib/ai-providers.ts` y sus tests.
- Cambios:
  1. `DEFAULT_BASE_URLS.ollama` → `'http://127.0.0.1:11434'`.
  2. Función auxiliar `postJson(url, init, label, timeoutMs)` que añade `signal: AbortSignal.timeout(timeoutMs)` (Ollama 120000, nube 60000) y, si `!response.ok`, lanza `Error(`${label} error ${status}: ${texto.slice(0, 200)}`)` (lee el cuerpo con `response.text()` solo si existe esa función: los tests usan mocks sin `.text`). El mensaje NUNCA debe contener la API key ni la URL con key.
  3. Gemini: quita `?key=${apiKey}` de la URL y manda el header `'x-goog-api-key': apiKey`.
  4. Si algún test falla solo por el nuevo `signal` o por la URL de Gemini, ajusta el test mínimamente.

### [ ] T27 — Dejar 5 proveedores (quitar DeepSeek)
- Archivos: `ai-providers.ts`, `ai-models.ts`, tests, `REGLAS.md` §9.
- Cambio: `AIProvider = 'ollama' | 'gemini' | 'claude' | 'openai' | 'groq'`. Elimina `deepseek` de tipos, mapas, `switch`, `parseDeepseek`, etiquetas (`PROVIDER_LABELS`: "Ollama (local)", "Google Gemini", "Anthropic Claude", "OpenAI (GPT)", "Groq") y tests. `grep -ri deepseek` debe quedar vacío (salvo historial git). Actualiza la tabla de `REGLAS.md` §9.

---------------------------------------------------------------
## FASE 6 — Rediseño del frontend
---------------------------------------------------------------
Objetivo de UX: UN solo cuadro grande de IA para todo el evento; cada crédito es una fila pequeña **clave (categoría/función) → valor (nombres)**; UN solo selector de proveedor.
Estilo: todos los componentes nuevos usan SOLO las clases de `docs/skills/estilo-apple.md` (tabla "Clases disponibles"); sin colores hex en línea. Los componentes de esta fase se escriben ya con esas clases.

### [x] T27A — Tema Apple en `src/index.css`
- Lee COMPLETA `docs/skills/estilo-apple.md`.
- Paso exacto: `cp docs/skills/estilo-apple.css src/index.css` (el archivo ya está probado en claro y oscuro; no lo reescribas).
- Incluye un bloque "Compatibilidad temporal" para que la interfaz vieja siga viéndose bien hasta T34, donde se borra.
- Listo cuando: lint/test pasan.
- Verificación manual (usuario): abrir la app en modo claro y oscuro y compararla con `docs/skills/estilo-apple-mock.html`.


### [ ] T28 — Helper de etiqueta clave
- Archivos: nuevo `src/lib/relationship-label.ts` y su test; `ReviewScreen.tsx`.
- Contenido:
  ```ts
  export function formatRelationship(relationship: string, role?: string): string { return role ? `${relationship} (${role})` : relationship; }
  export function parseRelationship(text: string): { relationship: string; role?: string } {
    const m = text.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    return m ? { relationship: m[1], role: m[2] } : { relationship: text, role: undefined };
  }
  ```
  Tests: con y sin paréntesis. `ReviewScreen` deja de tener esa regex inline y usa estas funciones.

### [ ] T29 — Config de IA con una key por proveedor
- Archivos: nuevo `src/lib/ai-config.ts` y test.
- Contenido: `interface AiConfig { provider: AIProvider; keys: Partial<Record<AIProvider, string>>; ollamaModel: string }`; `loadAiConfig(storage = globalThis.localStorage)` y `saveAiConfig(config, storage)`; clave `'credits-studio-ai-config'`; **migra** el formato viejo `{ provider, apiKey }` a `keys[provider] = apiKey`; valores por defecto: `provider: 'ollama'`, `keys: {}`, `ollamaModel: OLLAMA_DEFAULT_MODEL`. Tests con un `storage` falso (objeto con getItem/setItem): vacío → defaults; formato viejo → migrado; JSON roto → defaults.

### [ ] T30 — Componente `AiPanel` (selector único)
- Archivo: nuevo `src/components/AiPanel.tsx`.
- Props: `{ config: AiConfig; onChange: (c: AiConfig) => void; ollamaStatus: { ok: boolean; models: string[] } | null }`.
- UI: un `<select>` con los 5 proveedores (`PROVIDER_LABELS`); si `PROVIDER_REQUIRES_KEY[provider]`, un `<input type="password">` para `keys[provider]` con botón Mostrar/Ocultar; si es Ollama, un input de modelo (con `<datalist>` de `ollamaStatus.models`) y un punto verde/rojo "Ollama conectado / no disponible". Cambiar de proveedor NO borra las otras keys.

### [ ] T31 — Endpoint de estado de Ollama
- Archivo: `scripts/render-server.ts`, `EventEditor.tsx`.
- Cambio: `GET /api/ai-status` →
  ```ts
  app.get('/api/ai-status', async (_req, res) => {
    try {
      const r = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2000) });
      if (!r.ok) return res.json({ ok: false, models: [] });
      const data = (await r.json()) as { models?: Array<{ name: string }> };
      res.json({ ok: true, models: (data.models ?? []).map((m) => m.name) });
    } catch { res.json({ ok: false, models: [] }); }
  });
  ```
  En `EventEditor`, consulta este endpoint (mismo intervalo del `checkServer` o al elegir Ollama) y guarda el resultado en un estado `ollamaStatus` para `AiPanel`.

### [ ] T32 — Componente `ParagraphBox` (cuadro grande único)
- Archivo: nuevo `src/components/ParagraphBox.tsx`.
- Props: `{ onAnalyze: (text: string) => Promise<boolean>; loading: boolean }`. Un `<textarea rows={8}>` grande con placeholder de ejemplo, botón "Analizar con IA" (deshabilitado si vacío o cargando; muestra la barra con la animación `aiPulse` mientras carga) y botón "Limpiar". Solo borra el texto si `onAnalyze` devuelve `true` (se abrió la pantalla de revisión).

### [ ] T33 — Componente `CreditRow` (fila compacta clave → valor)
- Archivo: nuevo `src/components/CreditRow.tsx`.
- Props: `{ credit, index, total, eventType, onChange: (patch: Partial<Credit>) => void, onMove: (dir) => void, onDuplicate, onRemove, onOpenInFinder }`.
- UI en UNA fila (grid): input **Clave** (muestra `formatRelationship(relationship, role)`; al cambiar usa `parseRelationship` y manda `{ relationship, role }`), input **Valor** (`name`), y botones compactos ↑ ↓ ⧉ ×.
- Debajo, un `<details>` "Opciones" (cerrado por defecto) con: plantilla (`TEMPLATES_BY_EVENT[eventType]`), duración (MIN..MAX), casilla `hasSurname`, y si hay `outputPath`: "Copiar ruta" y "Ver en Finder" (lógica de copiado igual a la de `CreditForm.tsx`).

### [ ] T34 — Integrar y borrar lo viejo
- Archivos: `EventEditor.tsx`, `CreditForm.tsx` (se elimina).
- Cambios:
  1. `EventEditor` usa `const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());` y UN `useEffect(() => saveAiConfig(aiConfig), [aiConfig])`; borra `aiProvider`, `aiApiKey`, `loadAIConfig` viejos y sus efectos. `requestAI` usa `aiConfig` (`provider`, `keys[provider]`, y `model` si es Ollama).
  2. Encima de la lista de créditos: `AiPanel` + `ParagraphBox`. `onAnalyze` ejecuta el flujo actual: parser local primero → si no reconoce nada, IA → `ReviewScreen`; devuelve `true` si abrió la revisión.
  3. La lista renderiza una `CreditRow` por crédito (sin tarjeta grande por crédito, sin botones duplicados). Se mantiene "+ Agregar crédito".
  4. Elimina `CreditEditor` y `CreditForm` y el archivo `CreditForm.tsx`; que no quede ninguna prop de IA por crédito.
- Verificación manual (usuario): pegar párrafo → revisar → aceptar → editar filas → cambiar proveedor → recargar y confirmar que la config persiste → exportar 1 crédito.

### [ ] T34A — Migrar los estilos en línea restantes (estilo Apple)
- Lee `docs/skills/estilo-apple.md` (secciones "Cómo migrar un componente" y "Conversión de ReviewScreen").
- Archivos: `src/components/ReviewScreen.tsx`, `src/components/EventEditor.tsx` y los componentes nuevos de la Fase 6.
- Cambio:
  1. `ReviewScreen`: contenedor → `.sheet-backdrop` > `.sheet`; cajas de avisos y de texto sin procesar → `.result.warn`; botones `×` → `button.icon.danger`.
  2. `EventEditor`: la tarjeta de progreso y sus resultados usan `.progress-card`, `.result` y `.result.fail`; el selector de tipo de evento pasa a `.segmented`.
  3. Quita el bloque "Compatibilidad temporal" de `src/index.css` si ya no queda ningún uso de `.credit`, `.credit-body`, `.credit-name`, `.credit-meta`, `.ai-progress` (`grep -rn` en `src/`).
- Listo cuando: `grep -rnE "#[0-9a-fA-F]{3,8}\b" src/components/` no devuelve nada, y lint/test pasan.
- Verificación manual (usuario): revisar todas las pantallas en claro y oscuro.

---------------------------------------------------------------
## FASE 7 — Documentación
---------------------------------------------------------------

### [ ] T35 — Docs al día
- Archivos: `README.md`, `ESTRUCTURA.md`, `REGLAS.md`, `REGLAS_NOMBRES.md`.
- Cambios:
  1. README: quita "no cloud services, no paid APIs" y explica que hay proveedores de nube opcionales (con ellos los nombres viajan a ese servicio) y que Ollama es local; quita la ruta `/Users/user/...`; documenta `npm start`, `npm test`, `npm run build`; duración correcta 4–8 s; salida por categoría (`corte-de-honor.mov`, `-2`, `-3`…) en vez de `001.mov`; ubicación real de `remotion.config.ts`.
  2. ESTRUCTURA.md: refleja los archivos nuevos (`ai-models.ts`, `ai-config.ts`, `relationship-label.ts`, `AiPanel`, `ParagraphBox`, `CreditRow`, `CreditLayout`, `fonts.ts`, endpoint `/api/ai-status`), la carpeta `docs/skills/` (estilo-apple, animacion-fadeon, referencia/), `src/templates/fadeon.ts`, y que `CreditForm.tsx` ya no existe.
  3. `git mv REGLAS_NOMBRES.md docs/historico/REGLAS_NOMBRES.md` (no borrar).

---------------------------------------------------------------
## FASE 8 — Validador inteligente de datos
---------------------------------------------------------------

### [x] T37 — Validación antes de exportar (determinista + IA opcional)
- Archivos: `src/lib/validation.ts`, `src/lib/validation-ai.ts`, `src/components/ValidationPanel.tsx`, `src/components/EventEditor.tsx`, `scripts/render-server.ts`, `src/lib/ai-providers.ts`, `src/index.css`, `src/lib/__tests__/validation*.test.ts`.
- Cambio:
  1. Motor determinista y puro: integridad, duplicados (ignora mayúsculas/tildes/espacios y no cruza funciones), nombres parecidos, parentesco, funciones desconocidas, longitud con el Auto-Fit real y distribución de grupos. Nunca muta los créditos.
  2. Panel "Validación del proyecto" con errores/advertencias/información, resumen, aplicar corrección, corregir a mano, ignorar y restaurar; revalida al editar.
  3. IA solo a pedido por incidencia (`/api/ai-validate`), con respuesta en JSON estricto y propuestas sin aplicar. No inventa nombres ni cambia parentescos sola.
  4. Antes de exportar, los errores críticos piden confirmación; las advertencias no bloquean.
- Listo cuando: lint, test y build pasan; las pruebas cubren duplicados, parecidos, funciones, padres separados, padrinos genéricos/con función, grupos >5, textos largos, proyectos antiguos y no mutación.
- Verificación manual (usuario): abrir un proyecto real, revisar el panel, aplicar/ignorar avisos, pedir una sugerencia de IA y exportar con un error crítico para ver la confirmación.

---------------------------------------------------------------
## FASE 9 — Rediseño visual cinematográfico
---------------------------------------------------------------

### [x] T38 — Identidad oscura, cuatro pantallas y persistencia SQLite
- Archivos: `src/index.css`, `src/App.tsx`, `src/components/Intro.tsx`, `src/components/Dashboard.tsx`, `src/components/ProjectSetup.tsx`, `src/components/AppHeader.tsx`, `src/components/Icon.tsx`, `src/components/ConfirmDialog.tsx`, `src/components/EventEditor.tsx`, `src/components/CreditForm.tsx`, `src/components/ReviewScreen.tsx`, `src/lib/projects.ts`, `src/lib/__tests__/projects.test.ts`, `scripts/projects-db.ts`, `scripts/render-server.ts`.
- Cambio:
  1. Sistema visual oscuro con naranja terracota (`#FF6D29`) y tierras (`#453027`) sobre `#161316`; todo el color sale de variables CSS, sin colores literales en componentes. Tipografía del sistema (SF Pro) como alternativa cercana a Neue Montreal, sin dependencias nuevas.
  2. Pantalla 1: intro cinematográfica "CREDITOS" con blobs cálidos animados y transición automática (o con tecla/Saltar). Pantalla 2: dashboard con Nueva Boda, Nuevos XV Años y Mis Proyectos. Pantalla 3: configuración del proyecto según tipo de evento. Pantalla 4: editor en dos columnas con panel lateral "Estilo del proyecto", tarjetas, inputs y botones redondeados, iconos de línea.
  3. Se conserva toda la lógica: parser local → IA, revisión, validación, ColorPicker, plantillas, Auto-Fit, Fade On y exportación MOV. El importador de párrafo ahora es único (ya no se duplica por crédito).
  4. Persistencia local en SQLite (`node:sqlite`) en `events/credits-studio.db` (ignorado por Git), con endpoints `GET/PUT/DELETE /api/projects` y migración única de los JSON de `events/`. Autoguardado con debounce y botón manual; "Copia JSON" se mantiene.
- Listo cuando: lint, test y build pasan; un proyecto nuevo se guarda al crearlo; un JSON importado aparece en Mis Proyectos; la base se crea sola y migra los proyectos existentes sin borrar los JSON.
- Verificación manual (usuario): reiniciar `npm start`, ver la intro, crear una boda y unos XV, abrir Mis Proyectos, editar y recargar para comprobar el autoguardado, exportar un crédito.

### [x] T39 — Fuentes por proyecto (nombres y categorías)
- Archivos: `src/data/fonts.ts`, `src/data/schema.ts`, `src/lib/autofit.ts`, `src/lib/validation.ts`, `src/lib/batch.ts`, `src/compositions/credit-comp.tsx`, `src/templates/xv-rose-gold/index.tsx`, `src/templates/wedding-classic/index.tsx`, `src/components/CreditPreview.tsx`, `src/components/CreditForm.tsx`, `src/components/FontPicker.tsx`, `src/components/EventEditor.tsx`, `src/index.css`, `src/lib/__tests__/fonts.test.ts`.
- Cambio:
  1. `Event` guarda `nameFontFamily` y `relationshipFontFamily` (pila CSS). Sin campos, los proyectos antiguos usan **Trajan Pro** para nombres y **Lato** para categorías, igual que antes.
  2. Las dos plantillas, la vista previa y el render MOV reciben las fuentes del proyecto; el Auto-Fit mide con la familia elegida (misma pila que dibuja la plantilla).
  3. En la barra lateral, "Estilo del proyecto" incluye selector visual de fuente para nombres y para categorías, con muestra "Nombre"/"Categoría" y botón Restaurar.
- Listo cuando: lint, test y build pasan; cambiar una fuente actualiza la vista previa y el MOV exportado; sin elegir nada se mantiene Trajan Pro/Lato.
- Verificación manual (usuario): abrir un proyecto, cambiar la fuente de nombres y de categorías, ver la vista previa, exportar un crédito y comprobar el resultado.

---------------------------------------------------------------
## OPCIONAL (no empezar sin que el usuario lo pida)
---------------------------------------------------------------

### [ ] T36 — Guardar proyectos en `events/` desde el servidor
- Hoy la lista de proyectos vive en memoria y el guardado depende del selector de carpetas del navegador (si se cancela, descarga un `.json` a Descargas cada vez).
- Idea: endpoints `GET /api/events`, `GET /api/events/:id`, `PUT /api/events/:id`, `DELETE /api/events/:id` que lean/escriban `events/<slug>-<id>.json` (con `sanitizeFileName` y validación de T12); `EventEditor` los usa en vez de `storage.ts`. Requiere plan propio antes de empezar.
