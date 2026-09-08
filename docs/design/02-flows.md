# Flujos principales — NeveraLista

> Referencia a pantallas: `01-screens.md`. Dominio: `src/domain/` (puro).

## 1. Alta por foto (flujo estrella)

```
Inventario → [+] → Añadir (menú)
  → 📷 Foto
      → pickImage (galería; <input type=file> en web)      [cancelable]
      → recognizeProduct(base64, settings)                 [API OpenAI-compatible]
          OK    → formulario pre-rellenado (editable) + toast «Revisa y guarda»
          error → toast de error (sin API configurada, red, JSON inválido…)
  → Usuario revisa/edita → Guardar
      → validateProductForm
      → productRepository.save(Product)
      → si EAN válido → eanRepository.upsert (timesUsed + 1)   [best-effort]
      → navigate(Inventario)
```

Regla: **la IA sugiere, el humano confirma.** Ninguna escritura sin formulario
visible.

## 2. Alta manual con EAN

```
Inventario → [+] → ⌨️ Manual
  → escribir EAN → blur:
      BD local (getByEan)            → match    → pre-relleno instantáneo  [sin red]
      no match → Open Food Facts     → found    → pre-relleno del nombre
                                       notfound → seguir a mano
  → Guardar (igual que flujo 1; el EAN queda aprendido para la próxima)
```

## 3. Consumir / Quitar

```
Fila de Inventario
  → [Consumir] → quantity − 1
        quantity > 0 → save (persistente)
        quantity = 0 → remove (el producto desaparece)
  → [Quitar]   → confirmación → remove
```

## 4. Aviso al abrir (banner)

```
Arranque de App
  → openAppSync(products, settings):
      buildNotificationPlan (horizonte 7 días, slots futuros incluidos)
      → filtrar no notificados HOY (dedupe por día natural, clave UTC)
      → persistir estado (notificationStateRepository)
      → entrada más urgente (caducados primero) → bannerMessage
  → banner Toast no bloqueante (se cierra solo)
  → fallo de storage/red → sin banner, la app abre igualmente
```

El plan completo con slots futuros queda expuesto para la fase 2
(notificaciones nativas con notifee: misma lógica de dominio, nueva entrega).

## 5. Robustez de datos

```
Arranque / lectura de storage
  → JSON inválido o forma desconocida → descartar registro con log
  → la app arranca con lo válido (nunca crash por dato corrupto)
```
