import {shoppingKey} from '../../domain/shopping';
import type {
  AppSettings,
  EanRecord,
  Product,
  Template,
  Quantity,
  ShoppingItem,
  StorageLocation,
  Unit,
} from '../../domain/types';
import {UNITS, STORAGE_LOCATIONS} from '../../domain/types';
import {validateEan} from '../../domain/validation';
import {isV1Key} from './keys';
export type SerializedResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };
export function encode<T>(value: T): string {
  return JSON.stringify(value);
}
export function decode<T>(
  raw: string | null | undefined,
  validate: (input: unknown) => input is T,
): SerializedResult<T> {
  if (raw === null || raw === undefined) {
    return {
      ok: false,
      error: 'empty',
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: `parse:${(err as Error).message}`,
    };
  }
  if (!validate(parsed)) {
    return {
      ok: false,
      error: 'schema',
    };
  }
  return {
    ok: true,
    value: parsed,
  };
}
function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}
function isPositiveFiniteNumber(v: unknown): v is number {
  return isFiniteNumber(v) && v > 0;
}
function isOptionalString(v: unknown): v is string | undefined {
  return v === undefined || typeof v === 'string';
}
export function isUnit(v: unknown): v is Unit {
  return typeof v === 'string' && (UNITS as readonly string[]).includes(v);
}
export function isStorageLocation(v: unknown): v is StorageLocation {
  return typeof v === 'string' && (STORAGE_LOCATIONS as readonly string[]).includes(v);
}
export function isQuantity(v: unknown): v is Quantity {
  return isObject(v) && isPositiveFiniteNumber(v.value);
}
export function isProduct(v: unknown): v is Product {
  if (!isObject(v)) {
    return false;
  }
  if (typeof v.id !== 'string' || v.id.length === 0) {
    return false;
  }
  if (typeof v.name !== 'string' || v.name.trim().length === 0) {
    return false;
  }
  if (!isQuantity(v.quantity)) {
    return false;
  }
  if (!isUnit(v.unit)) {
    return false;
  }
  if (!isFiniteNumber(v.addedAt)) {
    return false;
  }
  if (v.ean !== undefined && typeof v.ean !== 'string') {
    return false;
  }
  if (v.ean !== undefined && !validateEan(v.ean).valid) {
    return false;
  }
  if (
    v.expiresAt !== undefined &&
    (!isFiniteNumber(v.expiresAt) || !Number.isFinite(new Date(v.expiresAt).getTime()))
  ) {
    return false;
  }
  if (v.bestBefore !== undefined && typeof v.bestBefore !== 'boolean') {
    return false;
  }
  for (const date of [v.openedAt, v.frozenAt]) {
    if (
      date !== undefined &&
      (!isFiniteNumber(date) || !Number.isFinite(new Date(date).getTime()))
    ) {
      return false;
    }
  }
  if (!isOptionalString(v.category)) {
    return false;
  }
  if (!isOptionalString(v.notes)) {
    return false;
  }
  if (v.location !== undefined && !isStorageLocation(v.location)) {
    return false;
  }
  return true;
}
export function isTemplates(value: unknown): value is readonly Template[] {
  return (
    Array.isArray(value) &&
    value.every(
      x =>
        isObject(x) &&
        isProduct(x.product) &&
        typeof x.favorite === 'boolean' &&
        isFiniteNumber(x.uses) &&
        Number.isSafeInteger(x.uses) &&
        x.uses > 0,
    )
  );
}
export function isProductArray(v: unknown): v is readonly Product[] {
  return Array.isArray(v) && v.every(isProduct);
}
export function isShoppingItem(v: unknown): v is ShoppingItem {
  if (!isObject(v)) {
    return false;
  }
  if (typeof v.id !== 'string' || v.id.length === 0) {
    return false;
  }
  if (typeof v.name !== 'string' || v.name.trim().length === 0) {
    return false;
  }
  if (!isQuantity(v.quantity)) {
    return false;
  }
  if (!isUnit(v.unit)) {
    return false;
  }
  if (!isOptionalString(v.transferId)) {
    return false;
  }
  if (typeof v.purchased !== 'boolean') {
    return false;
  }
  if (v.addedAt !== undefined && !isFiniteNumber(v.addedAt)) {
    return false;
  }
  return true;
}
export function isShoppingItemArray(v: unknown): v is readonly ShoppingItem[] {
  return (
    Array.isArray(v) &&
    v.every(isShoppingItem) &&
    new Set(v.map(i => i.id)).size === v.length &&
    new Set(v.map(shoppingKey)).size === v.length
  );
}
export function isEanRecord(v: unknown): v is EanRecord {
  if (!isObject(v)) {
    return false;
  }
  if (typeof v.ean !== 'string' || !validateEan(v.ean).valid) {
    return false;
  }
  if (typeof v.name !== 'string' || v.name.trim().length === 0) {
    return false;
  }
  if (v.defaultQuantity !== undefined && !isQuantity(v.defaultQuantity)) {
    return false;
  }
  if (v.unit !== undefined && !isUnit(v.unit)) {
    return false;
  }
  if (!isOptionalString(v.category)) {
    return false;
  }
  if (!isFiniteNumber(v.lastSeenAt)) {
    return false;
  }
  if (!Number.isInteger(v.timesUsed) || (v.timesUsed as number) < 0) {
    return false;
  }
  return true;
}
export function isEanRecordMap(v: unknown): v is Readonly<Record<string, EanRecord>> {
  if (!isObject(v)) {
    return false;
  }
  return Object.values(v).every(isEanRecord);
}
export function isAppSettings(v: unknown): v is AppSettings {
  if (!isObject(v)) {
    return false;
  }
  if (typeof v.visionBaseUrl !== 'string' || v.visionBaseUrl.length === 0) {
    return false;
  }
  if (typeof v.visionModel !== 'string' || v.visionModel.length === 0) {
    return false;
  }
  if (v.visionApiKey !== undefined && typeof v.visionApiKey !== 'string') {
    return false;
  }
  if (!Number.isInteger(v.warnDaysBefore)) {
    return false;
  }
  if (!Number.isInteger(v.notifyHour)) {
    return false;
  }
  return true;
}
export {isV1Key};
