# Credits Studio - Reglas de Negocio y Categorización

**Fuente de verdad.** Estas reglas definen cómo `parseParagraph()` interpreta los párrafos y cómo `agruparCreditos()` agrupa los créditos para renderizado. El servidor (`/api/ai-parse-batch`) usa la misma función `agruparCreditos()`.

## 1. Categorías reconocidas

| Categoría | Comportamiento |
|-----------|----------------|
| Padres (Madre, Padre, Papá, Mamá) | Papá y mamá en entradas separadas se unen en UNA pareja (regla 1). Una pareja ya unida con "y"/"&" queda tal cual. |
| Abuelos (Abuelo, Abuela, Abuelos) | Un video por cada entrada |
| Quinceañera / Quinceañero | Un video individual |
| Chambelanes, Damas, Corte de Honor, "Damas y Chambelanes" | Ver regla 2 |
| Padrinos / Madrinas genéricos (incl. "de Honor") | Todos los nombres en UN solo crédito (regla 3) |
| Función específica (corona, anillos, regalo sorpresa, arras, etc.) | Una persona por crédito; título Padrino/Madrina (regla 4) |
| Otras categorías | Un video por persona |

### 1.1 Prefijos de cabecera
Se aceptan prefijos antes de la categoría: `Nombre de`, `Nombres de`, `Lista de`, etc.
Ej: `Nombre de padres:`, `Nombres de padrinos:`, `Nombre de Damas y Chambelanes:`.

### 1.2 Separadores de nombres
- **Salto de línea** y **coma** → separan entradas (una por línea = una entrada).
- **`y` / `e`** → UNEN (pareja o van juntos): `Juan y Celia` = una sola entrada.
- **`&`** → UNEN igual que `y` y se conserva en el nombre: `Aracely & Mauricio`.
- En padres/abuelos: `Jessica y Guillermo Barcenas` = una entrada (pareja); `María García, José López` = dos entradas.

### 1.3 Parejas de padres (regla de oro)

- `Papá: Juan` y `Mamá: Petra` en entradas separadas → **un solo crédito**
  `name: "Juan y Petra"`, `relationship: "Padres"`.
- Se emparejan **por orden de aparición**, sin importar si mamá va primero:
  `Mamá: Petra` + `Papá: Juan` → `"Petra y Juan"`.
- Varias parejas se emparejan en orden: papá 1 + mamá 1, papá 2 + mamá 2, etc.
- Si falta uno de los dos, se conserva el nombre solo, sin inventar pareja.
- Una pareja que ya viene junta (`Juan y María`) no se vuelve a emparejar.
- Solo aplica a categoría **Padres**; abuelos, hermanos y padrinos no se emparejan así.

## 2. Distribución inteligente de categorías grupales

Aplica a **Chambelanes**, **Padrinos genéricos**, **Madrinas genéricas**,
**Cortejos** y **Corte de Honor**. No aplica a padres, abuelos, hermanos ni a
funciones individuales (padrino de corona, etc.).

- **1 a 4 personas** → un solo video (aunque 4 supere el máximo de grupo).
- **5 o más personas** → se divide en grupos equilibrados de **máximo 3**,
  con los grupos más pequeños primero y conservando el orden original.
- Nunca se elimina, duplica ni modifica un nombre; la suma de personas de
  todos los grupos es exactamente el total original.
- Cada grupo genera un crédito/video propio con la misma categoría y plantilla.

| Total | Distribución |
|---|---|
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |
| 4 | 4 |
| 5 | 2 + 3 |
| 6 | 3 + 3 |
| 7 | 2 + 2 + 3 |
| 8 | 2 + 3 + 3 |
| 9 | 3 + 3 + 3 |
| 10 | 2 + 2 + 3 + 3 |
| 11 | 2 + 3 + 3 + 3 |
| 12 | 3 + 3 + 3 + 3 |

Implementado una sola vez en `distribuirEnGrupos()` (`src/lib/grouping.ts`); la
comparten corte/chambelanes, cortejo y padrinos/madrinas genéricos.

## 3. Padrinos / Madrinas genéricos

Aplica cuando la categoría es "Padrinos", "Madrinas", "Padrinos de Honor", etc.
y **no** hay una función específica.

- Todos los nombres forman **un grupo**, separados por coma en `name`.
- **No se divide por apellidos**: la presencia o ausencia de apellido no cambia la agrupación.
- Se respeta el orden de aparición y se eliminan duplicados exactos (con aviso `nombre_duplicado`).
- Si todas las personas son mujeres, el título visible pasa de "Padrinos" a "Madrinas".
- Si el grupo supera **5 personas**, se aplica la distribución de la sección 2
  en grupos de 2-3; cada grupo es un crédito con la misma relación.
- Ejemplo: `Padrinos: Ana, Luis, Pedro, María, Elena` → 2 créditos
  (`"Ana, Luis"` y `"Pedro, María, Elena"`).

