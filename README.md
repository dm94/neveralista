# Gymbrosaurio

Registro de entrenamientos con cronómetro, manos libres y vibración. **MVP offline-first.**

> Stack: React Native CLI 0.75.4 + TypeScript estricto + React Native Web + Jest.

---

## Estado del proyecto — MVP completo

El MVP está cerrado. Los 14 criterios **Must** del recorrido (US-01 … US-21, planta­
llas → sesión → historial → estadísticas) están implementados al 100 % salvo el
detalle documentado abajo. Cobertura de `src/domain/`: **97 %** statements
(objetivo MVP: ≥ 80 %). Build web compila. 17 suites / **219 tests** en verde.

### Features funcionando

| Capacidad | Detalle |
|-----------|---------|
| Plantillas | Crear, listar, editar, eliminar (US-01, US-02, US-03, US-04, US-05) |
| Catálogo local | Ejercicios seed sin red (US-06); crear/editar ejercicios propios (US-07, US-08) |
| Sesión activa | Iniciar desde plantilla con snapshot (US-10); completar series con reps/peso o duración (US-11); cronómetro de descanso derivado de timestamps, no de ticks (US-12); pausar / reanudar (US-13); cancelar sin guardar (US-14); finalizar con confirmación (US-16) |
| Historial | Listar por fecha descendente (US-17); ver detalle con series, peso, reps, duración (US-18); borrar sesión (US-19) |
| Estadísticas | Volumen semanal + total + mejor set (US-20); progresión histórica por ejercicio (US-21); explicación de series no calculables (US-22) |
| Ajustes | Tema claro/oscuro/sistema; unidad kg/lb; aviso de persistencia local (US-23, US-24) |

### Gap conocido del MVP

- **US-15 · Recuperar sesión interrumpida al abrir la app**: el motor de dominio está completo (`src/domain/session/recovery.ts` + tests), pero falta la pantalla UI y la lógica en `App.tsx` que muestre el diálogo "reanudar / descartar" al detectar una sesión sin `endedAt`. Documentado en `docs/qa/03-mvp-must-criteria.md`.

### Verificación de QA final

Ver `docs/qa/03-mvp-must-criteria.md` para la tabla completa Must vs implementación y los gates verificados (`tsc --noEmit`, `npm test`, `npm run build:web`, `lint:check`, cobertura).

---

## Cómo arrancar el proyecto

### Prerrequisitos

- **Node** ≥ 20
- **Web** (verificado en esta VM): cualquier navegador moderno
- **Android** / **iOS**: requiere JDK 17 + Android SDK (Android) o Xcode (iOS) en una máquina distinta. **Esta VM no tiene JDK ni SDK**, por lo que las builds nativas (`npm run android`, `npm run ios`) **no se pueden verificar aquí**. Para probarlas, clona el repo en una máquina con el toolchain nativo instalado.

### Web (verificado)

Servidor de desarrollo:

```bash
npm install
npm run web
# Abre http://localhost:8081 en Chrome o Firefox
```

Build de producción (genera `web/dist/bundle.js`):

```bash
npm run build:web
```

### Android / iOS (sin verificar en VM — disclaimer)

```bash
npm run android   # requiere JDK + Android SDK + emulador o dispositivo
npm run ios       # requiere macOS + Xcode
```

> **Disclaimer**: los flujos end-to-end nativos están planificados con Detox Android (3 flujos críticos, ver `docs/qa/00-test-strategy.md`). Esta VM no tiene el toolchain nativo instalado; el equivalente web del recorrido Must se ha validado con Jest + `InMemoryRepository` + smoke test de integración (`tests/integration/mvpFlow.test.ts`). Las builds nativas deben ejecutarse fuera de la VM.

### Tests

```bash
npm test                     # 17 suites · 219 tests
npm run test -- --coverage   # con informe de cobertura
npm run lint:check           # ESLint sobre src/ y tests/
npm run typecheck            # tsc --noEmit
```

---

## Estructura del proyecto

```
src/
  app/             entry point + navegación (App.tsx, AppNavigator, MainTabs)
  domain/          capa pura: tipos, motor de sesión, volumen, progresión, validaciones, snapshot
  data/            repositorios (InMemory + AsyncStorage) y storage versionado
  ui/              pantallas, componentes, tema, helpers de estadísticas
tests/
  unit/            tests por capa (dominio, sesión, plantillas, UI)
  integration/     contrato de repositorio y smoke test de flujo MVP completo
docs/
  architecture/    ADRs y decisiones técnicas
  product/         historias de usuario y criterios de aceptación
  qa/              estrategia de testing + criterios Must verificados
```

Arquitectura en capas `ui → domain ← data` (ADR-003). El dominio es puro y se
ejecuta en Node sin React ni AsyncStorage.

---

## Documentación

- `docs/product/01-user-stories.md` — backlog de historias (Must/Should/Could)
- `docs/product/02-acceptance-criteria.md` — criterios Given/When/Then
- `docs/architecture/00-architecture.md` — ADRs (capas, snapshots, timestamps)
- `docs/qa/00-test-strategy.md` — pirámide de tests del MVP
- `docs/qa/03-mvp-must-criteria.md` — verificación final del MVP (este commit)

---

This is a [**React Native**](https://reactnative.dev) project, bootstrapped using
[`@react-native-community/cli`](https://github.com/react-native-community/cli).
# Troubleshooting

If you can't get this to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.
