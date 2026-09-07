# Arquitectura — Gymbrosaurio

> Decisiones técnicas registradas como Architecture Decision Records (ADR). Cada decisión incluye contexto, decisión y consecuencias. Las decisiones nuevas se añaden al final y no se reescriben las antiguas.

## Contexto

App de registro de entrenamientos de gimnasio. Sin backend en el MVP: todos los datos viven en el dispositivo. Objetivo multiplataforma con un solo código: Android (prioridad), iOS y web.

## Modelo de datos (borrador de trabajo)

> El PO y el diseño pueden proponer ajustes; este es el punto de partida técnico. Los identificadores son strings UUID generados en cliente.

```
Exercise
  id: string            # UUID v4
  name: string
  machineRef?: string   # nombre/ref de máquina; ausente = ejercicio libre
  muscleGroups: string[]
  notes?: string

SetConfig
  targetReps?: number      # modo repeticiones
  targetTime?: number      # modo tiempo (segundos); excluyente con targetReps
  targetWeight?: number    # kg (opcional)
  restSeconds: number      # descanso tras la serie

TemplateExercise
  exerciseId: string
  order: number
  setConfig: SetConfig     # se puede sobreescribir por serie en el futuro

WorkoutTemplate
  id: string
  name: string
  createdAt: timestamp
  updatedAt: timestamp
  exercises: TemplateExercise[]

PerformedSet
  targetReps?: number
  performedReps: number
  weight?: number
  duration?: number        # para ejercicios por tiempo
  completed: boolean

ExerciseResult
  exerciseId: string
  order: number
  restSeconds: number
  sets: PerformedSet[]

Session
  id: string
  templateId?: string      # null = sesión libre
  templateName?: string    # snapshot por si la plantilla se borra
  startedAt: timestamp
  endedAt?: timestamp      # null = sesión en curso/interrumpida
  results: ExerciseResult[]
```

**Regla de volumen**: `volumen = Σ (peso × performedReps)` por sesión y por ejercicio a lo largo del tiempo.

**Snapshot de plantilla**: al iniciar sesión se copian nombre y configuración en la `Session`; editar o borrar la plantilla después no altera el historial.

## Decisiones

### ADR-001 — React Native CLI en lugar de Expo

- **Contexto**: salida prevista a Android, iOS y web. Expo simplifica builds y web, pero reduce el control nativo.
- **Decisión**: React Native CLI puro + React Native Web, elección explícita del propietario del producto.
- **Consecuencias**: más configuración inicial (gradle, Xcode, metro para web) y mantenimiento nativo manual; control total de dependencias nativas. Los builds en la nube pueden usar EAS build sin migrar a Expo Go.

### ADR-002 — TypeScript estricto

- **Decisión**: `strict: true` en `tsconfig.json`, sin `any` implícito.
- **Consecuencias**: el dominio queda tipado de extremo a extremo; los tests y la UI se apoyan en los mismos tipos.

### ADR-003 — Arquitectura en capas: domain / data / ui

- **Decisión**: tres capas con dependencias unidireccionales `ui → domain ← data`.
  - `domain`: modelos, casos de uso, lógica de negocio (volumen, cronómetro, validaciones). Sin dependencias de React ni de almacenamiento.
  - `data`: implementaciones de repositorios (AsyncStorage en MVP). Implementa interfaces definidas en `domain`.
  - `ui`: pantallas y componentes. Solo conoce casos de uso e interfaces, nunca la implementación de almacenamiento.
- **Consecuencias**: el dominio es 100 % testeable con Jest sin emuladores; cambiar de almacenamiento (o añadir backend) no toca UI ni dominio.

### ADR-004 — Persistencia local con Repository pattern

- **Contexto**: sin backend en el MVP; posible migración futura.
- **Decisión**: interfaces `WorkoutTemplateRepository`, `SessionRepository`, `ExerciseRepository` en `domain`; implementación con **AsyncStorage** (compatible Android/iOS/web) en `data`. Claves versionadas (`gymbrosaurio/v1/...`) para permitir migraciones.
- **Consecuencias**: límite práctico de AsyncStorage (~5–6 MB, web) aceptable para el MVP; si el historial crece, se añade una implementación SQLite/IndexedDB sin tocar el resto. La migración a backend será una implementación REST de las mismas interfaces.

### ADR-005 — Estado de la sesión activa con hooks + context

- **Contexto**: se contemplaban Redux/Zustand.
- **Decisión**: estado local de sesión con React Context + reducer propio en `ui`, y lógica de transiciones (trabajo → descanso → siguiente serie) encapsulada en un caso de uso de `domain` (`SessionEngine`), testeable sin React.
- **Consecuencias**: sin dependencia extra; el motor de sesión (lo crítico) es puro y testeable al 100 %. Si la complejidad crece, se evaluará Zustand (ADR futuro).

### ADR-006 — Estrategia de testing

- **Decisión**:
  - Unitarios (`tests/`): Jest + ts-jest. Objetivo: 80 % de cobertura en `src/domain/`, 70 % en `src/data/`.
  - Componentes: React Native Testing Library.
  - E2E (`e2e/`): Detox en Android (flujos críticos: crear plantilla, ejecutar sesión, ver historial).
  - Web: pruebas manuales guiadas por checklist (Chrome y Firefox) hasta que se justifique Playwright.
- **Consecuencias**: QA puede validar el motor de sesión y el cálculo de volumen desde el Sprint 1, antes de que exista UI.

### ADR-007 — Cronómetro y sesiones interrumpidas

- **Contexto**: Android (Doze) e iOS pueden pausar timers en background; el usuario puede cerrar la app a mitad de sesión.
- **Decisión**:
  - El tiempo de referencia se calcula con **timestamps** (`Date.now()`), nunca contando ticks; así el cronómetro no deriva si el sistema pausa el proceso.
  - La sesión en curso se persiste en cada transición (serie completada, ejercicio cambiado). Al reabrir la app, si hay sesión sin `endedAt`, se ofrece **reanudar o descartar**.
- **Consecuencias**: sin notificaciones en background en el MVP (limitación documentada); la sesión sobrevive a cierres de app.

### ADR-008 — Navegación con React Navigation

- **Decisión**: stack + bottom tabs (Inicio/plantillas · Historial · Estadísticas). Pantallas de sesión activa a pantalla completa fuera del flujo de tabs.
- **Consecuencias**: patrón estándar, bien soportado en web con `react-native-web`.
