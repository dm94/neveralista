import {STORAGE_LOCATIONS, type ExpiryStatus, type StorageLocation} from './types';

export type InventoryFilter = 'all' | ExpiryStatus;
export const INVENTORY_FILTERS: readonly InventoryFilter[] = [
  'all',
  'expired',
  'soon',
  'ok',
  'none',
] as const;
export type InventorySort = 'expiry' | 'name' | 'recent';
export const INVENTORY_SORTS: readonly InventorySort[] = ['expiry', 'name', 'recent'] as const;
export interface InventoryView {
  readonly filter: InventoryFilter;
  readonly location: StorageLocation | null;
  readonly sort: InventorySort;
}
export const DEFAULT_INVENTORY_VIEW: InventoryView = {
  filter: 'all',
  location: null,
  sort: 'expiry',
} as const;
export function isInventoryFilter(value: unknown): value is InventoryFilter {
  return typeof value === 'string' && (INVENTORY_FILTERS as readonly string[]).includes(value);
}
export function isInventorySort(value: unknown): value is InventorySort {
  return typeof value === 'string' && (INVENTORY_SORTS as readonly string[]).includes(value);
}
export function isStorageLocation(value: unknown): value is StorageLocation {
  return typeof value === 'string' && (STORAGE_LOCATIONS as readonly string[]).includes(value);
}
export function normalizeInventoryView(value: unknown): InventoryView {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_INVENTORY_VIEW;
  }
  const raw = value as Record<string, unknown>;
  return {
    filter: isInventoryFilter(raw.filter) ? raw.filter : DEFAULT_INVENTORY_VIEW.filter,
    location: isStorageLocation(raw.location) ? raw.location : null,
    sort: isInventorySort(raw.sort) ? raw.sort : DEFAULT_INVENTORY_VIEW.sort,
  };
}
export function isInInventoryViewDefault(view: InventoryView): boolean {
  return (
    view.filter === DEFAULT_INVENTORY_VIEW.filter &&
    view.location === DEFAULT_INVENTORY_VIEW.location &&
    view.sort === DEFAULT_INVENTORY_VIEW.sort
  );
}
