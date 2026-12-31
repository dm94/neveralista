# NeveraLista

[Download APK](https://github.com/dm94/neveralista/releases/latest/download/app-release.apk) · [Website](https://dm94.github.io/neveralista/) · [Obtainium](https://dm94.github.io/neveralista/obtainium/)

Fridge inventory with **photo → AI → confirmation**, expiry alerts and
barcodes (EAN). **Offline-first MVP:** no backend, no accounts, one
user, data stored locally on the device.

> Stack: React Native CLI 0.77.3 + strict TypeScript + React Native Web + Jest.

---

## Android 1.0.1

[Distribution checklist](ANDROID_DISTRIBUTION.md) · [Privacy](https://dm94.github.io/neveralista/privacy/) · [Security](SECURITY.md)

Keep an inventory and shopping list in English or Spanish. Export and restore local JSON backups.

### Working features

| Capability   | Detail                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory    | Products sorted by expiry (expired first, no date last) with status 🟢 🟡 🔴 ⚪ and label («Expires in 3d»). Actions **Consume** (subtract 1, remove when empty) and **Remove**                                             |
| Add by photo | Camera or gallery (native on Android, `<input type=file>` on web) → vision AI suggests name/expiry/quantity → **the human confirms and edits** before saving                                                                |
| Manual add   | Name, quantity with unit, date, optional EAN                                                                                                                                                                                |
| EAN          | **Scan with the camera** (native reader, no AI) or typed. Learned local DB (instant pre-fill, no network) → if new, confirm a lookup with **Open Food Facts**; on save the local record is learned (`timesUsed` cumulative) |
| Settings     | OpenAI-compatible vision API (base URL, model, masked API key), alert days (0–30), hour (0–23)                                                                                                                              |
| Alerts       | Android schedules a daily summary at the chosen local time with expired products and those within the alert window. Requires notification permission. Battery saver may delay it. On web the alert shows when opening.      |
| Editing      | Tap a product to change it. Enter the quantity with the keyboard and the date in DD/MM/YYYY format.                                                                                                                         |

### Out of MVP (phase 2)

- Recipes from fridge contents
- iOS (parked; scaffolding regenerates with `npx react-native init` if resumed)

---

## Run

```bash
npm install

# Tests, types, lint
npm test
npm run typecheck
npm run typecheck:tests
npm run lint:check
npm run format:check

# Web (static bundle + dev server)
npm run build:web
npm run web

# Connected Android (requires JDK/SDK + device/emulator)
npm run android

# Build standalone release APK (JS+Hermes embedded; no Metro needed)
npm run android:apk
# Output: android/app/build/outputs/apk/release/app-release-unsigned.apk

# Build debug APK (for development with Metro)
npm run android:apk:debug
# Output: android/app/build/outputs/apk/debug/app-debug.apk

# Install the signed APK downloaded from a release
adb install -r app-release.apk
```

## Architecture (summary)

```
src/
  domain/       # Pure: types, validation (EAN-13, dates), freshness, alert plan
  data/         # AsyncStorage repositories (repository = only storage consumer)
  services/     # External clients: vision (OpenAI-compatible), Open Food Facts
  ui/           # Screens, components (design system), theme tokens
  app/          # Navigation (pure JS stack) and App root
```

Rules: domain imports neither RN nor storage; screens never touch AsyncStorage
directly (they go through repositories); AI **suggests**, human confirms.
