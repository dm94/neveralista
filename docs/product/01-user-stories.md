# Backlog de historias de usuario — NeveraLista MVP

Formato: **Como** usuario de la nevera **quiero** … **para** …

## Inventario

- **US-01 (Must)** — Ver mis productos ordenados por caducidad: caducados
  primero, después los que caducan pronto, y al final los sin fecha.
- **US-02 (Must)** — Ver el estado de cada producto de un vistazo: 🟢 fresco,
  🟡 próximo a caducar, 🔴 caducado, ⚪ sin fecha.
- **US-03 (Must)** — Ver cuánto queda exactamente: «Caduca en 3d»,
  «Caducado hace 1d», «Hoy».
- **US-04 (Must)** — Consumir una unidad de un producto (resta 1; al llegar a 0
  el producto se elimina).
- **US-05 (Must)** — Quitar un producto del inventario directamente.

## Añadir productos

- **US-06 (Must)** — Hacer/elegir una foto del producto y que la IA sugiera
  nombre, caducidad y cantidad.
- **US-07 (Must)** — Revisar y editar la sugerencia de la IA antes de guardar
  (la app nunca guarda sin mi confirmación).
- **US-08 (Must)** — Dar de alta un producto a mano con nombre, cantidad,
  unidad y fecha de caducidad.
- **US-09 (Must)** — Introducir el código de barras (EAN) **escaneándolo con la
  cámara** (lector nativo, sin IA) o tecleándolo: si ya lo di de alta antes, que
  el formulario se rellene solo (sin red); si no, que se consulte Open Food
  Facts como sugerencia.

## Avisos

- **US-10 (Must)** — Al abrir la app, ver un aviso con lo más urgente
  (productos caducados primero, después los próximos a caducar).
- **US-11 (Must)** — No ver el mismo aviso repetido varias veces el mismo día
  (dedupe por día natural).
- **US-12 (Should)** — Configurar con cuántos días de antelación y a qué hora
  quiero los avisos.

## Ajustes

- **US-13 (Must)** — Configurar mi API compatible con OpenAI (URL base, modelo
  y API key) para el reconocimiento por foto. La key se muestra enmascarada.
- **US-14 (Must)** — Que la app funcione sin configurar la API (alta manual y
  EAN local no la necesitan).

## No funcionales

- **US-15 (Must)** — Todo funciona offline salvo la foto→IA y la consulta a
  Open Food Facts.
- **US-16 (Must)** — Si un registro almacenado está corrupto, la app lo descarta
  y sigue funcionando (sin crash, sin migraciones silenciosas).
