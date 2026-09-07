# Design System — Gymbrosaurio

> Tokens y componentes base del MVP. Contexto de uso: en el gym, con una mano, entre series, pantalla sucia o con guantes. Principios: **objetivos táctiles grandes**, **contraste AA siempre**, **mínimo typing**, **feedback háptico/sonoro en el cronómetro**.

## 1. Principios de diseño

| # | Principio | Implicación práctica |
|---|-----------|----------------------|
| P1 | Usable con una mano y bajo fatiga | Zonas de acción en el tercio inferior de la pantalla; botones ≥ 48 px de alto |
| P2 | Legible en luz variable y de reojo | Texto principal ≥ 4.5:1 sobre fondo; textos grandes ≥ 3:1 |
| P3 | Tolerante a errores (sudor, toques accidentales) | Acciones destructivas con confirmación; nada crítico a un solo tap junto al cronómetro |
| P4 | Feedback inmediato | Vibración + sonido al terminar descanso; estados pressed visibles en todos los controles |
| P5 | Español como idioma de UI | Todos los textos de interfaz en español, sin anglicismos innecesarios |

## 2. Colores

Marca base: verde prehistórico (`jade`) como color de acción. Todos los pares texto/fondo cumplen **AA ≥ 4.5:1** (texto grande ≥ 3:1), verificados con la calculadora de contraste WCAG.

### 2.1 Tema claro

| Token | Hex | Uso | Contraste vs. fondo |
|-------|-----|-----|---------------------|
| `color.bg` | `#FAFAF7` | Fondo de pantalla | — |
| `color.surface` | `#FFFFFF` | Cards, sheets, inputs | — |
| `color.onBg` | `#1A1C1A` | Texto principal | 15.4:1 ✅ |
| `color.onBgMuted` | `#52565B` | Texto secundario | 7.0:1 ✅ |
| `color.onBgFaint` | `#6B7280` | Hints, timestamps | 5.0:1 ✅ |
| `color.primary` | `#1B7A4A` | Botones primarios, progreso | — |
| `color.onPrimary` | `#FFFFFF` | Texto sobre primario | 5.1:1 ✅ |
| `color.primarySoft` | `#D9F0E3` | Fondos suaves de primario (chips activos) | — |
| `color.onPrimarySoft` | `#0F5433` | Texto sobre primarySoft | 7.8:1 ✅ |
| `color.danger` | `#B3261E` | Botón fallar, borrar | — |
| `color.onDanger` | `#FFFFFF` | Texto sobre danger | 6.8:1 ✅ |
| `color.dangerSoft` | `#FBE9E7` | Fondo suave destructivo | — |
| `color.onDangerSoft` | `#8C1D18` | Texto sobre dangerSoft | 7.0:1 ✅ |
| `color.accent` | `#B45309` | Descanso, avisos (ámbar oscuro) | — |
| `color.onAccent` | `#FFFFFF` | Texto sobre accent | 4.9:1 ✅ |
| `color.accentSoft` | `#FFF3E0` | Fondo de bloque de descanso | — |
| `color.onAccentSoft` | `#7C3E00` | Texto sobre accentSoft | 7.2:1 ✅ |
| `color.outline` | `#D5D9D5` | Bordes de input, divisores | — |
| `color.skeleton` | `#E5E7E3` | Placeholders de carga | — |

### 2.2 Tema oscuro

| Token | Hex | Uso | Contraste vs. fondo |
|-------|-----|-----|---------------------|
| `color.bg` | `#121412` | Fondo de pantalla | — |
| `color.surface` | `#1E211E` | Cards, sheets, inputs | — |
| `color.onBg` | `#F1F3F1` | Texto principal | 14.6:1 ✅ |
| `color.onBgMuted` | `#B9BFC0` | Texto secundario | 8.9:1 ✅ |
| `color.onBgFaint` | `#9AA1A2` | Hints, timestamps | 6.3:1 ✅ |
| `color.primary` | `#4CC38A` | Botones primarios, progreso | — |
| `color.onPrimary` | `#0B2416` | Texto sobre primario | 8.9:1 ✅ |
| `color.primarySoft` | `#1C3527` | Fondos suaves de primario | — |
| `color.onPrimarySoft` | `#9BE0BC` | Texto sobre primarySoft | 9.4:1 ✅ |
| `color.danger` | `#F2B8B5` | Botón fallar, borrar | — |
| `color.onDanger` | `#3B0907` | Texto sobre danger | 9.7:1 ✅ |
| `color.dangerSoft` | `#3A1D1B` | Fondo suave destructivo | — |
| `color.onDangerSoft` | `#F2B8B5` | Texto sobre dangerSoft | 7.5:1 ✅ |
| `color.accent` | `#FFB74D` | Descanso, avisos | — |
| `color.onAccent` | `#2E1A00` | Texto sobre accent | 9.5:1 ✅ |
| `color.accentSoft` | `#33270F` | Fondo de bloque de descanso | — |
| `color.onAccentSoft` | `#FFD9A0` | Texto sobre accentSoft | 9.9:1 ✅ |
| `color.outline` | `#3A3E3A` | Bordes de input, divisores | — |
| `color.skeleton` | `#262926` | Placeholders de carga | — |

