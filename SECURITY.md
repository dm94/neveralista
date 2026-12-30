# Security and privacy

For support or privacy requests: [support@deeme.dev](mailto:support@deeme.dev).

Do not publish photos, backups, API keys or signing credentials in issues or pull requests. Report vulnerabilities privately using GitHub's **Report a vulnerability** option if available. Otherwise, ask the maintainer for a private channel without revealing the flaw.

## Data handling

The inventory, barcode database and settings are local. Clearing storage or uninstalling the app may delete them. JSON backups are not encrypted. Keep them in a private place.

Photo recognition sends the photo to the configured vision endpoint. Use a trusted HTTPS endpoint. Barcode lookup sends the EAN to Open Food Facts only after confirmation. Version 1.0.0 encrypts the saved API key with Android Keystore; on web it stays in memory. A failed migration may leave the old key in storage until retried or deleted. Use a restricted key and delete it on shared devices.

Exported backups do not include the API key.

## Android distribution

Builds up to version 0.0.1 used the debug keystore. Treat it as public and do not use it for distribution. Export your data before uninstalling an older build: Android requires a clean install if the signing certificate changes.

CI produces an unsigned APK and AAB, and `scripts/verify-android-release.py` checks their contents. To distribute, keep your own keystore in a safe place and define these secrets in GitHub Actions:

| Secret                    | Value              |
| ------------------------- | ------------------ |
| ANDROID_KEYSTORE_BASE64   | Keystore in base64 |
| ANDROID_KEY_ALIAS         | Signing key alias  |
| ANDROID_KEYSTORE_PASSWORD | Keystore password  |
| ANDROID_KEY_PASSWORD      | Key password       |

The `release.yml` workflow verifies the APK and AAB, signs both with the distribution key, publishes the APK to the release and stores the AAB as an artifact for 7 days. Publish only reviewed tags and do not include secrets in binaries.
