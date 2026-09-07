// ─── Inventory — lógica pura (NeveraLista) ──────────────────────────────────
// Sin React: funciones puras y acciones que la InventoryScreen consume.
// Las acciones reciben los repositorios INYECTADOS (ProductRepository del
// factory) para que los tests validen las llamadas exactas a save/remove con
// mocks, sin storage real ni React.

import type { AppSettings, ExpiryStatus, Product } from '../../domain/types';
import { getExpiryStatus, sortProductsByExpiry } from '../../domain/freshness';
import { expiryLabel } from '../../services/notifications';
import type { ProductRepository } from '../../data/repositories/types';

// ─── Filas del listado ───────────────────────────────────────────────────────

/** Acento visual de una fila según su estado de caducidad. */
export type RowAccent = 'primary' | 'accent' | 'danger';

/** Fila de la lista de inventario: producto + estado + presentación. */
export interface InventoryRow {
  readonly product: Product;
  readonly expiryStatus: ExpiryStatus;
  /** Emoji de estado: 🟢 ok · 🟡 soon · 🔴 expired · ⚪ none. */
  readonly emoji: string;
  /** Etiqueta de caducidad («Caduca en 3d», «Caducado hace 1d», «Sin fecha»). */
  readonly expiryText: string;
  /** Acento para Card.accent (primario/ámbar/rojo; `none` sin fecha). */
  readonly accent: RowAccent | 'none';
  /** Cantidad formateada («2 unit», «500 g»). */
  readonly quantityText: string;
}

/** Emoji de estado para una fila (los del PRD: 🟢🟡🔴; ⚪ sin fecha). */
export function statusEmoji(status: ExpiryStatus): string {
  switch (status) {
    case 'ok':
      return '🟢';
    case 'soon':
      return '🟡';
    case 'expired':
      return '🔴';
    case 'none':
      return '⚪';
  }
}

/** Mapa estado → acento de Card para la fila. */
export function statusAccent(status: ExpiryStatus): RowAccent | 'none' {
  switch (status) {
    case 'ok':
      return 'primary';
    case 'soon':
      return 'accent';
    case 'expired':
      return 'danger';
    case 'none':
      return 'none';
  }
}

/**
 * Texto de cantidad para la fila: número compacto (quita el «.0» de los
 * floats) + unidad. Los grams/kilos/ml/litros se muestran con su unidad
 * tras el número; `unit`/`pack` se muestran como sufijo también (1 unit).
 */
export function formatQuantity(value: number, unit: string): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} ${unit}`;
}

/**
 * Construye las filas del inventario a partir de los productos crudos:
 * orden por caducidad (sortProductsByExpiry) + presentación por fila.
 */
export function buildInventoryRows(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
): readonly InventoryRow[] {
  const sorted = sortProductsByExpiry(products, nowMs);
  return sorted.map((product) => {
    const expiryStatus = getExpiryStatus(product, settings, nowMs);
    const label = expiryLabel(product, nowMs);
    return {
      product,
      expiryStatus,
      emoji: statusEmoji(expiryStatus),
      expiryText: label.text,
      accent: statusAccent(expiryStatus),
      quantityText: formatQuantity(product.quantity.value, product.unit),
    };
  });
}

// ─── Acciones ────────────────────────────────────────────────────────────────

/** Dependencias inyectables de las acciones del inventario. */
export interface InventoryActionsDeps {
  readonly productRepository: ProductRepository;
}

/**
 * Consumir 1 unidad de un producto:
 *  - value > 1 → `save` con value − 1 (respetando el resto de campos).
 *  - value ≤ 1 → `remove` (el producto se agotó).
 */
export async function consumeProduct(
  product: Product,
  deps: InventoryActionsDeps,
): Promise<void> {
  if (product.quantity.value <= 1) {
    await deps.productRepository.remove(product.id);
    return;
  }
  await deps.productRepository.save({
    ...product,
    quantity: { value: product.quantity.value - 1 },
  });
}

/** Quitar un producto del inventario (elimina por id). */
export async function removeProduct(
  product: Product,
  deps: InventoryActionsDeps,
): Promise<void> {
  await deps.productRepository.remove(product.id);
}
