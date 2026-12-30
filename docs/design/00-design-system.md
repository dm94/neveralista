# Design System — NeveraLista

> Tokens y componentes. El tema se define una vez en `src/ui/theme/tokens.ts`
> y todo lo demás lo referencia. Modo claro y oscuro.

## Principios

1. **Verde jade como identidad** (`#1B7A4A` claro / `#4CC38A` oscuro) — propio,
   no heredado de otras apps.
2. **El color comunica frescura**: verde 🟢 / ámbar 🟡 / rojo 🔴 / gris ⚪.
3. **Una tipografía, jerarquía por tamaño y peso.** Nada de fuentes extra.
4. **Componentes pequeños y testeables** sobre tokens, nunca colores sueltos.

## Tokens de color

| Token             | Claro     | Oscuro    | Uso                        |
| ----------------- | --------- | --------- | -------------------------- |
| `bg`              | `#FAFAF7` | `#121412` | Fondo de pantalla          |
| `card`            | blanco    | `#1A1D1A` | Tarjetas y filas           |
| `primary`         | `#1B7A4A` | `#4CC38A` | Acciones principales       |
| `primarySoft`     | `#D9F0E3` | `#1F3A2C` | Fondos suaves de primario  |
| `onBg` / `onCard` | —         | —         | Texto principal/secundario |
| `outline`         | —         | —         | Bordes                     |
| `danger`          | —         | —         | Caducado (🔴), errores     |
| `warning`         | —         | —         | Próximo a caducar (🟡)     |

## Estados de frescura (dominio → UI)

| Estado    | Emoji | Acento de fila | Etiqueta               |
| --------- | ----- | -------------- | ---------------------- |
| `expired` | 🔴    | rojo           | «Caducado hace Nd»     |
| `soon`    | 🟡    | ámbar          | «Caduca en Nd» / «Hoy» |
| `fresh`   | 🟢    | —              | —                      |
| `unknown` | ⚪    | —              | «Sin fecha»            |

## Componentes (`src/ui/components/`)

- **Header** — título de pantalla + acciones con **iconos vectoriales**
  (`icons.tsx`: plus, sliders, chevron, close, minus — dibujados con Views,
  nunca glifos de texto que cada fuente renderiza distinto). Los iconos de
  Añadir/Ajustes del Inventario viven aquí.
- **Card** — contenedor de filas y formularios.
- **Button** — primario/secundario/peligroso.
- **TextInput** — con `error?: string` bajo el campo (validación por campo).
- **Stepper** — cantidad − / valor / +.
- **Chip** — selector de unidad (l/kg/ud…).
- **Toast** — feedback efímero y banner de avisos (auto-descarte con `duration`).
- **EmptyState** — vacío de inventario con CTA a Añadir.

## Accesibilidad

- Emoji **y** texto en los estados de caducidad (no solo color).
- `accessibilityRole="header"` en títulos de sección.
- Áreas táctiles ≥ 44 px en acciones de fila.
