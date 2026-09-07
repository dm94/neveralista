# Criterios de aceptación — Gymbrosaurio MVP

Formato: **Given** (Dado), **When** (Cuando), **Then** (Entonces). Se cubren todas las historias **Must** y los **Should** principales (US-04, US-05, US-13, US-19, US-22 y US-24).

## Plantillas y ejercicios

### US-01 — Crear y nombrar plantilla (Must)
- **Given** que el usuario está en Plantillas, **When** introduce un nombre válido y confirma, **Then** se crea una plantilla persistida y aparece en la lista.
- **Given** un nombre vacío o solo espacios, **When** confirma, **Then** no se crea y se indica que el nombre es obligatorio.

### US-02 — Añadir y ordenar ejercicios (Must)
- **Given** una plantilla guardada, **When** añade uno o más ejercicios y cambia su orden, **Then** la plantilla muestra cada ejercicio una sola vez en el orden elegido y persiste el cambio.
- **Given** una plantilla sin ejercicios, **When** intenta iniciar una sesión, **Then** la app solicita añadir al menos un ejercicio.

### US-03 — Configurar series, repeticiones/tiempo, peso y descanso (Must)
- **Given** un ejercicio de plantilla, **When** configura series, objetivo de reps o tiempo, peso opcional y descanso válido, **Then** la configuración se guarda.
- **Given** que selecciona modo tiempo, **When** guarda, **Then** `targetTime` está definido y `targetReps` no se exige ni se muestra como obligatorio.
- **Given** que selecciona modo reps, **When** guarda, **Then** `targetReps` está definido y `targetTime` no se exige.
- **Given** valores no válidos (series/objetivo negativos, cero o descanso negativo), **When** guarda, **Then** se bloquea el guardado y se muestra el campo a corregir.

### US-04 — Editar plantilla (Should)
- **Given** una plantilla existente, **When** cambia nombre, ejercicios u objetivos y guarda, **Then** solo las futuras sesiones usan la nueva configuración.
- **Given** sesiones pasadas iniciadas con esa plantilla, **When** consulta su detalle tras editarla, **Then** conservan nombre, orden y configuración snapshot originales.

### US-05 — Eliminar plantilla (Should)
- **Given** una plantilla, **When** solicita eliminarla y confirma, **Then** desaparece de plantillas y sus sesiones pasadas siguen disponibles.
- **Given** el diálogo de confirmación, **When** cancela, **Then** la plantilla no cambia.

### US-06 — Consultar catálogo local (Must)
- **Given** la primera apertura, **When** no existen datos de usuario, **Then** el catálogo local disponible se carga sin requerir red y la pantalla explica cómo crear una plantilla.
- **Given** un ejercicio del catálogo, **When** lo selecciona, **Then** puede incorporarlo a una plantilla.

### US-07 — Crear ejercicio propio con o sin máquina (Must)
- **Given** el formulario de ejercicio, **When** introduce nombre y deja `machineRef` vacío, **Then** se crea como ejercicio libre y puede añadirse a una plantilla.
- **Given** que introduce nombre y referencia de máquina, **When** guarda, **Then** se crea el ejercicio con esa referencia; la máquina no es obligatoria.
- **Given** nombre vacío, **When** guarda, **Then** no se crea el ejercicio.

## Sesión activa

### US-10 — Iniciar desde plantilla (Must)
- **Given** una plantilla válida con ejercicios, **When** pulsa iniciar, **Then** se crea una sesión en curso con el nombre y la configuración snapshot de la plantilla.
- **Given** que edita la plantilla después de iniciar, **When** continúa la sesión, **Then** la sesión conserva el snapshot inicial.

### US-11 — Registrar y completar series (Must)
- **Given** una serie en modo reps, **When** introduce repeticiones y peso opcional y marca completar, **Then** se guarda `performedReps`, peso si existe y `completed=true`.
- **Given** una serie en modo tiempo, **When** introduce duración y marca completar, **Then** se guarda `duration` y no se exige `performedReps`.
- **Given** valores incompletos o negativos, **When** intenta completar, **Then** la app no avanza y explica el dato requerido.
- **Given** una serie completada, **When** cierra la app, **Then** esa transición queda persistida.

### US-12 — Cronómetro de trabajo y descanso (Must)
- **Given** una serie con descanso configurado, **When** la completa, **Then** comienza el descanso mostrando el tiempo restante y permite pasar a la siguiente serie.
- **Given** que la app queda en segundo plano, **When** vuelve, **Then** el tiempo se calcula con timestamps y refleja el tiempo transcurrido, sin depender de ticks.

