# Catálogo de pantallas — Gymbrosaurio MVP

> Inventario completo: nombre, propósito, elementos, estados vacíos/de error y wireframe ASCII. Navegación: bottom tabs (Plantillas · Historial · Estadísticas · Ajustes). Sesión activa y modales a pantalla completa fuera de tabs.
>
> Convenciones: `[txt]` botón, `<‹` back, `···` overflow, `─` divisor, `(·)` FAB. Los wireframes priorizan estructura y zonas táctiles, no pixel-perfect.

---

## Mapa de navegación

```
Tabs:  Plantillas | Historial | Estadísticas | Ajustes
Plantillas  → Detalle → Iniciar sesión (fullscreen)
            → Editor → Catálogo (bottom sheet) → Configurar (push)
Historial   → Detalle sesión (push)
Estadísticas→ Progresión por ejercicio (push)
Sesión activa → Resumen post-sesión (al terminar)
App abierta con sesión sin endedAt → Modal "Reanudar" (X-01)
```
---

## P-01 · Lista de plantillas (Home)

**Propósito**: elegir plantilla o crear una nueva.

**Elementos**: header "Plantillas" + `+ Nueva`; cards (nombre, nº ejercicios, último uso); FAB "▶ Empezar última".

**Empty state**: "Aún no tienes plantillas. Crea tu primera rutina." + CTA `primary` "Nueva plantilla".
**Error**: lectura fallida → toast `error` + "Reintentar" inline.

```
══ Plantillas                            [+] ══
  ╭───────────────────────────╮
  │ Empuje   6 ejer.  hace 3d │
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ Pierna   4 ejer.  hace 7d │
  ╰───────────────────────────╯
                          (·) ╭ Empezar última ╮
  ─ Plantillas #  Historial  Estadísticas ─
```

---

## P-02 · Detalle / vista de plantilla

**Propósito**: previsualizar plantilla antes de lanzarla; editar, duplicar o borrar.

**Elementos**: header `<‹ Nombre` + `···`; lista (ejercicio, series×reps, peso, descanso); `ghost` "+ Añadir ejercicio"; footer fijo `[Duplicar] [Borrar] [Iniciar sesión]`.

**Error**: cambios sin guardar al pulsar back → bottom sheet "Tienes cambios sin guardar · Descartar · Guardar".

```
══ <‹  Empuje                          ··· ══
  ╭───────────────────────────╮
  │ ⋮ Press banca plano   ›   │
  │   4×8 · 60 kg · 90 s       │
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ ⋮ Aperturas           ›   │
  │   3×12 · 14 kg · 60 s     │
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ ⋮ Fondos              ›   │
  │   3×fallo · 0 kg · 90 s   │
  ╰───────────────────────────╯
  [ + Añadir ejercicio ]
  [Duplicar] [Borrar] [Iniciar sesión]
```

---

## P-03 · Editor de plantilla

**Propósito**: alta o edición completa de plantilla.

**Elementos**: input nombre con label flotante; lista reordenable (drag-handle ⋮); cada fila expandible; `ghost` "+ Añadir ejercicio" (abre P-04); CTA `primary` "Guardar plantilla".

**Empty state** (sin ejercicios): "Añade tu primer ejercicio" a pantalla completa con CTA.
**Error**: nombre vacío → "El nombre es obligatorio" en `danger` bajo el input.

```
══ <‹  Nueva plantilla                  ✓ ══
  Nombre
  [ Empuje                       ]
  ────────────────────────────────
  ╭───────────────────────────╮
  │ ⋮ Press banca plano  ›  ✕  │
  │   4 series · 8 reps · 60 kg│
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ ⋮ Aperturas          ›  ✕  │
  │   3 series · 12 reps · 14 kg│
  ╰───────────────────────────╯
  [ + Añadir ejercicio ]
  ────────────────────────────────
  [      Guardar plantilla      ]
```

---

## P-04 · Catálogo de ejercicios + Crear ejercicio

**Propósito**: seleccionar existente o crear uno nuevo.

