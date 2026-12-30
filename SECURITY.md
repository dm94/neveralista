# Seguridad y privacidad

Para soporte o solicitudes de privacidad: [support@deeme.dev](mailto:support@deeme.dev).

No publiques fotos, copias de seguridad, API keys ni credenciales de firma en issues o pull requests. Informa de vulnerabilidades de forma privada con la opción **Report a vulnerability** de GitHub si está disponible. Si no, pide al mantenedor un canal privado sin revelar el fallo.

## Manejo de datos

El inventario, la base de códigos de barras y los ajustes son locales. Limpiar el almacenamiento o desinstalar la app puede borrarlos. Las copias JSON no están cifradas. Guárdalas en un lugar privado.

El reconocimiento de fotos envía la foto al endpoint de visión configurado. Usa un endpoint HTTPS de confianza. La consulta de códigos de barras envía el EAN a Open Food Facts solo tras confirmar. La versión 1.0.0 cifra la API key guardada con Android Keystore y en web la mantiene en memoria. Una migración fallida puede dejar la clave antigua en el almacenamiento hasta que se reintente o se borre. Usa una key restringida y bórrala en dispositivos compartidos.

Las copias exportadas no incluyen la API key.

## Distribución Android

Los builds hasta la versión 0.0.1 usaban la keystore de depuración. Trátala como pública y no la uses para distribuir. Exporta tus datos antes de desinstalar un build anterior: Android exige una instalación limpia si cambia el certificado de firma.

El CI produce un APK y un AAB sin firmar, y `scripts/verify-android-release.py` comprueba su contenido. Para distribuir, guarda una keystore propia en un lugar seguro y define estos secretos en GitHub Actions:

| Secreto                   | Valor                        |
| ------------------------- | ---------------------------- |
| ANDROID_KEYSTORE_BASE64   | Keystore en base64           |
| ANDROID_KEY_ALIAS         | Alias de la entrada de firma |
| ANDROID_KEYSTORE_PASSWORD | Contraseña de la keystore    |
| ANDROID_KEY_PASSWORD      | Contraseña de la entrada     |

El workflow `release.yml` verifica el APK y el AAB, firma ambos con la clave de distribución, publica el APK en la release y guarda el AAB como artifact durante 7 días. Publica solo tags revisados y no incluyas secretos en los binarios.