### US-13 — Pausar/reanudar (Should)
- **Given** una sesión activa, **When** pulsa pausar, **Then** el estado indica pausa y no avanza el cronómetro de trabajo; al pulsar reanudar, continúa.

### US-14 — Cancelar sin guardar (Must)
- **Given** una sesión en curso, **When** elige cancelar y confirma, **Then** se elimina la sesión activa, no aparece en historial y se vuelve al flujo anterior.
- **Given** el diálogo de cancelación, **When** elige continuar, **Then** la sesión y sus datos permanecen intactos.

### US-15 — Recuperar sesión interrumpida (Must)
- **Given** una sesión sin `endedAt` porque la app fue cerrada o el proceso terminó, **When** se abre la app, **Then** se ofrece reanudar o descartar.
- **Given** que elige reanudar, **When** vuelve a sesión, **Then** aparecen los datos persistidos y puede continuar desde la siguiente transición pendiente.
- **Given** que elige descartar, **When** confirma, **Then** la sesión en curso se elimina y no aparece como sesión guardada.
- **Given** más de una sesión sin `endedAt` (si la corrupción/importación lo provoca), **When** abre la app, **Then** la app no sobrescribe silenciosamente datos y presenta una resolución explícita para cada una.

### US-16 — Guardar sesión completada (Must)
- **Given** una sesión con al menos un ejercicio y una serie completada, **When** pulsa finalizar y confirma, **Then** se asigna `endedAt`, se persiste y aparece en historial.
- **Given** una sesión sin series completadas, **When** intenta finalizar, **Then** se solicita confirmar el descarte o completar una serie, sin crear una sesión válida en historial.

## Historial

### US-17 — Listar sesiones (Must)
- **Given** sesiones guardadas, **When** abre Historial, **Then** se muestran ordenadas de más reciente a más antigua con fecha y plantilla si existe.
- **Given** primera apertura sin datos, **When** abre Historial, **Then** ve un estado vacío claro y una acción para crear/iniciar una plantilla; no se muestra un error.

### US-18 — Ver detalle (Must)
- **Given** una sesión del historial, **When** la abre, **Then** ve ejercicios en orden y sus series con reps/peso o duración, además de fecha y duración de sesión.
- **Given** una sesión libre o ejercicio sin máquina, **When** ve el detalle, **Then** se muestra correctamente sin exigir `templateId` ni `machineRef`.

### US-19 — Borrar sesión (Should)
- **Given** el detalle de una sesión, **When** confirma borrar, **Then** se elimina del historial y de los cálculos estadísticos futuros.
- **Given** la confirmación, **When** cancela, **Then** el detalle permanece.

## Estadísticas y configuración

### US-20 — Volumen (Must)
- **Given** una serie completada con peso y reps, **When** consulta estadísticas, **Then** volumen = peso × reps y el total suma todas las series del ejercicio/sesión.
- **Given** una serie sin peso o de tiempo, **When** calcula volumen, **Then** no inventa un valor: la excluye del volumen y la identifica como dato no calculable.

### US-21 — Progresión histórica (Must)
- **Given** al menos dos sesiones del mismo ejercicio con datos comparables, **When** abre progresión, **Then** ve los registros ordenados por fecha para comparar reps/peso y volumen disponible.
- **Given** no hay sesiones o no hay datos comparables, **When** abre la vista, **Then** se muestra estado vacío y una explicación accionable.

### US-22 — Explicar volumen no calculable (Should)
- **Given** un resultado sin peso o en modo tiempo, **When** el usuario consulta el volumen, **Then** se informa que no se calcula porque falta peso/repeticiones, sin ocultar la duración o reps registradas.

### US-24 — Indicar persistencia local (Should)
- **Given** la pantalla de configuración o primera apertura, **When** el usuario la consulta, **Then** se indica que los datos se guardan en este dispositivo y que no hay sincronización en el MVP.

## Reglas transversales y límites

- **Primera apertura:** sin plantillas, sesiones ni estadísticas se muestran estados vacíos útiles; el catálogo local, si existe, no depende de conexión.
- **Ejercicio sin máquina:** `machineRef` es opcional en creación, plantilla, sesión, detalle y estadísticas.
- **Ejercicio por tiempo:** `targetTime`/`duration` sustituyen a reps para validar y mostrar la serie; nunca se exige `performedReps`.
- **Edición histórica:** la sesión captura snapshot al iniciar; editar o borrar la plantilla no altera sesiones ya iniciadas.
- **Persistencia:** cada serie completada y cambio de ejercicio se guarda antes de abandonar esa pantalla; `endedAt` distingue sesión guardada de sesión interrumpida.