**Elementos**: input búsqueda con ✕; chips filtro (Pecho · Espalda · Pierna · Hombro · Brazo · Core); lista con nombre + grupo + badge "máq."; FAB (+) abre bottom sheet "Nuevo ejercicio": input nombre, input "máquina/nota", chips multiselección, `[Cancelar] [Guardar]`.

**Empty state** (sin resultados): "Ningún ejercicio coincide con «…»."
**Error**: nombre duplicado → toast "Ya existe un ejercicio con ese nombre" + foco en campo.

```
══ <‹  Añadir ejercicio                × ══
  [ 🔍 Buscar...                  ✕ ]
  [Pecho*] [Espalda] [Pierna] [Hombro]
  ────────────────────────────────
  ╭───────────────────────────╮
  │ Press banca plano  [máq.]  │
  │ Pecho                       │
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ Aperturas con mancuernas    │
  │ Pecho                       │
  ╰───────────────────────────╯
                              (+)
```

---

## P-05 · Configurar ejercicio (series/reps/peso/descanso)

**Propósito**: definir configuración de un ejercicio en la plantilla.

**Elementos**: toggle "Modo repeticiones" / "Modo tiempo"; stepper series (1–10); stepper reps (1–30) o segundos (10–300); stepper peso (0–500 kg/lb); stepper descanso (0–600 s) con presets [30] [60] [90] [120] [180]; preview "X × Y · Z kg · W s".

**Error**: peso > 500 → "Peso máximo 500". Descanso 0 → label "sin descanso".

```
══ <‹  Press banca plano               ✓ ══
  Modo: ( ) Repeticiones ( ) Tiempo
  ────────────────────────────────
  Series       (−) 4 (+)
  Repeticiones (−) 8 (+)
  Peso (kg)    (−) 60.0 (+)
  Descanso (s) (−) 90 (+)
    [30] [60*] [90] [120] [180]
  ────────────────────────────────
  4 × 8 reps · 60.0 kg · 90 s descanso
```

---

## S-01 · Sesión activa *(prioridad del MVP)*

**Propósito**: ejecutar la sesión con una mano. Cronómetro de descanso es el centro de atención.

**Fase TRABAJO**: nombre ejercicio, "Serie 2 / 4", objetivo; card editable [− peso +] [− reps +]; `destructive` "✕ Fallar" y `primary` "✓ Completar"; `···` con "Terminar antes" y "Añadir ejercicio".

**Fase DESCANSO**: fondo `accentSoft`; cronómetro `display` 00:47; "Siguiente: Aperturas · 3×12 · 14 kg"; `ghost` "Saltar"; al llegar a 0 → vibración doble + tono corto + paso a LISTO.

**Fase LISTO**: "✓ Listo" + `primary` "Empezar siguiente" (auto a TRABAJO en 3 s).

**Error**: persistencia fallida → toast `error` con reintento; la sesión no se bloquea.

```
FASE TRABAJO:
══ Empuje · ej. 2/3                   ··· ══
  Press banca plano
  Serie 2 / 4  · objetivo 8 reps
  Peso objetivo: 60.0 kg
  ╭───────────────────────────╮
  │ 60.0 kg [−]   8 reps [+]  │  ← editables
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │      ✕  FALLAR  SERIE      │  ← destructive
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │      ✓  COMPLETAR  SERIE   │  ← primary
  ╰───────────────────────────╯

FASE DESCANSO:
══ Descanso                  [Saltar] ══
          ╔═════════════╗
          ║   00 : 47   ║  ← display
          ╚═════════════╝
  Siguiente: Aperturas · 3×12 · 14 kg
```

---

## S-02 · Resumen post-sesión

**Propósito**: confirmar cierre, mostrar totales, ofrecer repetir.

**Elementos**: "¡Sesión completada!" + duración total; tarjeta resumen (volumen, series hechas/falladas, descanso total); lista compacta por ejercicio con ✓/✕ por serie; `[Repetir]` `secondary` y `[Guardar y volver]` `primary`.

