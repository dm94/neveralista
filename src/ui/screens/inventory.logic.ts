import type {AppSettings, ExpiryStatus, Product} from '../../domain/types';
import {getExpiryStatus, sortProductsByExpiry} from '../../domain/freshness';
import {expiryLabel} from '../../services/notifications';
import type {ProductRepository} from '../../data/repositories/types';
export type RowAccent = 'primary' | 'accent' | 'danger';
export interface InventoryRow {
  readonly product: Product;
  readonly expiryStatus: ExpiryStatus;
  readonly emoji: string;
  readonly expiryText: string;
  readonly accent: RowAccent | 'none';
  readonly quantityText: string;
}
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
export function formatQuantity(value: number, unit: string): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} ${unit}`;
}
export function buildInventoryRows(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
): readonly InventoryRow[] {
  const sorted = sortProductsByExpiry(products, nowMs);
  return sorted.map(product => {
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
export interface InventoryActionsDeps {
  readonly productRepository: ProductRepository;
}
export async function consumeProduct(product: Product, deps: InventoryActionsDeps): Promise<void> {
  if (product.quantity.value <= 1) {
    await deps.productRepository.remove(product.id);
    return;
  }
  await deps.productRepository.save({
    ...product,
    quantity: {
      value: product.quantity.value - 1,
    },
  });
}
export async function removeProduct(product: Product, deps: InventoryActionsDeps): Promise<void> {
  await deps.productRepository.remove(product.id);
}
