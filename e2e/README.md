# Android smoke test

Use an English Android emulator with an empty isolated installation and the stock DocumentsUI picker. From the repository root, run the following in PowerShell.

```powershell
Push-Location android
.\gradlew.bat --offline -I ../e2e/isolated.gradle :app:assembleDebug -PreactNativeArchitectures=x86_64
Pop-Location
adb -s emulator-5554 install android/app/build/outputs/apk/debug/app-debug.apk
python e2e/android_smoke.py emulator-5554
```

The test temporarily enables airplane mode, creates and edits a product, consumes and restores it, adds it to shopping, checks it off and exports a file. Choose Downloads if prompted. Note the generated JSON filename. The test restores the previous airplane mode in a finally block.

To test a clean restore, uninstall only the disposable package `com.neveralista.poc102` from the emulator, reinstall the same debug APK, and run `python e2e/android_smoke.py emulator-5554 NeveraLista-EXAMPLE.json` with the actual filename. The picker should open in Recents or Downloads. The script checks the preview and both lists after confirmation. It never uses the production package.
