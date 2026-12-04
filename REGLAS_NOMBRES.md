# Reglas de Organización de Nombres - Credits Studio

> **Nota:** Este documento conserva las reglas originales de David como referencia histórica.
> La **fuente de verdad** actual es [REGLAS.md](./REGLAS.md) (implementada en `src/lib/parser.ts` y `src/lib/grouping.ts` con tests en `src/lib/__tests__/`).
> Las diferencias se marcan abajo.

## 1. Detección de Personas y Apellidos

El sistema detecta nombres completos (nombre + apellido) cuando una entrada contiene dos o más palabras separadas por espacios. Un nombre solo (una palabra) se trata como nombre sin apellido.

**Ejemplos:**
- `Juan Josefo` → Nombre: Juan Josefo (tiene apellido)
- `María` → Nombre: María (solo nombre)

**Protecciones del parser actual:**
- Tratamientos: `Sr.`, `Sra.`, `Dra.`, etc. se pegan al siguiente apellido (`Dra. López`).
- Compuestos: `María José`, `Juan Carlos`, etc. se mantienen como un solo nombre.
- Separadores de **entrada**: coma y salto de línea.
- Unidores de **pareja**: `y`, `e`, `&` (se conservan en el nombre: `Aracely & Mauricio`).

## 2. Categorías y Relaciones

El campo `relationship` (parentesco/categoría) determina cómo se agrupan los créditos.

### 2.1 Padrinos y Madrinas de Cosas Específicas

Cuando la relación contiene "padrino de" o "madrina de" seguido de una cosa (biblia, corona, arras, etc.), **cada persona genera su propio video individual** (si son ≤4; si son >4 se agrupan en grupos equilibrados conservando la función).

**Diferencia con la implementación actual:** la función se guarda en el campo `role` (no como sufijo en `relationship` ni en `name`).
- `name: "Carlos Ruiz"`, `relationship: "Padrinos"`, `role: "biblia"`

### 2.2 Chambelanes y Damas (Corte de Honor)

Cuando la relación es "chambelán", "chambelanes", "dama", "damas" o "corte de honor":

- **Con apellidos (2+ palabras) y >4:** grupos equilibrados de máximo 4 por video.
- **Sin apellidos (1 palabra):** todos agrupados separados por comas en un solo video (sin tope).
- **≤4 con apellido:** un solo video con todos separados por coma.

**Diferencia con la implementación actual:** la regla original decía "individual por persona con apellido" y "máximo 8 por video". La regla vigente es **máximo 4** y agrupación por coma (ver REGLAS.md §2).

## 3. Duración de Videos

- **Mínima:** 4 segundos
- **Máxima:** 8 segundos
- **Por defecto:** 5 segundos

## 4. Fuente Tipográfica

- **Nombre:** Trajan Pro, regular, tamaño grande
- **Relación/Categoría:** Lato (itálica en XV, regular en Boda)

**Diferencia:** la nota original decía Lato para todo; la implementación usa Trajan Pro para nombres (ver REGLAS.md §7).

## 5. Ejemplos de Entrada y Salida

### Entrada A:
```
corte de honor Juan Josefo, María Antonieta, Carlos Ruiz, Elena Torres
```

**Salida:** 1 video con los 4 nombres separados por coma (≤4 con apellido → un solo video).

### Entrada B:
```
padrino de biblia Carlos Ruiz; madrina de corona Elena Torres; padrino de arras Juan Perez
```

**Salida:** 3 videos individuales (`role: biblia`, `role: corona`, `role: arras`).

### Entrada C:
```
chambelanes Juan, Pedro, Carlos, Luis, Ana, María, Sofía, Lucía, Elena, Marta
```

**Salida:** 1 video con los 10 nombres separados por coma (sin apellido → sin tope).

## 6. Prioridad de Reglas

1. Si la relación contiene función de padrino/madrina → `role` + video individual (o grupos si >4).
2. Padres/Abuelos → un video por entrada (pareja con `y` = una entrada).
3. Corte/chambelanes/damas con apellido y >4 → grupos equilibrados de máximo 4.
4. Corte/chambelanes/damas sin apellido → agrupar separados por comas.
5. Mezcla con/sin apellido → aviso `mezcla_apellido` + cada nombre en su propio video individual.
