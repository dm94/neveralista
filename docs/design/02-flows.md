# Flujos principales — Gymbrosaurio MVP

> Diagramas de pasos numerados con decisiones (◆). Referencias a pantallas de `01-screens.md` (P-01…X-01). La sesión activa (S-01) es el flujo crítico: está diseñado para uso con una mano, bajo fatiga y con interrupciones frecuentes (el sistema puede matar la app en cualquier momento).

---

## 1. Crear plantilla desde cero

```
1. Usuario pulsa "+ Nueva" en P-01 (lista de plantillas)
2. Se abre P-03 (editor) con nombre vacío y lista de ejercicios vacía
3. Usuario teclea nombre de plantilla
      ◆ ¿Toca "+ Añadir ejercicio"?
        ├── No → 10
        └── Sí → 4
4. Se abre P-04 (catálogo, bottom sheet)
5. Usuario busca o filtra por grupo muscular
      ◆ ¿El ejercicio existe?
        ├── Sí → tap → 7
        └── No → pulsa FAB (+) → bottom sheet "Nuevo ejercicio"
                 → nombre + máquina/nota + grupos musculares → Guardar → 7
6.      ◆ ¿Nombre duplicado? → toast "Ya existe" + foco en campo → volver a 6
7. Ejercicio añadido a la lista de P-03 (orden por defecto: al final)
8. Usuario tapa el ejercicio → P-05 (configurar)
9. Usuario define series/reps (o tiempo), peso, descanso → ✓
      → vuelve a P-03 con la fila actualizada → 3
10. ◆ ¿Nombre válido y ≥ 1 ejercicio?
      ├── No → mensaje bajo el campo ("El nombre es obligatorio") → 3
      └── Sí → pulsa "Guardar plantilla"
11. Persistencia local → vuelve a P-01 con la nueva card
      ◆ ¿Fallo de guardado? → toast error + reintento; no se pierde el borrador
```

---

## 2. Duplicar plantilla

```
1. Usuario abre P-02 (detalle de plantilla)
2. Pulsa "Duplicar" (footer)
3. Sistema copia: nombre + " (copia)", ejercicios y configuración completa
4. Persistencia → toast success "Plantilla duplicada"
5. Navega a la copia (P-02 de la nueva plantilla) para editarla
      ◆ ¿Fallo de guardado? → toast error; se queda en la original
```

---

## 3. Ejecutar sesión completa

### 3.1 Inicio

```
1. Usuario abre P-02 y pulsa "Iniciar sesión"
2. Snapshot de plantilla → se crea Session (sin endedAt) → pantalla completa S-01
3. Estado TRABAJO: primer ejercicio, "Serie 1 / N", sin cronómetro aún
```

### 3.2 Bucle serie → descanso

```
4. Usuario ajusta peso y reps reales con steppers (opcional; por defecto: objetivo)
5. ◆ ¿Serie exitosa?
     ├── Sí → pulsa "✓ COMPLETAR SERIE" → guardar PerformedSet(completed=true) → 6
     └── No → pulsa "✕ FALLAR SERIE"  → guardar PerformedSet(completed=false) → 6
6. ◆ ¿Es la última serie del ejercicio?
     ├── Sí → pasa al siguiente ejercicio → estado TRABAJO → 4
     │        ◆ ¿Era el último ejercicio? → 3.3 (fin de sesión)
     └── No → estado DESCANSO: cronómetro cuenta atrás desde restSeconds → 7
7. Durante el descanso:
     - Botón "Saltar descanso" visible siempre
     - "Siguiente: <ejercicio · series×reps · peso>" visible
     - Al llegar a 0: vibración doble + tono corto → estado LISTO
8. Estado LISTO: "Empezar siguiente" (o auto-transición a TRABAJO a los 3 s)
```

### 3.3 Fin

```
9. Última serie registrada → S-02 (resumen post-sesión)
10. Sesión mostrada: duración, volumen, series ✓/✕, descanso total
11. Usuario pulsa "Guardar y volver" → Session.endedAt fijado → H-01
      ◆ ¿Pulsa "Repetir sesión"? → guarda igualmente y relanza S-01 con la plantilla
```

### 3.4 Decisiones de interrupción

**◆ Fallar una serie**
```
- Pulsa "✕ FALLAR SERIE" → se registra completed=false con las reps hechas
- El descanso corre igual (mismo restSeconds)
- No penaliza ni bloquea: la siguiente serie arranca igual
- En el resumen e historial se marca con ✕ rojo
```

**◆ Saltar descanso**
```
- Pulsa "Saltar descanso" (visible en fase DESCANSO y en LISTO)
- El cronómetro se detiene; NO suena ni vibra después
- Transición inmediata a TRABAJO de la serie pendiente
- El tiempo de descanso efectivo queda registrado (para estadísticas futuras)
```

