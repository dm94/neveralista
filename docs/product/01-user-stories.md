# Backlog de historias de usuario — Gymbrosaurio MVP

**Prioridad:** Must = imprescindible para validar el MVP; Should = importante, puede seguir después del núcleo; Could = deseable si hay capacidad. **Estimación:** S/M/L relativa.

## Épica: Plantillas

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-01 | Como usuario, quiero crear y nombrar una plantilla, para reutilizar mi rutina. | Must | S |
| US-02 | Como usuario, quiero añadir ejercicios a una plantilla y ordenarlos, para definir mi secuencia de entrenamiento. | Must | M |
| US-03 | Como usuario, quiero configurar series, repeticiones o tiempo, peso opcional y descanso, para adaptar la rutina a mi objetivo. | Must | M |
| US-04 | Como usuario, quiero editar una plantilla, para mantenerla actualizada. | Should | M |
| US-05 | Como usuario, quiero eliminar una plantilla, para limpiar rutinas que ya no uso. | Should | S |

## Épica: Ejercicios

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-06 | Como usuario, quiero consultar un catálogo local de ejercicios, para elegir movimientos sin escribirlos siempre. | Must | M |
| US-07 | Como usuario, quiero crear un ejercicio propio con o sin máquina, para registrar movimientos que no estén en el catálogo. | Must | M |
| US-08 | Como usuario, quiero editar los datos de un ejercicio propio, para corregir su nombre o referencia de máquina. | Should | S |
| US-09 | Como usuario, quiero buscar o filtrar ejercicios, para encontrarlos rápidamente. | Could | S |

## Épica: Sesión activa

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-10 | Como usuario, quiero iniciar una sesión desde una plantilla, para seguir mi rutina preparada. | Must | M |
| US-11 | Como usuario, quiero registrar y completar cada serie con repeticiones/peso o duración, para guardar lo que realmente hice. | Must | L |
| US-12 | Como usuario, quiero ver un cronómetro de trabajo y descansos configurables, para controlar mis pausas. | Must | M |
| US-13 | Como usuario, quiero pausar o reanudar una sesión, para atender una interrupción sin perderla. | Should | M |
| US-14 | Como usuario, quiero cancelar una sesión en curso sin guardar, para descartar un entrenamiento accidental o incompleto. | Must | S |
| US-15 | Como usuario, quiero reanudar o descartar una sesión interrumpida al abrir la app, para decidir qué hacer con ella. | Must | M |
| US-16 | Como usuario, quiero guardar una sesión completada, para verla luego en mi historial. | Must | M |

## Épica: Historial

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-17 | Como usuario, quiero listar mis sesiones guardadas por fecha, para localizar entrenamientos anteriores. | Must | M |
| US-18 | Como usuario, quiero abrir el detalle de una sesión, para revisar ejercicios, series, peso, repeticiones y duración. | Must | M |
| US-19 | Como usuario, quiero borrar una sesión del historial, para eliminar un registro incorrecto. | Should | S |

## Épica: Estadísticas

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-20 | Como usuario, quiero ver el volumen por sesión y ejercicio, para medir el trabajo realizado. | Must | M |
| US-21 | Como usuario, quiero ver la progresión histórica de un ejercicio, para comparar mis resultados. | Must | M |
| US-22 | Como usuario, quiero entender cuándo no se puede calcular volumen, para interpretar datos sin peso. | Should | S |

## Épica: Configuración

| ID | Historia | Prioridad | Est. |
|---|---|---:|---:|
| US-23 | Como usuario, quiero elegir unidades kg/lb, para registrar el peso en mi unidad habitual. | Could | M |
| US-24 | Como usuario, quiero ver una indicación de que mis datos son locales, para conocer el alcance de la persistencia. | Should | S |
| US-25 | Como usuario, quiero volver a un estado inicial eliminando mis datos locales, para empezar de cero. | Could | M |

## Notas de priorización

- El recorrido Must es: catálogo/ejercicio → plantilla → sesión (incluye timer, cancelación y recuperación) → historial → estadísticas.
- Una plantilla editada no modifica sesiones pasadas: cada sesión guarda un snapshot al iniciarse.
- “Tiempo” y “repeticiones” son modos excluyentes de configuración; un ejercicio por tiempo no exige reps.
