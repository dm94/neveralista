# NeveraLista Android distribution

Package `com.neveralista` · version 1.0.1 · code 2

## First release

- [x] Configure the dedicated Android signing key and four Actions secrets.
- [x] Publish [v1.0.0](https://github.com/dm94/neveralista/releases/tag/v1.0.0) after CI passed. [GitHub Actions](https://github.com/dm94/neveralista/actions/runs/52860994380) signs both packages and retains the AAB and SHA256SUMS in play-bundle for seven days.
- [x] Archive the signed artifacts and verify both checksums and the certificate SHA-256 `112fa84f664f840e422bbb3e6de0a0921d077e3f299cbabb6d7109ec2006d410`. The public APK installed over the locally signed build on a 16 KB Android emulator.
- [ ] Keep an independent offline backup of the signing key and recoverable credentials.
- [ ] Test manual entry offline, barcode consent, photo recognition, reminders and backup restoration with sample data.

## Distribution channels

- [GitHub Pages](https://dm94.github.io/neveralista/) uses main /docs. Check the [privacy page](https://dm94.github.io/neveralista/privacy/) and [Obtainium guide](https://dm94.github.io/neveralista/obtainium/) after changes.
- [x] Verify the QR code and import the GitHub source in Obtainium 1.7.6. It identified v1.0.0 as installed and latest, with the expected certificate and app-release.apk.
- [ ] Test an upgrade through Obtainium when the next version ships.
- [x] Prepare six 1080 × 1920 screenshots per language, a 512 × 512 store icon and localized 1024 × 500 feature graphics. See the [Play listing](docs/play/listing.md) and [Uptodown listing](docs/play/uptodown.md).
- [x] Use the store artwork for adaptive and legacy Android launcher icons in 1.0.1.
- [ ] Use the signed AAB for Play and the same GitHub APK for Uptodown. Review signing compatibility, privacy disclosures, audience and ratings before submission.

## Store copy

### English

**Track expiry dates and keep a shopping list, even offline.**

See which groceries to use first and choose when to receive a daily reminder. Add products by hand, scan a barcode or connect your own vision provider to read a label. Review suggestions before saving. Keep your shopping list on your phone and export a backup when you change devices.

### Español

**Controla las caducidades y lleva tu lista de la compra sin conexión.**

Consulta qué alimentos conviene gastar primero y elige la hora del aviso diario. Añade productos a mano, escanea un código de barras o conecta tu propio proveedor de IA para leer etiquetas. Revisa las sugerencias antes de guardarlas. Lleva la lista de la compra en el móvil y exporta una copia al cambiar de dispositivo.

## 1.2 pre-submission review

The [Play listing](docs/play/listing.md) and [Uptodown listing](docs/play/uptodown.md) are drafts. Keep the published 1.0.1 downloads and screenshots until the new binaries are released.

- Compare the installed app signing certificate with the SHA-256 above before testing upgrades. To support updates between stores, enroll the existing app signing key in [Play App Signing](https://developer.android.com/studio/publish/app-signing). The upload certificate alone cannot establish compatibility. Verify the Play-delivered APK, not only the uploaded AAB.
- Increment the version code above 2 and align the version name and tag before release. Verify the production signatures, 16 KB alignment and checksums from the release workflow. A local test certificate cannot update public installs.
- Review [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) against the release build. Manual inventory, shopping, templates and reminders are local. Optional requests transmit a barcode to Open Food Facts or a selected photo and authentication to a user-configured provider. Check provider retention and IP handling before claiming ephemeral processing. Users choose recipients for plain JSON backups and shopping lists. The app excludes settings and API keys from backups.
- Confirm the [target audience](https://support.google.com/googleplay/android-developer/answer/9285070) with the publisher. The listing addresses people managing household groceries. It does not market to children. Complete the [content rating questionnaire](https://support.google.com/googleplay/android-developer/answer/9859655) for the actual build, including optional network features and external sharing. Record the assigned ratings in each console before submission.
