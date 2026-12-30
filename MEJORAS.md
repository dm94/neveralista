# Mejoras a realizar en NeveraLista

Plan basado en el refinamiento aplicado a Outfita (seguridad y privacidad,
publicación en Android, ajustes de apariencia, internacionalización, copias de
seguridad, calidad de CI y documentación).

## Estado actual (verificado)

- `npm run typecheck`: pasa.
- `npx jest --ci`: 13 suites, 175 tests en verde (el README dice 165).
- `npm run lint:check`: 202 avisos, 0 errores. El script y el CI usan `|| true`,
  así que la comprobación nunca bloquea.
- `npm run format:check`: 353 ficheros sin formatear.
- El APK release se firma con la keystore de depuración.
- La API key se guarda en claro en AsyncStorage.
- Sin exportación/importación de datos, sin política de privacidad y sin pantalla
  de consentimiento para la IA.

---

## Fase 1 — Calidad y CI

- [ ] Quitar `|| true` de `lint`, `lint:check`, `format:check` y del workflow de
      CI para que los avisos bloqueen.
- [ ] Arreglar los 202 avisos de ESLint (llaves en `if`/`else`, `dot-notation`)
      y ejecutar `npm run format`.
- [ ] Añadir el script `typecheck:tests` (`tsc --noEmit -p tsconfig.test.json`)
      y ejecutarlo en CI, como en Outfita.
- [ ] Fijar las GitHub Actions a un SHA (ahora usan `@v4`) y añadir
      `permissions: contents: read`.
- [ ] Corregir el nombre del artifact release en CI: el workflow sube
      `app-release.apk`, pero el build sin firma genera
      `app-release-unsigned.apk`.
- [ ] Añadir al CI la verificación del APK (manifest, `classes.dex` y bundle JS
      no vacío), como el script `verify-android-release.py` de Outfita.
- [ ] Revisar dependencias sin uso (por ejemplo `@react-navigation/bottom-tabs`
      y `@react-navigation/native-stack`) y actualizar las versiones del stack
      (RN 0.75.4 → rama 0.81, React 18 → 19, como Outfita).
- [ ] Cubrir con tests la lógica de `ReminderReceiver.kt` o extraerla y
      simplificarla; hoy la lógica de caducidad está duplicada en Kotlin.

## Fase 2 — Seguridad y privacidad

- [ ] Proteger la API key: cifrarla con Android Keystore en nativo (patrón
      `protectedSettings.ts` de Outfita) y migrar las claves guardadas en claro.
      En web, mantenerla solo en memoria.
- [ ] Pedir consentimiento antes de enviar una foto a la API de visión y de usar
      Open Food Facts (componente tipo `AiConsent` de Outfita).
- [ ] Añadir «Borrar datos locales» en Ajustes y una política de privacidad
      (pantalla en la app + `docs/privacy/index.html`), indicando qué se envía a
      OpenAI-compatible, Open Food Facts y dónde se guardan los datos.
- [ ] Añadir `SECURITY.md` con el manejo de datos y el proceso de firma Android.
- [ ] Validar que la URL base de visión usa HTTPS (o avisar si no).
- [ ] Revisar `allowBackup="false"` y documentar el comportamiento de copia del
      sistema.

## Fase 3 — Datos y copias de seguridad

- [ ] Exportar e importar el inventario y la BD de EAN en JSON versionado
      (v1), como el backup de Outfita: validar todo antes de reemplazar y pedir
      confirmación. No incluir la API key.
- [ ] Añadir migración de datos si cambia el esquema (hoy el serializador
      descarta lo inválido sin avisar al usuario).
- [ ] Eliminar restos heredados del esqueleto: `weightUnit` en preferencias.
- [ ] Mostrar un aviso cuando un registro se descarta por estar corrupto.

## Fase 4 — Android y publicación

- [ ] Firmar el release con una keystore propia (hoy usa `signingConfigs.debug`)
      y documentar los secretos en `SECURITY.md`.
- [ ] Añadir workflow de release (`release.yml`) que firme APK + AAB y publique
      el APK verificado en la release, como Outfita.
- [ ] Versionado real: `package.json` está en `0.0.1` y `versionName` en `1.0`.
      Unificar ambos y subir `versionCode` en cada publicación.
- [ ] Icono propio de la app (ahora son los mipmap por defecto de React Native)
      e icono propio para la notificación (ahora usa
      `android.R.drawable.ic_dialog_info`).
- [ ] Revisar `targetSdkVersion` y preparar la ficha de Google Play (capturas,
      descripción, clasificación de contenido).

## Fase 5 — UX y apariencia

- [ ] Selector de tema en Ajustes (claro / oscuro / sistema). El tema oscuro ya
      existe, pero no hay control para cambiarlo.
- [ ] Confirmar «Quitar» con un BottomSheet; ahora se elimina directamente, al
      contrario que el criterio AC-04.
- [ ] Revisar accesibilidad: etiquetas en los botones con emoji (por ejemplo
      «📷 Escanear con la cámara»), texto en español fijo en iconos y tarjetas.
- [ ] Mostrar el estado de los avisos en Ajustes: permiso denegado, ahorro de
      batería y hora programada.
- [ ] Revisar el tamaño de las tarjetas y botones en pantallas pequeñas.

## Fase 6 — Internacionalización

- [x] Igual que Outfita 1.10: extraer los textos a `src/i18n/es.ts` y
      `en.ts` con un hook `useI18n`, y añadir la preferencia de idioma en
      Ajustes. Hoy todo el texto está en español dentro de cada pantalla.

## Fase 7 — Documentación

- [ ] Actualizar `docs/architecture/00-architecture.md`: el ADR-006 dice que los
      avisos son solo un banner al abrir, pero Android ya programa
      notificaciones nativas.
- [ ] Actualizar el README: número de tests (175), estado real de las fases y
      capturas de pantalla.
- [ ] Añadir `CONTRIBUTING.md` (comandos de comprobación y criterios),
      `ROADMAP.md` y `CHANGELOG`/notas de versión.
- [ ] Traducir o unificar el idioma de la documentación (Outfita la tiene en
      inglés; NeveraLista en español) y decidir uno.
- [ ] Añadir capturas reales en `docs/screenshots` y enlazarlas en el README.
- [ ] Añadir licencia o indicar explícitamente que no hay licencia.

---

## Orden sugerido

1. Fase 1 (calidad y CI): es rápida y evita que los cambios siguientes
   introduzcan avisos.
2. Fase 2 (seguridad y privacidad) y Fase 3 (copias): afectan a datos del
   usuario.
3. Fase 4 (firma y release): necesaria antes de distribuir.
4. Fases 5 y 6 (UX e idioma).
5. Fase 7 (documentación) al final, con capturas de la versión final.