**Error**: persistencia fallida → toast 8 s + reintento; sesión no se pierde en memoria.

```
══ <‹  Empuje · mar 3 18:42       Cerrar ══
      ¡Sesión completada! 🦖
      Duración  42:18
  ╭───────────────────────────╮
  │ Volumen total    4 320 kg  │
  │ Series hechas    14 / 16   │
  │ Series falladas   2        │
  │ Descanso total   18:30     │
  ╰───────────────────────────╯
  ────────────────────────────────
  Press banca plano
    1 60.0×8 ✓  2 60.0×8 ✓
    3 60.0×6 ✓  4 60.0×5 ✕
  Aperturas
    1 14.0×12 ✓ 2 14.0×10 ✓ 3 14.0×8 ✕
  ────────────────────────────────
  [Repetir]       [Guardar y volver]
```

---

## H-01 · Historial (lista por fecha)

**Propósito**: revisar sesiones pasadas y abrir detalle.

**Elementos**: agrupación por mes ("Este mes", "Enero 2026"); cards (plantilla, duración, volumen, ratio ✓/✕, fecha+hora); búsqueda colapsable.

**Empty state**: "Tu primera sesión te espera." + CTA a P-01.
**Error**: lectura fallida → toast + botón reintentar inline.

```
══ Historial                       [🔍] ══
  Este mes
  ╭───────────────────────────╮
  │ Empuje   42:18  4 320 kg ›│
  │ 14/16 series · mar 3 18:42│
  ╰───────────────────────────╯
  ╭───────────────────────────╮
  │ Pierna   55:02  6 100 kg ›│
  │ 18/18 series · lun 1 19:10│
  ╰───────────────────────────╯
  Enero 2026
  ╭───────────────────────────╮
  │ Tirón    38:40  3 280 kg ›│
  │ 12/12 series · sáb 27 10:30│
  ╰───────────────────────────╯
  ─ Plantillas  Historial #  Estadísticas ─
```

---

## H-02 · Detalle de sesión pasada

**Propósito**: desglose completo de una sesión; responder "qué hice tal día".

**Elementos**: header con fecha y plantilla + duración + volumen total; lista expandible por ejercicio (peso×reps ✓/✕); volumen por ejercicio al final; `[Repetir esta sesión]` `secondary` y `[Eliminar]` `destructive` (con confirmación).

**Error**: id inexistente (deep link) → redirige a H-01 + toast.

```
══ <‹  Sesión · mar 3, 18:42         ··· ══
  Empuje · 42:18 · Vol: 4 320 kg
  ────────────────────────────────
  Press banca plano          1 920 kg
    1  60.0 × 8   ✓
    2  60.0 × 8   ✓
    3  60.0 × 6   ✓
    4  60.0 × 5   ✕  fallada
  Aperturas                  2 400 kg
    1  14.0 × 12  ✓
    2  14.0 × 10  ✓
    3  14.0 × 8   ✕  fallada
  ────────────────────────────────
  [Repetir esta sesión]  [Eliminar]
```

---

## E-01 · Estadísticas

**Propósito**: visión global de progreso y entrada a progresión por ejercicio.

**Elementos**: selector rango `[1M|3M*|1A]`; gráfico de barras "Volumen semanal" (8–12 barras); total últimas 4 semanas; tarjeta "Mejor marca estimada" (top 1RM por ejercicio); lista tocable → E-02.

**Empty state**: "Sin datos todavía. Empieza tu primera sesión." + CTA a P-01.
**Error**: cálculo fallido → toast + fallback a tabla numérica.

```
══ Estadísticas             [1M|3M|1A] ══
  Volumen semanal (kg)
  ▆ ▆ █ ▆ ▇ ▆ █ ▆ ▆ ▆ ▇ ▆
  Sem 1 2 3 4 5 6 7 8 9 10 11 12
  Total 4 sem: 16 800 kg
  ────────────────────────────────
  Mejor marca estimada
  ╭───────────────────────────╮
  │ Press banca    72.5 kg  › │
  │ Sentadilla     95.0 kg  › │
  │ Peso muerto    110 kg   › │
  ╰───────────────────────────╯
  Toca un ejercicio para ver la progresión
  ─ Plantillas  Historial  Estadísticas # ─
```

