# PRD — Gymbrosaurio MVP

## 1. Visión y problema

| Elemento | Definición |
|---|---|
| Visión | Ser el registro de entrenamiento personal, rápido y fiable, que permite a un gym-goer saber qué hizo y cómo progresa sin depender de una cuenta o conexión. |
| Problema | Las personas que entrenan en gimnasio pierden el detalle de series, repeticiones, peso y descansos; esto dificulta repetir un plan y comprobar progresión. Las soluciones actuales suelen añadir complejidad, comunidad o datos que no son necesarios para registrar una sesión. |
| Propuesta de valor | Crear una plantilla, ejecutar la sesión con cronómetro y consultar historial y volumen/progresión, todo localmente en Android, iOS y web. |

## 2. Usuarios objetivo

| Usuario | Necesidad / contexto | No es objetivo del MVP |
|---|---|---|
| Gym-goer que quiere registrar progresión | Entrena de forma recurrente, usa ejercicios con o sin máquina y quiere comparar sesiones por ejercicio. | Entrenador que administra a terceros, gimnasio que gestiona clientes o usuario que busca una red social fitness. |
| Gym-goer que sigue una rutina | Quiere preparar una plantilla y reducir decisiones durante el entrenamiento. | Usuario que necesita planes generados, nutrición o sincronización con dispositivos. |

## 3. Objetivos medibles del MVP

| Objetivo | Indicador y meta inicial |
|---|---|
| Activar el registro | ≥70% de usuarios que abren la app por primera vez completan una sesión guardada en su primera semana. |
| Reducir fricción | Mediana ≤3 minutos desde abrir la app hasta iniciar una plantilla existente. |
| Capturar sesiones útiles | ≥80% de sesiones iniciadas terminan guardadas o quedan recuperables como sesión interrumpida. |
| Hacer visible la progresión | ≥90% de sesiones guardadas muestran volumen por ejercicio cuando existen peso y repeticiones. |
| Fiabilidad local | 0 pérdida de datos reproducible en pruebas de cierre/reapertura; ≥95% de sesiones interrumpidas se pueden reanudar o descartar. |

## 4. Alcance IN (MVP)

| Área | Incluido |
|---|---|
| Plantillas | Crear, nombrar, editar y eliminar plantillas; ordenar ejercicios; definir series, objetivo de repeticiones o tiempo, peso opcional y descanso. |
| Ejercicios | Catálogo local mínimo y creación/edición de ejercicios propios; ejercicios con `machineRef` o libres; notas y grupos musculares cuando estén disponibles. |
| Sesión activa | Iniciar desde plantilla (snapshot de nombre/configuración), marcar series, registrar peso/repeticiones o duración, cronómetro de trabajo/descanso, cambiar ejercicio y guardar. |
| Persistencia | AsyncStorage local y claves versionadas; conservar la sesión activa en cada transición relevante. |
| Historial | Listar sesiones guardadas con fecha, duración y plantilla; abrir detalle de ejercicios y series; borrar una sesión. |
| Estadísticas | Volumen = Σ(peso × repeticiones), por sesión y por ejercicio; vista básica de progresión histórica cuando hay datos comparables. |
| Plataformas | Android prioritario; compatibilidad prevista con iOS y web mediante React Native CLI + React Native Web. |

## 5. Alcance FUERA del MVP

| Fuera de alcance | Motivo / decisión |
|---|---|
| Backend, cuentas, login y sincronización | El MVP es local y sin backend. |
| Funciones sociales (seguidores, compartir, rankings, comentarios) | No resuelven el registro individual prioritario. |
| Wearables, sensores y conexión Bluetooth | Requieren integraciones nativas y no son necesarias para validar el flujo central. |
| Biblioteca de ejercicios online | No hay catálogo remoto; se usa catálogo local y ejercicios propios. |
| Nutrición, calorías y planes alimentarios | Dominio distinto al registro de entrenamiento. |
| Upload de fotos / progreso visual | No forma parte de la medición de volumen y progresión del MVP. |
| Notificaciones o cronómetro en segundo plano | El cronómetro usa timestamps; no se prometen notificaciones con la app cerrada. |

## 6. Métricas de éxito y evaluación

- **Activación:** primera sesión guardada por usuario nuevo (meta: ≥70% en 7 días).
- **Uso recurrente:** mediana de sesiones guardadas por usuario activo semanal (meta inicial: ≥2).
- **Completitud:** porcentaje de sesiones con al menos un ejercicio y una serie completada (meta: ≥80%).
- **Retención funcional:** usuarios que vuelven y consultan historial en 14 días (meta: ≥40%).
- **Calidad:** crash-free sessions ≥99%; pérdida de sesión tras cierre forzado = 0 en QA.
- Medir localmente durante pruebas/beta mediante eventos anónimos solo si se incorpora instrumentación futura; no condiciona el MVP.

## 7. Supuestos

1. El usuario tiene un único dispositivo y acepta que los datos vivan localmente.
2. El catálogo inicial local cubre ejercicios frecuentes; los demás se pueden crear manualmente.
3. Peso se expresa en kg; los datos sin peso no aportan volumen, pero sí pueden mostrar repeticiones/tiempo.
4. Una sesión puede ser libre o iniciar desde plantilla; la plantilla se congela mediante snapshot al iniciar.
5. El usuario dispone del teléfono durante la sesión y entiende marcar cada serie como completada.

## 8. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación MVP |
|---|---|---|
| Cierre o suspensión de la app | Pérdida de progreso | Persistir en cada transición; al abrir, ofrecer reanudar o descartar. |
| AsyncStorage alcanza su límite | No poder guardar historial grande | Claves versionadas, validar errores y mostrar mensaje; evaluar SQLite/IndexedDB después. |
| Datos incompletos impiden estadísticas | Confusión sobre progresión | Permitir peso opcional y explicar cuándo el volumen no es calculable. |
| Cronómetro deriva en background | Tiempos incorrectos | Calcular con timestamps, no con ticks; declarar ausencia de notificaciones. |
| Editar plantilla altera expectativas históricas | Historial inconsistente | Guardar snapshot de nombre y configuración en cada sesión. |
| Diferencias Android/iOS/web | Bugs de plataforma | Android como prioridad, pruebas de flujo crítico y checklist web. |

## 9. Criterio de salida

El MVP está listo cuando el flujo crear plantilla → iniciar → completar → guardar → consultar historial/estadísticas funciona con persistencia local en Android, los casos límite definidos en los criterios de aceptación están cubiertos y no se observa pérdida de datos en QA.
