# Criterios de aceptación — NeveraLista MVP

Cada criterio referencia la historia de usuario (US-xx) de
`01-user-stories.md`. Todos verificados en Android físico + web.

## Inventario

- **AC-01 (US-01)** — Con productos de varias fechas (pasadas, próximas, sin
  fecha), el orden es: caducados → por caducar (ascendente) → sin fecha al final.
- **AC-02 (US-02/03)** — Cada fila muestra emoji de estado y etiqueta correcta:
  «Caducado hace Nd», «Hoy», «Caduca en Nd». Los umbrales (🟡) vienen de
  Ajustes (días de aviso).
- **AC-03 (US-04)** — «Consumir» en un producto con cantidad 3 → pasa a 2; con
  cantidad 1 → desaparece del inventario.
- **AC-04 (US-05)** — «Quitar» elimina el producto con confirmación y no reaparece
  al reiniciar.

## Añadir

- **AC-05 (US-06/07)** — Foto → sugerencia rellena el formulario **editable**;
  cancelar la foto no altera el estado; guardar sin revisar es posible pero
  siempre sobre el formulario visible (humano en el loop).
- **AC-06 (US-08)** — Alta manual con fecha vacía → producto con estado ⚪ al
  final de la lista; con fecha inválida → error de validación por campo.
- **AC-07 (US-09)** — Escanear un EAN ya aprendido → pre-relleno instantáneo del
  formulario (sin red). EAN nuevo con registro en Open Food Facts → pre-relleno
  del nombre conservando el código. EAN desconocido → formulario vacío **con el
  EAN escaneado en su campo**, se completa a mano. Un QR/URL/basura leída por la
  cámara nunca llega al formulario (solo EAN-13 válido, o equivalentes UPC-A/EAN-8).
- **AC-08 (US-09)** — Guardar un producto con EAN válido crea/actualiza la BD
  local (`timesUsed` se incrementa, no se reinicia).

## Avisos

- **AC-09 (US-10)** — Abrir la app con un caducado y un por-caducar → el banner
  muestra el **caducado** primero.
- **AC-10 (US-11)** — El mismo producto no genera banner dos veces el mismo día
  natural (clave UTC), aunque se reinicie la app.
- **AC-11 (US-12)** — Cambiar «días de aviso» en Ajustes cambia qué productos
  se marcan en 🟡 y entran en el plan de avisos.

## Ajustes y robustez

- **AC-12 (US-13)** — Guardar ajustes con URL/modelo válidos y key vacía → la
  key previa se conserva; key nueva → se guarda y se muestra enmascarada.
- **AC-13 (US-14)** — Sin API configurada, el alta por foto muestra error claro
  y el resto de la app funciona con normalidad.
- **AC-14 (US-16)** — Un JSON corrupto en storage no tira la app: el repositorio
  lo descarta y la app arranca con el resto de datos válidos.
