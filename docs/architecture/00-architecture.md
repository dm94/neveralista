# Arquitectura — NeveraLista

> Decisiones técnicas registradas como ADR (contexto → decisión → consecuencias).

## Contexto

Inventario de frigo para un único usuario, sin backend: todos los datos viven en
el dispositivo. Android prioritario; web como canal de desarrollo/CI; iOS aparcado.

## ADR-001: React Native CLI 0.75.4 + TypeScript estricto

- **Contexto**: app móvil sencilla, un solo desarrollador, sin backend.
- **Decisión**: RN CLI (no Expo) con TS estricto (`exactOptionalPropertyTypes`
  incluido), misma matriz probada de Gymbrosaurio (screens 3.34.0,
  gesture-handler 2.18.1, safe-area-context 4.10.9, minSdk 24).
- **Consecuencias**: build nativo solo en CI (no hay JDK local); builds Android
  via GitHub Actions (APK debug como artifact).

## ADR-002: Sin backend, datos locales en AsyncStorage

- **Contexto**: privacidad (fotos → API de visión solo puntual) y cero coste.
- **Decisión**: repositorios sobre AsyncStorage; el **repositorio es el único
  consumidor de storage**; la UI nunca toca AsyncStorage. Claves versionadas
  `neveralista.<entidad>.v1` (ver `data/storage/keys.ts`). El serializador es
  **estricto**: registro inválido → descartado con log (dato corrupto), sin
  migraciones automáticas.
- **Consecuencias**: sin sincronización multi-dispositivo (fuera de alcance).

## ADR-003: Dominio puro

- **Decisión**: `src/domain/` no importa React Native ni storage. Tipos
  (`Product`, `EanRecord`, `AppSettings`), validación (checksum **EAN-13**,
  fechas ISO), frescura (`getExpiryStatus`, `daysUntilExpiry`,
  `sortProductsByExpiry`) y plan de notificaciones (`buildNotificationPlan`).
- **Consecuencias**: el dominio se testea 100 % con Jest sin mocks de RN.

## ADR-004: Visión por API OpenAI-compatible

- **Contexto**: reconocer producto/caducidad/cantidad desde una foto sin depender
  de un proveedor concreto.
- **Decisión**: cliente con `baseUrl` + `apiKey` + `model` configurables en
  Ajustes (OpenAI, OpenRouter, Groq o servidor local). Salida JSON estricta
  validada en cliente; la IA **sugiere**, el humano **confirma** siempre en el
  formulario antes de guardar. La API key solo se persiste si el campo no está
  vacío (enmascarada en UI). Desde 1.0.0 se cifra con Android Keystore
  (`NeveraSecrets.kt`); en web se mantiene solo en memoria y las claves
  antiguas en claro se migran al leerlas. La foto y el EAN se envían solo tras
  confirmación (`AiConsent`).
- **Consecuencias**: sin coste fijo; el usuario pone su propia key.

## ADR-005: EAN — BD local aprendida + Open Food Facts

- **Decisión**: al confirmar un alta con EAN válido se guarda en BD local
  (`EanRecord` con `timesUsed` acumulativo y `lastSeenAt`). Reintroducir un EAN
  conocido pre-rellena **sin IA ni red**. EAN desconocido → consulta a
  **Open Food Facts** (API pública, sin key); si no está, se rellena a mano.
- **Consecuencias**: OFF es solo fuente de sugerencia, nunca autoridad.

## ADR-006: Avisos sin backend

- **Decisión**: el dominio calcula urgencias (`buildNotificationPlan`, horizonte
  de 7 días). En Android se programa una **notificación nativa diaria** a la
  hora elegida (`ReminderReceiver.kt` + AlarmManager) con los productos
  caducados y los que entran en el plazo de aviso. En web se muestra un
  **banner al abrir** con el aviso más urgente (caducados primero). En ambos
  casos hay **dedupe por día natural** (clave UTC en `notificationStateRepository`).

## ADR-007: Navegación con `@react-navigation/stack` (JS puro)

- **Contexto**: `native-stack` arrastra `react-native-screens`, cuyos deep
  imports internos (`react-native/Libraries/...`) no existen en
  react-native-web y rompen `build:web`.
- **Decisión**: pila con `@react-navigation/stack` para todas las plataformas
  (patrón probado en Gymbrosaurio). Pantallas: Inventario (home) → Añadir → Ajustes.

## ADR-008: Metro resolver sin `preferNativePlatform` en web

- **Contexto**: el resolver de Metro prefiere `*.native.ts` **también en web**
  (solo comprueba la plataforma, no si es nativa), por lo que un split
  `pickImage.ts` / `pickImage.native.ts` arrastraba el módulo nativo
  `react-native-image-picker` al bundle web y lo rompía.
- **Decisión**: en `metro.config.js`, los imports relativos en plataforma web se
  resuelven con `preferNativePlatform: false` (`.web.ts` → `.ts`). Verificado
  por grafo de módulos: el bundle web no contiene el picker; el Android sí.
- **Consecuencias**: el split multiplataforma por sufijo `.native.ts` es seguro.

## ADR-009: Descanso de diseño — tema propio, jade

Identidad visual propia (jade `#1B7A4A`), no copiada de otras apps. Tokens en
`src/ui/theme/tokens.ts`; estados de frescura con color de acento por fila.

## ADR-010: Escáner de códigos de barras con `react-native-camera-kit`

- **Contexto**: leer un EAN no requiere IA — el lector de códigos del sistema
  (ML Kit) es nativo, instantáneo, offline y gratis. La IA de visión queda
  reservada para lo que sí la necesita (foto de la etiqueta de caducidad).
- **Decisión**: `react-native-camera-kit@15.0.1` con `scanBarcode` + `onReadCode`
  (API JS estable documentada, similar en versiones posteriores; se pinnea
  exacta para el build nativo). Pantalla dedicada en la pila (`Scan`) que
  devuelve el EAN por callback de ruta; normalización pura testada
  (`normalizeScannedCode`: EAN-13 tal cual, UPC-A/EAN-8 a GTIN-13 equivalente,
  basura/QR → null). Permiso `CAMERA` en manifest; el prompt lo dispara el
  propio `Camera` al montar. En web, pantalla informativa (el bundle web nunca
  arrastra el paquete nativo — ADR-008).
- **Consecuencias**: alta por código en ~1 s sin red; el pipeline
  BD local → Open Food Facts es el mismo para EAN tecleado y escaneado.