**◆ Terminar antes**
```
1. Pulsa "···" en S-01 → "Terminar antes"
2. Bottom sheet de confirmación: "¿Terminar la sesión?"
   - Muestra progreso actual: "Llevas 12 de 16 series"
3. ◆ ¿Confirma?
     ├── Sí → S-02 con las series hechas hasta el momento
     │        → "Guardar y volver" persiste la sesión parcial como completada
     └── No → vuelve a S-01 sin perder nada
4. Alternativa en el menú: "Descartar sesión" (destructive + confirmación)
   → NO se guarda nada y se vuelve a P-01
```

**◆ Cerrar la app a mitad de sesión**
```
1. La sesión se persiste en cada transición (serie completada/fallada,
   cambio de ejercicio). El cronómetro usa timestamps (Date.now()),
   nunca ticks: si el sistema pausa el proceso, el tiempo no deriva.
2. Casos:
   a) App en background unos minutos → al volver, el descanso se recalcula
      por timestamp; si ya venció, suena/vibra en cuanto la app vuelve
      (limitación MVP: sin notificaciones en background).
   b) App cerrada/muerta → al reabrir, X-01 (modal):
        "🦖 Sesión en curso · Empuje · 12/16 · hace 14 min"
        [Reanudar]  → restaura S-01 exactamente donde estaba
        [Descartar] → pide confirmación y borra la sesión
3. ◆ ¿Datos corruptos al reabrir? → opción "Archivar sesión" en X-01
```

---

## 4. Consultar historial y abrir detalle

```
1. Tab "Historial" → H-01
2. Lista agrupada por mes; cada card muestra plantilla, duración,
   volumen y ratio ✓/✕
3. Usuario tapa una card → H-02 (detalle)
4. En H-02 puede:
     - Expandir cada ejercicio para ver todas las series
     - "Repetir esta sesión" → crea snapshot → S-01 (flujo 3.1)
     - "Eliminar" → confirmación destructiva → borra y vuelve a H-01
5. Botón back → H-01 (scroll conservado)
      ◆ ¿Sesión no encontrada (deep link roto)? → redirige a H-01 + toast
      ◆ ¿Historial vacío? → empty state con CTA a P-01
```

---

## 5. Ver progresión de un ejercicio concreto

```
1. Tab "Estadísticas" → E-01
2. Se muestra "Volumen semanal" (barras) + "Mejor marca estimada"
3. Usuario tapa un ejercicio de la lista → E-02
4. En E-02:
     - Toggle "Peso máx." / "Volumen total" → recalcula el gráfico
     - Gráfico de líneas: un punto por sesión
     - Tabla con las últimas 5 sesiones
5. Back o "← Volver a estadísticas" → E-01
      ◆ ¿Sin registros del ejercicio? → empty state "Aún no hay registros"
      ◆ ¿Fallo al calcular? → toast + fallback a tabla numérica
```

---

## 6. Reglas de interacción del cronómetro

### 6.1 Transiciones

| Evento | Acción del cronómetro | Feedback |
|--------|----------------------|----------|
| Completar serie ✓ | Arranca cuenta atrás `restSeconds` (fase DESCANSO) | Vibración corta simple (confirmación) |
| Fallar serie ✕ | Arranca cuenta atrás igual que al completar | Vibración corta simple |
| Cuenta atrás llega a 0 | Pasa a fase LISTO (se detiene en 00:00) | **Vibración doble + tono corto** (1 s) |
| Saltar descanso | Se detiene y pasa a TRABAJO; nunca suena después | Sin feedback sonoro |
| Terminar antes / descartar | Se detiene y se destruye | Sin feedback |

### 6.2 Comportamiento temporal

- El tiempo se calcula con **timestamps absolutos** (`Date.now()` en inicio y fin del descanso), nunca acumulando ticks: inmune a pausas del sistema (Doze en Android, suspensión en iOS).
- Al restaurar la app (venía de background o de estar cerrada), el cronómetro **recalcula** con el timestamp guardado:
  - Si quedaban > 0 s → sigue donde corresponde.
  - Si ya venció → dispara el aviso de fin de descanso (vibración + tono) en cuanto la app está activa.
- Persistencia: el estado de la sesión (serie actual, fase, timestamp de inicio de descanso) se guarda **en cada transición**, no en cada tick.

### 6.3 Sonido y vibración

| Ajuste (A-01) | Efecto si está desactivado |
|---------------|---------------------------|
| Sonido fin de descanso | Solo vibra (si vibración activa) |
| Vibración | Solo suena (si sonido activo) |
| Ambos off | Solo el cambio visual de fase (texto "✓ Listo" + color) |

- El tono es corto (≤ 1 s) y no se repite en bucle: en el gym no debe sonar más que el equipo.
- En web (`react-native-web`): vibración no disponible (se ignora silenciosamente); sonido vía Web Audio API; el título de la pestaña muestra "⏰ Descanso terminado" como refuerzo.
- Ambos avisos respetan el interruptor silencio del sistema (no fuerzan reproducción en modo no molestar).
