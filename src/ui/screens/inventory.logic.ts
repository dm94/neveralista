import {formatQuantity as formatLocalizedQuantity} from '../i18n/units';
import {t, type TFunction} from '../../i18n';
import type {AppSettings, ExpiryStatus, Product} from '../../domain/types';
import {getExpiryStatus, sortProductsByExpiry} from '../../domain/freshness';
import {expiryLabel} from '../../services/notifications';
import type {ProductRepository} from '../../data/repositories/types';
import type {InventoryFilter, InventorySort} from '../../domain/inventoryView';
export {
  DEFAULT_INVENTORY_VIEW,
  INVENTORY_FILTERS,
  INVENTORY_SORTS,
  isInInventoryViewDefault,
  isInventoryFilter,
  isInventorySort,
} from '../../domain/inventoryView';
export type {InventoryFilter, InventorySort} from '../../domain/inventoryView';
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
export function formatQuantity(
  value: number,
  unit: Product['unit'],
  translate: TFunction = t,
): string {
  const rounded = Math.round(value * 100) / 100;
  return formatLocalizedQuantity(rounded || value, unit, translate);
}
export function buildInventoryRows(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
  translate: TFunction = t,
): readonly InventoryRow[] {
  const sorted = sortProductsByExpiry(products, nowMs);
  return sorted.map(product => {
    const expiryStatus = getExpiryStatus(product, settings, nowMs);
    const label = expiryLabel(product, nowMs, translate);
    return {
      product,
      expiryStatus,
      emoji: statusEmoji(expiryStatus),
      expiryText: label.text,
      accent: statusAccent(expiryStatus),
      quantityText: formatQuantity(product.quantity.value, product.unit, translate),
    };
  });
}
export interface InventoryCounts {
  readonly all: number;
  readonly expired: number;
  readonly soon: number;
  readonly ok: number;
  readonly none: number;
  readonly attention: number;
}
export interface InventoryStatusGroup {
  readonly status: ExpiryStatus;
  readonly rows: readonly InventoryRow[];
}
const STATUS_ORDER: readonly ExpiryStatus[] = ['expired', 'soon', 'ok', 'none'];
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
export function countInventoryStatuses(rows: readonly InventoryRow[]): InventoryCounts {
  const counts = {
    all: rows.length,
    expired: 0,
    soon: 0,
    ok: 0,
    none: 0,
  };
  for (const row of rows) {
    counts[row.expiryStatus] += 1;
  }
  return {
    ...counts,
    attention: counts.expired + counts.soon,
  };
}
export function filterInventoryRows(
  rows: readonly InventoryRow[],
  filter: InventoryFilter,
  query: string,
): readonly InventoryRow[] {
  const normalizedQuery = normalizeSearchText(query);
  return rows.filter(row => {
    if (filter !== 'all' && row.expiryStatus !== filter) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    return normalizeSearchText(row.product.name).includes(normalizedQuery);
  });
}
export function sortInventoryRows(
  rows: readonly InventoryRow[],
  sort: InventorySort,
): readonly InventoryRow[] {
  if (sort === 'expiry') {
    return rows;
  }
  const indexed = rows.map((row, index) => ({
    row,
    index,
  }));
  indexed.sort((a, b) => {
    if (sort === 'name') {
      const order = normalizeSearchText(a.row.product.name).localeCompare(
        normalizeSearchText(b.row.product.name),
      );
      return order !== 0 ? order : a.index - b.index;
    }
    const diff = b.row.product.addedAt - a.row.product.addedAt;
    return diff !== 0 ? diff : a.index - b.index;
  });
  return indexed.map(entry => entry.row);
}
export function groupInventoryRowsByStatus(
  rows: readonly InventoryRow[],
): readonly InventoryStatusGroup[] {
  return STATUS_ORDER.map(status => ({
    status,
    rows: rows.filter(row => row.expiryStatus === status),
  })).filter(group => group.rows.length > 0);
}
export interface InventoryActionsDeps {
  readonly productRepository: ProductRepository;
}
export function remainingQuantity(total: number, amount: number): number | null {
  if (!Number.isFinite(amount) || amount <= 0 || amount > total) {
    return null;
  }
  if (amount === total) {
    return 0;
  }
  const rest = total - amount;
  if (rest === total) {
    return null;
  }
  const rounded = Number(rest.toPrecision(14));
  return rounded < total ? rounded : rest;
}
export function parseConsumption(text: string): number {
  return /^(?:\d+|\d*[.,]\d+)$/.test(text.trim()) ? Number(text.replace(',', '.')) : NaN;
}
export async function consumeProduct(
  product: Product,
  deps: InventoryActionsDeps,
  amount = Math.min(1, product.quantity.value),
): Promise<void> {
  const value = remainingQuantity(product.quantity.value, amount);
  if (value === null) {
    throw new RangeError('Invalid quantity');
  }
  if (value === 0) {
    return removeProduct(product, deps);
  }
  await deps.productRepository.save({...product, quantity: {value}});
}
export async function restoreProduct(product: Product, deps: InventoryActionsDeps) {
  await deps.productRepository.save(product);
}
export async function removeProduct(product: Product, deps: InventoryActionsDeps): Promise<void> {
  await deps.productRepository.remove(product.id);
}
