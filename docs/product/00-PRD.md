# PRD — NeveraLista MVP

## Problema

La comida se caduca en la nevera sin que nos demos cuenta: se compra dos veces
lo mismo, se tira comida y no hay forma sencilla de saber qué hay y qué vence.

## Visión

Una app de frigo **offline-first, sin backend ni cuentas**: fotografías el
producto, la IA sugiere nombre/caducidad/cantidad, tú confirmas, y la app te
avisa antes de que caduque. Con soporte de códigos de barras para repetir altas
en un segundo.

## Usuarios y alcance

- **Un usuario**, un hogar, datos solo en el dispositivo (privacidad por diseño).
- **Android** prioritario; web como canal de desarrollo; iOS aparcado (fase 2+).

## Funcionalidad del MVP

| #   | Capacidad                                                                                                                          | Prioridad |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Inventario con estado de caducidad (🟢 🟡 🔴 ⚪) ordenado por urgencia                                                             | Must      |
| 2   | Alta por foto → sugerencia IA → **confirmación humana editable**                                                                   | Must      |
| 3   | Alta manual (nombre, cantidad/unidad, fecha, EAN opcional)                                                                         | Must      |
| 4   | EAN: **escaneo con la cámara** (lector nativo) o tecleado; BD local aprendida → pre-relleno sin red; si es nuevo → Open Food Facts | Must      |
| 5   | Consumir (resta 1, elimina al agotar) y Quitar productos                                                                           | Must      |
| 6   | Ajustes: API OpenAI-compatible de visión, días y hora de aviso                                                                     | Must      |
| 7   | Aviso al abrir con lo más urgente, dedupe por día natural                                                                          | Must      |

## Fuera de alcance (fase 2)

- Notificaciones nativas con la app cerrada (notifee)
- Recetas con el contenido del frigo
- Multiusuario, sincronización en la nube, iOS

## Principios

1. **La IA sugiere, el humano confirma.** Nunca se guarda nada sin revisión.
2. **Sin backend.** Todo local; las únicas llamadas de red son la API de visión
   (configurable) y Open Food Facts (pública, sin key).
3. **Dato corrupto → se descarta**, sin migraciones silenciosas.
