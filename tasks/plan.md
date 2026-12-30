# Lista de la compra

## Recorrido principal

1. En Inventario, cada producto muestra **Comprar** junto a las acciones de consumir y eliminar.
2. Al pulsarlo, la app añade el producto a **Lista de la compra** y confirma el cambio sin salir del inventario. Así se pueden añadir varios productos seguidos.
3. La pestaña **Lista de la compra** muestra los artículos pendientes y permite añadir otros con **+ Añadir producto**, aunque nunca hayan estado en el inventario.

## Comportamiento propuesto para la primera versión

- El alta manual solo exige un nombre. La cantidad inicial es 1 unidad y se puede cambiar. Se rechazan nombres vacíos y cantidades no positivas o no finitas.
- Comprar copia el nombre, la cantidad y la unidad del producto como valores editables. No copia la caducidad ni la ubicación. Cambiar o eliminar el producto original conserva el artículo en la lista.
- Si ya hay un pendiente con el mismo nombre y unidad, se muestra «Ya está en la lista» y se permite editar la cantidad. Comparar sin distinguir mayúsculas ni espacios sobrantes. Aplicar la misma regla en ambos flujos y en la edición.
- Permitir marcar como comprado, desmarcar y eliminar. Mostrar los comprados al final. Volver a añadir un comprado lo devuelve a pendientes con la nueva cantidad.
- Mantener la lista en el dispositivo entre sesiones. Comprar y marcar como comprado dejan intactos el inventario y los avisos de caducidad. La incorporación automática a la nevera y las listas compartidas quedan fuera de esta versión.

## Diseño técnico

Mantener la pila de React Navigation en `src/app/navigation/RootNavigator.tsx`. Sustituir el contenido de Home por dos pestañas inferiores, con Inventario como inicial. Conservar alta, edición, escáner, ajustes y privacidad en la pila raíz. Adaptar los tipos de navegación en `types.ts`. Verificar que volver del escáner y abrir un aviso siguen llevando al destino previsto.

Definir un artículo independiente con identificador, nombre, cantidad, unidad y estado de compra. Reutilizar Quantity y Unit de `src/domain/types.ts`. Compartir las operaciones entre las dos pestañas para que los cambios sean inmediatos. Usar un repositorio en memoria para pruebas y una clave propia de AsyncStorage para persistencia. Una instalación anterior comienza con la lista vacía. Revisar la copia de seguridad y el borrado de datos para incluir la lista y mantener compatibles las copias anteriores.

## Prueba de aceptación

Con leche en el inventario, pulsar Comprar dos veces. Debe quedar una sola entrada pendiente y la misma cantidad en la nevera. Añadir pan directamente en la lista, marcar la leche como comprada y reiniciar. El pan debe seguir pendiente, la leche debe seguir marcada y el pan no debe aparecer en el inventario.

[Tareas y comprobaciones](todo.md)
