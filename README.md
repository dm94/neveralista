# NeveraLista

See what’s in your fridge, what expires next and what to buy on your next trip. NeveraLista works offline on Android, with no account required. Available in English and Spanish.

**[Download the Android APK](https://github.com/dm94/neveralista/releases/latest/download/app-release.apk)** · [Install with Obtainium](https://dm94.github.io/neveralista/obtainium/) · [Release notes](https://github.com/dm94/neveralista/releases/latest) · [Website](https://dm94.github.io/neveralista/)

<p>
  <img src="docs/play/screenshots/en/01-inventory.png" width="30%" alt="Fridge inventory sorted by expiry date">
  <img src="docs/play/screenshots/en/02-shopping.png" width="30%" alt="Shopping list with pending and purchased items">
  <img src="docs/play/screenshots/en/04-add.png" width="30%" alt="Options to add food by photo, barcode or manual entry">
</p>

## From the grocery bag to the next shopping trip

1. **Add your groceries.** Tap **+** and enter a name, quantity and expiry date. You can also scan a barcode or take a photo of the label. Review and edit the details before saving.
2. **See what to use first.** The inventory puts expired items first, followed by those expiring soonest. Products without a date stay at the bottom.
3. **Set a daily reminder.** In Settings, choose a time and how many days in advance to get a warning. Allow Android notifications to receive a summary of expired and soon-to-expire items.
4. **Restock as you go.** Update quantities as you use things up. Add items to your shopping list directly from the inventory and check them off at the store.

## Your data and optional online features

Your inventory, shopping list and reminders work offline. NeveraLista stores your data on your device. **Before switching phones or uninstalling**, export a JSON backup from Settings. You can import it on the new device.

- **Barcodes.** NeveraLista remembers products you’ve saved with a barcode. For an unfamiliar code, you can approve a lookup on [Open Food Facts](https://world.openfoodfacts.org/) or enter the details yourself.
- **Photo recognition.** Configure an OpenAI-compatible vision service in Settings. You choose whether to send each photo to that service. It can suggest a product name, quantity and expiry date. Always check the date against the label.

[Privacy policy](https://dm94.github.io/neveralista/privacy/) · [Report a security issue](SECURITY.md)

## Development

NeveraLista uses React Native, TypeScript and Jest. To run it locally, install Node.js 20 or later and run `npm ci` from the repository root.

### Android

Set up the Android SDK and JDK, then connect a device or start an emulator.

```sh
npm run android
```

For a debug APK, run `npm run android:apk:debug` and start Metro with `npm run dev`. For a standalone build, run `npm run android:apk`. The output at `android/app/build/outputs/apk/release/app-release-unsigned.apk` needs signing before installation.

### Web

```sh
npm run build:web
npm run web
```

The web version uses a file picker for photos and shows expiry alerts when you open the app.

See the [contributing guide](CONTRIBUTING.md) for tests and code checks, and the [Android distribution guide](ANDROID_DISTRIBUTION.md) for signing and publishing.
