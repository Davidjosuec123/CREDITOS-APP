# Credits Studio - Funcionalidad

Credits Studio es una aplicación local (desktop) para generar créditos animados en video para eventos tipo Quinceañera (XV) y Bodas. Está construida con React + Vite (frontend), Remotion (renderizado de video), Node.js + Express (servidor de render) y un parser determinista con fallback a IA (Ollama u otros proveedores).

## Características principales

### 1. Gestión de eventos
- Crear eventos de tipo XV o Boda.
- Listar proyectos guardados (JSON).
- Abrir proyectos existentes desde archivo JSON.
- Guardar proyectos (localStorage o descarga de JSON).

### 2. Créditos (parser local + IA + revisión + edición manual)
- Agregar créditos uno por uno (nombre, categoría/título, plantilla, duración, `role`, `hasSurname`).
- Agregar créditos pegando un párrafo completo:
  1. **Parser determinista local** (`parseParagraph`) reconoce categorías, separa nombres (coma, "y", tratamientos, compuestos) y verifica que no se inventen ni omitan nombres.
  2. **Pantalla de revisión** (`ReviewScreen`): créditos propuestos editables, avisos (`warnings`) y texto sin procesar (`unparsed`). Ningún nombre se descarta en silencio.
  3. **Fallback a IA** solo si el parser local no reconoció nada, o si se pulsa "Reintentar con IA" sobre el texto restante.
- Soporta múltiples proveedores de IA: Ollama (local, gratis), DeepSeek, Groq, Gemini, OpenAI, Claude.
- La configuración del proveedor y API key se guarda en `localStorage`.
- Barra de progreso animada mientras la IA procesa.

### 3. Categorías y reglas de agrupación (según David — detalle en REGLAS.md)
- **Cabeceras**: acepta prefijos `Nombre de` / `Nombres de` / `Lista de`.
- **Separadores**: salto de línea y coma = entradas separadas; `y`/`e`/`&` = unen pareja en una sola entrada (`Aracely & Mauricio` se conserva con `&`).
- **Padres / Abuelos**: un video por entrada (pareja con `y` = una entrada; separados por coma = entradas individuales).
- **Quinceañera / Quinceañero**: un video individual.
- **Chambelanes / Damas / Corte / "Damas y Chambelanes"**:
  - Más de 4 nombres con apellido → grupos equilibrados de máximo 4 por video (5 → 3+2, 8 → 4+4, 9 → 3+3+3, 15 → 4 videos).
  - Solo nombres (sin apellido) → todos juntos separados por comas en un solo video.
  - Mezcla con/sin apellido → aviso `mezcla_apellido` y **cada nombre en su propio video individual**.
- **Padrinos** (incl. "Padrinos de Honor" como categoría separada):
  - Sin función: mismas reglas que corte (>4 con apellido → grupos de 4; sin apellido → todos juntos).
  - Con función específica (corona, anillos, arras, biblia, etc.) → video individual por persona; la función se guarda en el campo `role` (`relationship` queda limpio: `Padrinos`).
  - Si son >4 con función → grupos equilibrados conservando `role`.
- **Otras categorías**: un video por persona.
- Duración: 4–8 s (por defecto 5 s).

### 4. Animación y diseño
- **Nombre**: fuente Trajan Pro, tamaño grande, animación de escala con ease-in/ease-out.
- **Categoría/Título**: fuente Lato (itálica en XV, regular en Boda).
- Duración de videos: entre 4 y 8 segundos.
- Alpha channel (ProRes 4444 con transparencia) para superponer sobre otros videos.

### 5. Exportación de video
- Botón "Exportar todos los créditos (video)" renderiza cada crédito como un archivo `.mov` separado.
- Los archivos se nombran con el nombre de la categoría (ej. `corte-de-honor.mov`, `padrino-de-biblia.mov`), no con números.
- Si hay categorías repetidas, se agregan sufijos (`corte-de-honor-2.mov`).
- Cada crédito exportado muestra su ruta de archivo y un botón **"Ver en Finder"** para abrir la carpeta del archivo.
- Carpeta de salida: `output/<nombre-del-evento>/`.
- Candado de render: solo un export a la vez (el servidor responde 409 si ya hay uno en curso).

### 6. Requisitos del sistema
- Node.js + npm.
- Ollama corriendo en `http://127.0.0.1:11434` (solo si usas IA local).
- ffmpeg y ffprobe instalados en el sistema.
- Fuente Trajan Pro instalada (para nombres en video).

## Cómo se usa (flujo diario)
1. Doble-clic en `start.command` (Mac) o `start.bat` (Windows) → levanta servidor de render + app + abre navegador.
2. Crear un evento (XV o Boda).
3. Pegar el párrafo con los créditos → **Revisar** la pantalla de revisión (avisos + texto sin procesar) → Aceptar.
4. Editar créditos si hace falta (nombre, categoría, `role`, plantilla, duración).
5. "Exportar todos los créditos (video)" → se generan los `.mov` en la carpeta de salida.
6. Hacer clic en "Ver en Finder" junto a cada archivo para ubicarlo.
