# NeveraLista Android distribution

Package `com.neveralista` · version 1.0.0 · code 1

## First release

- [ ] Confirm whether a signing key already exists for this package. Preserve it for updates. For a first key, keep an offline backup outside Git.
- [ ] Configure Actions secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_PASSWORD`.
- [ ] Check CI on the release commit. Test manual entry offline, barcode consent, photo recognition, reminders and backup restoration with sample data.
- [ ] Publish tag v1.0.0 as a GitHub release. The release workflow attaches the signed APK and retains the signed AAB and SHA256SUMS in the play-bundle artifact for seven days. Archive these and the certificate fingerprint.
- [ ] Verify the downloaded APK against SHA256SUMS and install it on a clean device.

## Distribution channels

- [ ] Decide repository visibility before offering public downloads. For Pages use main /docs, replace the preparation notices with the verified download link and check the home, privacy and Obtainium pages over HTTPS before setting the homepage.
- [ ] Test Obtainium import and subsequent updates from https://github.com/dm94/neveralista.
- [ ] Capture English and Spanish screenshots using sample products. Prepare a 512 × 512 icon and 1024 × 500 graphic.
- [ ] Use the signed AAB for Play and the same GitHub APK for Uptodown. Review signing compatibility, privacy disclosures, audience and ratings before submission.

## Store copy

### English

**Track expiry dates and keep a shopping list, even offline.**

See which groceries to use first and choose when to receive a daily reminder. Add products by hand, scan a barcode or connect your own vision provider to read a label. Review suggestions before saving. Keep your shopping list on your phone and export a backup when you change devices.

### Español

**Controla las caducidades y lleva tu lista de la compra sin conexión.**

Consulta qué alimentos conviene gastar primero y elige la hora del aviso diario. Añade productos a mano, escanea un código de barras o conecta tu propio proveedor de IA para leer etiquetas. Revisa las sugerencias antes de guardarlas. Lleva la lista de la compra en el móvil y exporta una copia al cambiar de dispositivo.
