# Catálogo de pantallas — NeveraLista

> Fuente de verdad de la navegación: `src/app/navigation/` (stack JS puro con
> `@react-navigation/stack` — ver ADR-007 en arquitectura).

## Mapa

```
Inventario (HOME)
├── Añadir → menú { Foto | Manual | Escanear código } → Formulario de confirmación
│              └── Escanear → Escáner (cámara) → vuelve con el EAN
└── Ajustes
```

Pila sin tabs en el MVP. Las pantallas llevan `Header` del design system; el
stack no muestra cabecera propia (`headerShown: false`).

## 1. Inventario (`InventoryScreen`, HOME)

- **Cabecera**: título «Inventario» + icono plus (Añadir) + icono sliders
  (Ajustes), vectoriales vía `src/ui/components/icons.tsx`.
- **Lista** (`FlatList`): filas ordenadas por caducidad — caducados primero,
  después por fecha ascendente, sin fecha al final.
- **Fila**: emoji de estado (🔴🟡🟢⚪) · nombre · cantidad con unidad ·
  etiqueta «Caduca en 3d» / «Caducado hace 1d» · acento de color por estado.
- **Acciones de fila**: **Consumir** (resta 1; elimina al llegar a 0) y **Quitar**.
- **Vacío**: `EmptyState` con CTA a Añadir.

## 2. Añadir (`AddProductScreen`)

- **Menú de modo**: 📷 **Foto** (tarjeta principal) · ⌨️ **Manual**.
- **Flujo Foto**: pickImage (galería nativa en Android; `<input type=file>` en
  web) → `recognizeProduct` con los ajustes del usuario → formulario editable
  pre-relleno + toast informativo. La IA nunca guarda sola.
- **Flujo Manual**: nombre, cantidad (Stepper), unidad (Chips), fecha de
  caducidad, EAN opcional **con botón «📷 Escanear con la cámara»** (abre la
  pantalla de escaneo; el EAN vuelve al mismo campo).
  - EAN (tecleado o escaneado): **BD local aprendida** → pre-relleno instantáneo;
    si no está → **Open Food Facts** → pre-relleno si `found`; si no → nada, el
    código queda en el campo para completar a mano.
- **Guardar**: valida por campo (`TextInput.error`), guarda el `Product`,
  aprende el EAN (best-effort, `timesUsed` acumulativo) y vuelve al Inventario.

## 3. Escáner (`BarcodeScannerScreen`)

- **Cámara a pantalla completa** con `react-native-camera-kit` (lector nativo
  ML Kit, sin IA ni red), marco y línea láser en color primario, leyenda
  «Apunta al código de barras del envase».
- **Anti-doble-lectura**: el primer EAN-13 válido cierra la pantalla; lecturas
  repetidas y códigos ajenos (QR, URLs) se ignoran.
- **Devolución por callback de ruta**: `onCode(ean)` → vuelve a Añadir y dispara
  el pipeline EAN (BD local → OFF) igual que teclearlo.
- **Web**: pantalla informativa (sin cámara del sistema en el MVP Android-first).
- **Permiso**: `android.permission.CAMERA` en el manifest; el prompt del sistema
  lo dispara el propio `Camera` al montar.

## 4. Ajustes (`SettingsScreen`)

- **Visión IA**: URL base, modelo, API key (enmascarada; solo se persiste si el
  campo no está vacío).
- **Avisos**: días de antelación (0–30) y hora del día (0–23).
- **Guardar**: validación en caliente por campo; solo guarda si todo es válido;
  toast de confirmación/error.

## Banner de avisos (overlay en App root)

`Toast` no bloqueante sobre cualquier pantalla al abrir la app, con el aviso
más urgente (caducados primero). Desaparece solo (`duration`) o al tocarlo.
