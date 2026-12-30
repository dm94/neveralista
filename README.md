# NeveraLista

Inventario de frigo con **foto → IA → confirmación**, avisos de caducidad y
códigos de barras (EAN). **MVP offline-first:** sin backend, sin cuentas, un
usuario, datos locales en el móvil.

> Stack: React Native CLI 0.75.4 + TypeScript estricto + React Native Web + Jest.

---

## Estado — MVP (fases A + B mergeadas a `main`)

La app es navegable de punta a punta. **182 tests en verde**, CI 4/4 (lint,
typecheck, tests, build web + APK Android).

### Features funcionando

| Capacidad       | Detalle                                                                                                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventario      | Productos ordenados por caducidad (caducados primero, sin fecha al final) con estado 🟢 🟡 🔴 ⚪ y etiqueta («Caduca en 3d»). Acciones **Consumir** (resta 1, elimina al agotar) y **Quitar**                                                 |
| Añadir por foto | Galería (nativa en Android, `<input type=file>` en web) → IA de visión sugiere nombre/caducidad/cantidad → **el humano confirma y edita** antes de guardar                                                                                    |
| Añadir manual   | Nombre, cantidad con unidad, fecha, EAN opcional                                                                                                                                                                                              |
| EAN             | **Escaneo con la cámara** (lector nativo, sin IA) o tecleado. BD local aprendida (pre-relleno instantáneo, sin red) → si es nuevo, **Open Food Facts**; al guardar se aprende el registro local (`timesUsed` acumulativo)                     |
| Ajustes         | API OpenAI-compatible de visión (URL base, modelo, API key enmascarada), días de aviso (0–30), hora (0–23)                                                                                                                                    |
| Avisos          | Android programa un resumen diario a la hora local elegida con los productos caducados y los que entran en el plazo de aviso. Requiere permiso de notificaciones. El ahorro de batería puede retrasarlo. En web se muestra el aviso al abrir. |
| Edición         | Toca un producto para modificarlo. Introduce la cantidad con el teclado y la fecha en formato DD/MM/AAAA.                                                                                                                                     |

### Fuera del MVP (fase 2)

- Recetas con lo que hay en el frigo
- iOS (aparcado; el scaffolding se regenera con `npx react-native init` si se retoma)

---

## Ejecutar

```bash
npm install

# Tests, tipos, lint
npm test
npm run typecheck
npm run typecheck:tests
npm run lint:check
npm run format:check

# Web (bundle estático + servidor de desarrollo)
npm run build:web
npm run web

# Android conectado (requiere JDK/SDK + dispositivo/emulador)
npm run android

# Crear APK release standalone (JS+Hermes embebidos; no necesita Metro)
npm run android:apk
# Salida: android/app/build/outputs/apk/release/app-release-unsigned.apk

# Crear APK debug (para desarrollo con Metro)
npm run android:apk:debug
# Salida: android/app/build/outputs/apk/debug/app-debug.apk

# Instalar el release en un dispositivo conectado (opcional)
adb install -r android/app/build/outputs/apk/release/app-release-unsigned.apk
```

## Arquitectura (resumen)

```
src/
  domain/       # Puro: tipos, validación (EAN-13, fechas), frescura, plan de avisos
  data/         # Repositorios AsyncStorage (repositorio = único consumidor de storage)
  services/     # Clientes externos: visión (OpenAI-compatible), Open Food Facts
  ui/           # Pantallas, componentes (design system), tokens de tema
  app/          # Navegación (stack JS puro) y App root
```

Reglas: el dominio no importa RN ni storage; las pantallas no tocan AsyncStorage
directamente (van a repositorios); la IA **sugiere**, el humano confirma.
Docs completos en `docs/`.