**Nota de tema**: en claro los botones son *rellenos oscuros con texto blanco*; en oscuro, *rellenos claros con texto oscuro*. La semántica no cambia, solo la intensidad. Nunca usar color como único portador de información (completada/fallada también se distinguen por icono ✓/✕ y texto).

## 3. Tipografía

Fuente única: **System font** (Roboto en Android, SF Pro en iOS, system-ui en web). Sin fuente custom en el MVP: carga cero, rendering nativo.

| Token | Tamaño | Peso | Uso |
|-------|--------|------|-----|
| `type.display` | 64 / lh 68 | 700 | Cronómetro de descanso en sesión activa |
| `type.h1` | 28 / lh 34 | 700 | Títulos de pantalla |
| `type.h2` | 22 / lh 28 | 600 | Nombres de plantilla, cabecera de bloque |
| `type.h3` | 17 / lh 24 | 600 | Nombres de ejercicio, cabeceras de sección |
| `type.body` | 16 / lh 24 | 400 | Texto general, listas |
| `type.bodyStrong` | 16 / lh 24 | 600 | Énfasis en listas, valores destacados |
| `type.label` | 14 / lh 20 | 500 | Etiquetas de input, chips, tabs |
| `type.caption` | 12 / lh 16 | 400 | Metadatos: fechas, unidades, contador de series |
| `type.numeric` | 20 / lh 28 | 600 | Valores de steppers y editable (tabular-nums) |

Reglas: mínimo legible 12 px; números con variantes tabulares para que no bailen al contar; el cronómetro nunca baja de `display`.

## 4. Espaciado, radios, sombras

| Grupo | Token | Valor | Uso |
|-------|-------|-------|-----|
| Espaciado | `space.1` | 4 px | Ajustes finos, icono-texto |
| Espaciado | `space.2` | 8 px | Entre elementos relacionados |
| Espaciado | `space.3` | 12 px | Padding interno de chips/inputs |
| Espaciado | `space.4` | 16 px | Padding de pantalla y cards (margen lateral estándar) |
| Espaciado | `space.5` | 24 px | Separación entre bloques |
| Espaciado | `space.6` | 32 px | Separación entre secciones |
| Radio | `radius.sm` | 8 px | Chips, inputs |
| Radio | `radius.md` | 12 px | Botones, cards |
| Radio | `radius.lg` | 16 px | Bottom sheet (solo esquinas superiores) |
| Radio | `radius.pill` | 999 px | Chips de filtro, FAB |
| Sombra | `elevation.0` | ninguna | Elementos planos |
| Sombra | `elevation.1` | `0 1px 3px rgba(0,0,0,0.12)` | Cards |
| Sombra | `elevation.2` | `0 4px 12px rgba(0,0,0,0.16)` | Bottom sheet, FAB |
| Sombra | `elevation.3` | `0 8px 24px rgba(0,0,0,0.24)` | Toast |

En tema oscuro las sombras se reducen a la mitad y el contraste lo dan las superficies (`#1E211E` sobre `#121412`). Táctil mínimo global: **48 × 48 px** (44 px es el mínimo legal; 48 es el objetivo). Separación entre objetivos adyacentes ≥ 8 px.

## 5. Componentes base

### 5.1 Botón

| Variante | Estilo | Uso |
|----------|--------|-----|
| `primary` | Relleno `color.primary` + `onPrimary`; alto 52 px, `radius.md` | Acción principal: guardar, empezar sesión, completar serie |
| `secondary` | Fondo `surface` + borde `outline` 1px + texto `onBg`; alto 48 px | Acciones alternativas: cancelar, duplicar, saltar descanso |
| `destructive` | Relleno `color.danger` + `onDanger`; alto 48 px | Borrar plantilla/ejercicio, descartar sesión (siempre con confirmación) |
| `ghost` | Sin fondo ni borde, texto `primary`; alto 44 px | Acciones terciarias en línea: "añadir ejercicio", "ver todo" |

Estado *pressed*: opacidad 0.8 + escala 0.98. Estado *disabled*: opacidad 0.45 (nunca solo gris, mantiene token de color). Ancho: fluido (`flex: 1`) en acciones principales; auto en `ghost`. Máximo **un** `primary` por pantalla.

### 5.2 Card

Superficie `color.surface`, `radius.md`, `elevation.1`, padding `space.4`. Variante `interactive` con *pressed* (elevation.0 + opacity 0.92) para filas de lista. Variante `accent` con borde izquierdo de 4 px (`primary`/`accent`/`danger`) para estados de sesión. Toda la card es táctil cuando navega (objetivo ≥ 48 px de alto).