## 4. Función específica de padrinos/madrinas

Una función específica (corona, anillos, regalo sorpresa, arras, biblia, etc.)
genera **un crédito por persona**, sin importar cuántas sean.

- La función se guarda normalizada en el campo **`role`** (ej. `corona`, `anillos`, `biblia`).
- El campo `relationship` es el título visible y respeta el género:
  `Padrino de Corona`, `Madrina de Biblia`, `Padrino de Regalo Sorpresa`.
- El nombre nunca se modifica para "cuadrar" el género.
- Si el género no se puede determinar, se usa `Padrinos de …` y se emite el
  aviso `genero_ambiguo` para revisión manual.

### 4.1 Prioridad del género

1. **Explícito en el texto**: `padrino` / `padre` / `papá` → masculino;
   `madrina` / `madre` / `mamá` → femenino.
2. **Plural evaluado por persona**: "Padrinos"/"Madrinas" no asignan género a
   todos; cada nombre se evalúa por separado.
3. **IA individual por nombre** (`gender` en la respuesta) cuando está disponible.
4. **Nombre inequívoco** (diccionario de apoyo en `src/lib/gender.ts`).
5. **Ambiguo** → no se adivina: aviso `genero_ambiguo`.

El campo opcional **`gender`** (`"male"` / `"female"`) se guarda en el crédito.
Los proyectos JSON antiguos sin `gender` siguen cargando sin cambios.

## 4.2 Detección de funciones (variantes y typos)

El catálogo está en `src/config/funciones.ts` e incluye singulares, plurales,
acentos y errores comunes. Algunos ejemplos:
- corona / coronas / coroma
- regalo / regalo sorpresa / regalos
- biblia / la biblia / bivlia
- anillo / anillos / anilo
- arras / aras / arraz
- ramo, tocado, brindis, velas, lazo, pastel, recuerdos, velación
- esclava, aretes, cadena, juguete, rosario, misa, rosa, vestido, cámara
- cojín / cojin

Una palabra de función dentro de una cabecera no se interpreta como nombre.

## 5. Nombres con vs sin apellido

- **Con apellido**: alguna parte del nombre tiene 2+ palabras (ej. "María García", "Mayra y Salvador Boyzo" → "Salvador Boyzo").
- **Sin apellido**: todas las partes son de una palabra (ej. "María", "Aracely & Mauricio", "Juan y Celia").
- Los conectores `y`, `e`, `&` no cuentan como palabra de apellido.

El apellido ya **no** decide la agrupación de corte, padrinos genéricos ni
cortejo: esas categorías usan solo la distribución de la sección 2. El dato
`hasSurname` se conserva para el estilo visual y la información del crédito.

## 6. Duración de videos

- Mínima: 4 segundos.
- Máxima: 8 segundos.
- Por defecto: 5 segundos.
- Cuando se dividen en grupos (más de 4 personas en categorías grupales), cada grupo dura 5 segundos.

## 7. Fuentes tipográficas (en video)

| Elemento | Fuente | Estilo |
|----------|--------|--------|
| Nombre | Trajan Pro | Regular, tamaño grande |
| Categoría / Título | Lato | Itálica (XV) o Regular (Boda) |

## 8. Nombrado de archivos de salida

Implementado en `planOutputs()` (`src/lib/outputs.ts`):

- Formato: `<categoria-sanitizada>.mov` (ej. `corte-de-honor.mov`).
- Si hay categorías repetidas: `<categoria>-<numero>.mov` (ej. `corte-de-honor-2.mov`).
- Sanitizado: minúsculas, sin acentos, solo `[a-z0-9-]`, máx. 60 chars.
- Carpeta: `output/<slug-del-evento>/`.

## 9. Proveedores de IA soportados

| Proveedor | Requiere API key | Modelo por defecto |
|-----------|------------------|--------------------|
| Ollama (local) | No | gemma3:12b |
| Groq | Sí | llama-3.1-8b-instant |
| Gemini | Sí | gemini-1.5-flash-latest |
| OpenAI | Sí | gpt-4o-mini |
| Claude | Sí | claude-3-haiku-20240307 |
| DeepSeek | Sí | deepseek-chat |

La configuración (proveedor + key) se guarda en `localStorage` del navegador.

## 10. Fiabilidad del parseo

- **Nunca se descarta un nombre en silencio**: todo texto no reconocido va a `unparsed`; todo dudoso va a `warnings` (`nombre_omitido`, `nombre_inventado`, `categoria_desconocida`, `mezcla_apellido`, `genero_ambiguo`, `nombre_duplicado`, `fallo_ia`).
- Verificación cruzada: tokens con mayúscula del párrafo (por línea, cortando en puntuación) vs. nombres en créditos (bidireccional). Se excluyen palabras de cabecera (`Nombre`, `Nombres`, etc.).
- La pantalla de revisión muestra avisos y texto sin procesar antes de aceptar.
