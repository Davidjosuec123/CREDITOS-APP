# Credits Studio - Reglas de Negocio y Categorización

**Fuente de verdad.** Estas reglas definen cómo `parseParagraph()` interpreta los párrafos y cómo `agruparCreditos()` agrupa los créditos para renderizado. El servidor (`/api/ai-parse-batch`) usa la misma función `agruparCreditos()`.

## 1. Categorías reconocidas

| Categoría | Comportamiento |
|-----------|----------------|
| Padres (Madre, Padre, Papá, Mamá) | Un video por cada entrada (pareja unida con "y" = una entrada) |
| Abuelos (Abuelo, Abuela, Abuelos) | Un video por cada entrada |
| Quinceañera / Quinceañero | Un video individual |
| Chambelanes, Damas, Corte de Honor, "Damas y Chambelanes" | Ver regla 2 |
| Padrinos / Madrinas (incl. "de Honor") | Ver regla 3 |
| Función específica (corona, anillos, regalo sorpresa, arras, etc.) | Ver regla 4 |
| Otras categorías | Un video por persona |

### 1.1 Prefijos de cabecera
Se aceptan prefijos antes de la categoría: `Nombre de`, `Nombres de`, `Lista de`, etc.
Ej: `Nombre de padres:`, `Nombres de padrinos:`, `Nombre de Damas y Chambelanes:`.

### 1.2 Separadores de nombres
- **Salto de línea** y **coma** → separan entradas (una por línea = una entrada).
- **`y` / `e`** → UNEN (pareja o van juntos): `Juan y Celia` = una sola entrada.
- **`&`** → UNEN igual que `y` y se conserva en el nombre: `Aracely & Mauricio`.
- En padres/abuelos: `Jessica y Guillermo Barcenas` = una entrada (pareja); `María García, José López` = dos entradas.

## 2. Corte de Honor / Chambelanes / Damas de Honor

**Condición A**: Más de 4 nombres Y tienen apellido
- Dividir en **grupos equilibrados** de máximo 4 personas por video.
- Ejemplo: 5 nombres con apellido → 2 videos (**3 + 2**).
- Ejemplo: 8 nombres con apellido → 2 videos (**4 + 4**).
- Ejemplo: 9 nombres con apellido → 3 videos (**3 + 3 + 3**).
- Ejemplo: 15 nombres con apellido → 4 videos equilibrados (ninguno con 1 sola persona).

**Condición B**: Solo nombres (sin apellido)
- Agrupar todos en un solo campo `name` separados por comas.
- Un solo video para todos (sin tope de 4).

**Condición C**: Mezcla (algunos con apellido, otros sin)
- Se emite un aviso `mezcla_apellido`.
- **Decisión (David, opción B)**: cada nombre genera su propio video individual (con su `hasSurname` correspondiente).

## 3. Padrinos / Madrinas

**Condición A**: Más de 4 nombres Y tienen apellido (sin función específica)
- Dividir en grupos equilibrados de máximo 4 personas por video.

**Condición B**: Solo nombres (sin apellido, sin función)
- Agrupar todos en un solo campo `name` separados por comas.

**Condición C**: Función específica incluida (padrino de corona, madrina de anillos, etc.)
- ≤4 personas → cada una genera su propio video individual.
- >4 personas con función → grupos equilibrados de máximo 4 conservando la función.
- La función se guarda en el campo **`role`** (ej. `corona`, `anillos`, `biblia`).
- El campo `relationship` queda **limpio** (ej. `Padrinos`), sin sufijos.
- Ejemplo: "Carlos Ruiz" con función "corona" → `name: "Carlos Ruiz"`, `relationship: "Padrinos"`, `role: "corona"`.

## 4. Detección de función específica

Palabras clave que activan `role` en padrinos/madrinas (ver `src/config/funciones.ts`):
- corona
- regalo sorpresa
- anillos
- arras
- bibli → biblia
- velas
- cojín / cojin
- lazo, ramo, brindis, pastel, recuerdos, velación

## 5. Nombres con vs sin apellido

- **Con apellido**: alguna parte del nombre tiene 2+ palabras (ej. "María García", "Mayra y Salvador Boyzo" → "Salvador Boyzo").
- **Sin apellido**: todas las partes son de una palabra (ej. "María", "Aracely & Mauricio", "Juan y Celia").
- Los conectores `y`, `e`, `&` no cuentan como palabra de apellido.

Esta detección determina si se divide en grupos o se agrupan por coma.

## 6. Duración de videos

- Mínima: 4 segundos.
- Máxima: 8 segundos.
- Por defecto: 5 segundos.
- Cuando se dividen en grupos (más de 4 con apellido), cada grupo dura 5 segundos.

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

- **Nunca se descarta un nombre en silencio**: todo texto no reconocido va a `unparsed`; todo dudoso va a `warnings` (`nombre_omitido`, `nombre_inventado`, `categoria_desconocida`, `mezcla_apellido`, `fallo_ia`).
- Verificación cruzada: tokens con mayúscula del párrafo (por línea, cortando en puntuación) vs. nombres en créditos (bidireccional). Se excluyen palabras de cabecera (`Nombre`, `Nombres`, etc.).
- La pantalla de revisión muestra avisos y texto sin procesar antes de aceptar.