### 5.3 Input

| Tipo | Composición |
|------|-------------|
| Texto | `surface` + borde `outline`; foco: borde `primary` 2 px + label flotante; alto 48 px |
| Numérico | Igual al texto, `keyboardType="numeric"`, cifras con `numeric` tabular, stepper opcional al lado |
| Búsqueda | Input + icono lupa + botón ✕ para limpiar (táctil 48 px) |

Reglas: label siempre visible arriba (no solo placeholder: con sudor/guantes el placeholder desaparece y el usuario pierde contexto); error en `danger` bajo el campo con texto descriptivo; `returnKeyLabel` específico ("Guardar", "Buscar").

### 5.4 Stepper numérico

Control `[−] valor [+]` para peso, reps, series, descanso. Botones de 48 × 48 px, valor central mínimo 64 px de ancho en `type.numeric`, unidad visible ("kg", "s"). Mantener pulsado = repetición acelerada. Paso configurable (peso 2.5, reps 1, descanso 5/15). Es el control estrella del MVP: sin teclado para ajustes finos.

### 5.5 Chip de etiqueta

Píldora con `label`, radio `pill`, alto 32 px + táctil extendido a 44 px. Estados: `default` (borde `outline`), `selected` (`primarySoft` + `onPrimarySoft`), `filter` (con ✕ para quitar). Usos: grupos musculares, filtros del catálogo, "con máquina"/"libre".

### 5.6 Empty state

Ilustración ASCII/emoji simple (opcional) + título `h3` + descripción `body` en `onBgMuted` + botón `primary` con la acción de salida. Centrado vertical. Textos ya definidos por pantalla en `01-screens.md`.

### 5.7 Toast / Snackbar

Aparece sobre el tab bar (o sobre la barra de acción de sesión), `elevation.3`, `radius.md`, auto-cierra a los 4 s, con acción de texto opcional ("Deshacer"). Tipos: `info` (surface/onBg), `success` (`primarySoft`/`onPrimarySoft`), `error` (`dangerSoft`/`onDangerSoft`, no se auto-cierra antes de 8 s). Uno a la vez; el nuevo reemplaza al anterior.

### 5.8 Bottom sheet

Panel modal desde abajo, `radius.lg` superior, `elevation.2`, asa de arrastre de 32 × 4 px. Usos: crear/editar ejercicio, confirmaciones destructivas, selector de ejercicio para la plantilla. Cierre por ✕ (48 px), backdrop o deslizamiento; **nunca** por click fuera si contiene un formulario sin guardar (pide confirmación). Altura máx. 90 % de pantalla con scroll interno.

### 5.9 Header

Alto 56 px, título `h2` centrado o a la izquierda, zona izquierda: back (chevron ‹, 48 px) o nada en tabs; zona derecha: 1–2 acciones de icono de 48 px. Variante `session`: fondo `accentSoft`, título del bloque actual. En tabs el header se sustituye por pantalla-título `h1` + FAB cuando aplica.

## 6. Accesibilidad

| Regla | Detalle |
|-------|---------|
| Contraste | Todos los pares texto/fondo AA ≥ 4.5:1 (≥ 3:1 para ≥ 24 px bold); valores ya verificados en §2 |
| Áreas táctiles | Mínimo 44 × 44 px, objetivo 48 × 48 px; separación ≥ 8 px entre objetivos |
| Etiquetas | Todo control con `accessibilityLabel` en español ("Completar serie", "Fallar serie", "Saltar descanso") |
| Estado anunciado | Cambios de fase (trabajo/descanso) y fin de descanso se anuncian vía `AccessibilityInfo.announceForAccessibility` |
| Tamaño de texto | Respetar `allowFontScaling` hasta 1.3×; el cronómetro escala sin romper layout (`maxFontSizeMultiplier` en textos no críticos) |
| Color no exclusivo | Completada = ✓ verde; fallada = ✕ rojo + texto; nunca solo color |
| Háptico y sonoro | Fin de descanso: vibración doble + tono corto. La vibración no es el único aviso |
| Motion | Sin animaciones esenciales para entender la app; respetar "reducir movimiento" del sistema |
| Oscuridad | Tema oscuro por defecto según sistema; conmutable en Ajustes |

## 7. Guía rápida de decisión

- ¿Acción principal de la pantalla? → `primary` (una sola).
- ¿Cancelar, ir atrás, alternativa? → `secondary` o `ghost`.
- ¿Borrar o perder datos? → `destructive` + bottom sheet de confirmación.
- ¿Ajustar un número rápido (peso/reps/descanso)? → stepper, no teclado.
- ¿Elegir de una lista fija pequeña? → chip; lista larga → bottom sheet con búsqueda.
- ¿Mensaje efímero de resultado? → toast; ¿error que exige lectura? → toast `error` persistente + foco en el campo.
- ¿Pantalla sin contenido? → empty state con la acción principal, nunca pantalla en blanco.