---

## E-02 · Progresión de un ejercicio

**Propósito**: evolución de un ejercicio en peso máximo o volumen a lo largo del tiempo.

**Elementos**: toggle "Peso máx." / "Volumen total"; gráfico de líneas con puntos por sesión; tabla últimas 5 sesiones (fecha · peso × reps · ✓/✕); `[← Volver a estadísticas]` `secondary`.

**Empty state**: "Aún no hay registros de este ejercicio."
**Error**: gráfico no renderiza → fallback a tabla numérica (sin mensaje).

```
══ <‹  Press banca plano ══
  Ver: ( Peso máx* ) ( Volumen )
  ────────────────────────────────
  kg
  65 ┤               ●
  60 ┤        ●─●─●     ●─●
  55 ┤  ●─●
  50 ┤
     └────────────────────────────
       sep   oct   nov   dic   ene
  ────────────────────────────────
  Últimas sesiones
    03 mar   60.0 × 8   ✓
    01 mar   60.0 × 8   ✓
    27 feb   60.0 × 6   ✓
  ────────────────────────────────
  [← Volver a estadísticas]
```

---

## A-01 · Ajustes

**Propósito**: preferencias globales mínimas.

**Elementos**: "Apariencia" → tema (Sistema / Claro / Oscuro); "Unidades" → kg / lb; "Sesión" → toggles sonido y vibración de descanso; fila "Versión".

**Error**: persistencia fallida → toast; valor se mantiene en memoria hasta cerrar.

```
══ <‹  Ajustes ══
  Apariencia
    Tema
    ( Sistema ) ( Claro ) ( Oscuro* )
  ────────────────────────────────
  Unidades
    Peso
    ( kg* )      ( lb )
  ────────────────────────────────
  Sesión
    Sonido fin de descanso   [ ✓ ]
    Vibración                [ ✓ ]
  ────────────────────────────────
  Versión
    0.1.0 (MVP)
```

---

## X-01 · Reanudar sesión interrumpida (modal)

**Propósito**: al abrir la app con sesión activa sin `endedAt`, ofrecer reanudar o descartar.

**Elementos**: bottom sheet con 🦖 + "Sesión en curso"; progreso (plantilla · series hechas/total · tiempo); `primary` "Reanudar" y `destructive` "Descartar sesión". Si la sesión está corrupta, "Reanudar" se sustituye por "Archivar sesión".

```
              ┌─────────────────────┐
              │ 🦖 Sesión en curso  │
              │ Empuje · 12 / 16    │
              │ hace 14 min         │
              │                     │
              │  [   Reanudar   ]   │
              │  [  Descartar   ]   │
              └─────────────────────┘
```

---

## Resumen de pantallas

| Cód | Pantalla | Tipo | Navegación de entrada |
|-----|----------|------|------------------------|
| P-01 | Lista de plantillas | Tab | Cold start |
| P-02 | Detalle de plantilla | Push | Tap card en P-01 |
| P-03 | Editor de plantilla | Push | "Editar" en P-02 / "+ Nueva" en P-01 |
| P-04 | Catálogo + crear ejercicio | Bottom sheet | "+ Añadir ejercicio" en P-03 |
| P-05 | Configurar ejercicio | Push | Tap ejercicio en P-03 |
| S-01 | Sesión activa | Fullscreen | "Iniciar sesión" en P-02 |
| S-02 | Resumen post-sesión | Push | Al cerrar S-01 |
| H-01 | Historial | Tab | Tab |
| H-02 | Detalle de sesión | Push | Tap en H-01 |
| E-01 | Estadísticas | Tab | Tab |
| E-02 | Progresión ejercicio | Push | Tap ejercicio en E-01 |
| A-01 | Ajustes | Modal stack | ⚙ en header de P-01 |
| X-01 | Reanudar sesión | Bottom sheet | Al abrir app con sesión activa |
