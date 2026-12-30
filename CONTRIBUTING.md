# Guía de desarrollo

Sigue las instrucciones de [puesta en marcha](README.md). Muestra los cambios y la documentación en español (o unifica el idioma en una sola tarea). Usa fotos y credenciales de ejemplo en los informes de errores. Incluye plataforma, versión, pasos, resultado esperado y resultado observado.

Ejecuta estas comprobaciones antes de enviar un cambio:

```sh
npm run typecheck
npm run typecheck:tests
npm run lint:check
npm run format:check
npm test -- --runInBand
npm run build:web
```

Para cambios que afectan al almacenamiento, prueba una copia antigua y una instalación limpia. Para cambios de plataforma, prueba la ruta de Android y la de web en la [checklist de aceptación](docs/product/02-acceptance-criteria.md). Explica las comprobaciones que no hayas podido ejecutar.
