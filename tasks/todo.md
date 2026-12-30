# Implementación de la lista de la compra

Seguir el [plan funcional](plan.md) en este orden.

- [ ] **1. Modelo y reglas.** Crear el tipo de artículo y las operaciones de alta, edición, marcado y eliminación. Probar nombres vacíos, cantidades inválidas, duplicados, unidades distintas y reactivación de comprados.
- [ ] **2. Persistencia.** Implementar los repositorios y el estado compartido. Verificar reinicio, escrituras rápidas, errores de guardado sin confirmación falsa, borrado y restauración de copias antiguas y nuevas.
- [ ] **3. Navegación.** Añadir las dos pestañas dentro de Home. Verificar que cambiar de pestaña conserva los filtros del inventario y que alta, edición, escáner, avisos y ajustes siguen funcionando.
- [ ] **4. Lista de la compra.** Crear ShoppingListScreen con estado vacío, alta manual, edición, casillas de compra y eliminación. Comprobar que solo con el nombre se puede guardar un producto nuevo sin crear existencias.
- [ ] **5. Botón Comprar.** Integrarlo en InventoryScreen.tsx. Evitar dobles pulsaciones durante el guardado y mostrar el resultado. Verificar que consumir o borrar el original no modifica la lista.
- [ ] **6. Validación final.** Traducir textos en es.ts y en.ts. Revisar etiquetas accesibles, tema oscuro y pantallas estrechas. Ejecutar el recorrido de aceptación en Android y web, además de npm test -- --runInBand, npm run typecheck, npm run typecheck:tests y npm run lint.
