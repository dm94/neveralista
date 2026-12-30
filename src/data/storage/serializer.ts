import {shoppingKey} from '../../domain/shopping';
// ─── JSON serializer con validación de esquema (NeveraLista) ─────────────────
// Wrapper fino sobre JSON.stringify/parse que:
//  - devuelve un resultado tipado en vez de lanzar al parsear
//  - valida la forma del dato antes de aceptarlo; lo corrupto degrada a
//    estado vacío sin romper la app
//  - mantiene el formato en disco legible para depuración manual
//
// Sin migraciones: los datos gym del esqueleto anterior NO se migran (sprint
// nuevo, esquema nuevo). Cualquier blob que no cumpla la forma esperada se
// descarta.

import type {
  AppSettings,
  EanRecord,
  Product,
  Quantity,
  ShoppingItem,
  StorageLocation,
  Unit,
} from '../../domain/types';
import {UNITS, STORAGE_LOCATIONS} from '../../domain/types';
import {validateEan} from '../../domain/validation';
import {isV1Key} from './keys';

// ─── Result type ─────────────────────────────────────────────────────────────

export type SerializedResult<T> =
  | {readonly ok: true; readonly value: T}
  | {readonly ok: false; readonly error: string};

// ─── Encode / decode ─────────────────────────────────────────────────────────

/** Codifica un valor como JSON. Solo lanza con referencias circulares (bug). */
export function encode<T>(value: T): string {
  return JSON.stringify(value);
}

/**
 * Decodifica un blob JSON a un valor tipado, validando la forma.
 * Nunca lanza: un blob corrupto o con forma inesperada devuelve
 * `{ ok: false, error }` para que el repositorio degrade a estado vacío.
 *
 * `validate` es un type guard; T se infiere de él.
 */
export function decode<T>(
  raw: string | null | undefined,
  validate: (input: unknown) => input is T,
): SerializedResult<T> {
  if (raw === null || raw === undefined) {
    return {ok: false, error: 'empty'};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {ok: false, error: `parse:${(err as Error).message}`};
  }
  if (!validate(parsed)) {
    return {ok: false, error: 'schema'};
  }
  return {ok: true, value: parsed};
}

// ─── Guards internos genéricos ───────────────────────────────────────────────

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

// ─── Quantity / Unit / StorageLocation ───────────────────────────────────────

export function isUnit(v: unknown): v is Unit {
  return typeof v === 'string' && (UNITS as readonly string[]).includes(v);
}

export function isStorageLocation(v: unknown): v is StorageLocation {
  return typeof v === 'string' && (STORAGE_LOCATIONS as readonly string[]).includes(v);
}

/** Guard estricto de `Quantity`: objeto con `value` numérico > 0. */
export function isQuantity(v: unknown): v is Quantity {
  return isObject(v) && isPositiveFiniteNumber(v.value);
}

// ─── Product ─────────────────────────────────────────────────────────────────

/**
 * Guard estricta de `Product`. Rechaza lo que no cumpla:
 * id/name string, quantity válida, unit del enum, addedAt numérico,
 * ean (si está) con checksum válido, timestamps finitos, location del enum.
 */
export function isProduct(v: unknown): v is Product {
  if (!isObject(v)) {
    return false;
  }
  if (typeof v.id !== 'string' || v.id.length === 0) {
    return false;
  }
  if (typeof v.name !== 'string' || v.name.length === 0) {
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
  if (v.expiresAt !== undefined && !isFiniteNumber(v.expiresAt)) {
    return false;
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

/** Guard de array de productos. */
export function isProductArray(v: unknown): v is readonly Product[] {
  return Array.isArray(v) && v.every(isProduct);
}

// ─── ShoppingItem ────────────────────────────────────────────────────────────

/** Guard estricta de `ShoppingItem`. */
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
  if (typeof v.purchased !== 'boolean') {
    return false;
  }
  if (v.addedAt !== undefined && !isFiniteNumber(v.addedAt)) {
    return false;
  }
  return true;
}

/** Guard de array de artículos de la lista de la compra. */
export function isShoppingItemArray(v: unknown): v is readonly ShoppingItem[] {
  return (
    Array.isArray(v) &&
    v.every(isShoppingItem) &&
    new Set(v.map(i => i.id)).size === v.length &&
    new Set(v.map(shoppingKey)).size === v.length
  );
}

// ─── EanRecord ───────────────────────────────────────────────────────────────

/**
 * Guard estricta de `EanRecord`. El `ean` debe ser un EAN-13 válido
 * (13 dígitos + checksum); `timesUsed` un entero ≥ 0.
 */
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

/** Guard de la BD aprendida de EANs (objeto EAN → registro). */
export function isEanRecordMap(v: unknown): v is Readonly<Record<string, EanRecord>> {
  if (!isObject(v)) {
    return false;
  }
  return Object.values(v).every(isEanRecord);
}

// ─── AppSettings ─────────────────────────────────────────────────────────────

/**
 * Guard estricta de `AppSettings`. `visionApiKey` es opcional (string).
 * Los rangos de warnDaysBefore/notifyHour y el formato de la URL base los
 * valida el dominio; aquí solo se comprueba la forma mínima serializable.
 */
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

// ─── Re-exported key check ───────────────────────────────────────────────────

export {isV1Key};
