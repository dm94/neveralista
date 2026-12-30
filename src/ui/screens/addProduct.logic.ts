// ─── Añadir producto — lógica pura (NeveraLista) ────────────────────────────
// Sin React: estado del formulario, mapeos desde las tres fuentes de datos
// (IA de visión, Open Food Facts por EAN, BD local de EAN) y validación.
// El dominio manda: la validación final es `validateProduct` (fase A) y el
// id se genera con `newId()`; aquí solo se parsea y se pre-rellena.

import type {EanRecord, Product, Unit} from '../../domain/types';
import {validateEan, validateProduct} from '../../domain/validation';
import {newId} from '../../domain/ids';
import {t} from '../../i18n';
import {parseIsoDateToUtcNoon} from '../../services/visionClient';
import type {OffProductLookup, VisionSuggestion} from '../../services/types';

// ─── Estado del formulario ───────────────────────────────────────────────────

/** Estado editable del formulario de alta (los inputs trabajan con strings). */
export interface ProductFormState {
  readonly name: string;
  /** Cantidad como texto del input numérico ('' si vacío). */
  readonly quantity: string;
  readonly unit: Unit;
  /** Fecha de caducidad 'DD/MM/AAAA' ('' = sin fecha). */
  readonly expiryDate: string;
  /** EAN-13 como texto ('' = sin EAN). */
  readonly ean: string;
}

/** Formulario vacío (modo manual desde cero). */
export function emptyProductForm(): ProductFormState {
  return {name: '', quantity: '1', unit: 'unit', expiryDate: '', ean: ''};
}

// ─── Conversión fecha ISO ↔ timestamp (mediodía UTC) ────────────────────────

/**
 * 'YYYY-MM-DD' (UTC) desde un timestamp de mediodía UTC (los que produce
 * `parseIsoDateToUtcNoon`). UTC para que la fecha del input no se desplace
 * por el huso del dispositivo.
 */
export function isoFromUtcNoon(ms: number): string {
  const d = new Date(ms);
  const y = `${d.getUTCFullYear()}`.padStart(4, '0');
  const m = `${d.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${d.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Timestamp de mediodía UTC desde 'YYYY-MM-DD', o `null` si el formato o la
 * fecha son inválidos (reutiliza el parser del cliente de visión).
 */
export function utcNoonFromIso(iso: string): number | null {
  return parseIsoDateToUtcNoon(iso);
}

export function displayDate(ms: number): string {
  return isoFromUtcNoon(ms).split('-').reverse().join('/');
}

export function formFromProduct(product: Product): ProductFormState {
  return {
    name: product.name,
    quantity: String(product.quantity.value),
    unit: product.unit,
    expiryDate: product.expiresAt === undefined ? '' : displayDate(product.expiresAt),
    ean: product.ean ?? '',
  };
}

function parseDisplayDate(date: string): number | null {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(date)
    ? utcNoonFromIso(date.split('/').reverse().join('-'))
    : null;
}

// ─── Mapeos: fuentes de datos → formulario ──────────────────────────────────

/**
 * Sugerencia de la IA de visión → formulario pre-rellenado editable.
 * Sin fecha o EAN reconocidos → esos campos quedan vacíos para el usuario.
 */
export function formFromVision(suggestion: VisionSuggestion): ProductFormState {
  return {
    name: suggestion.name,
    quantity: `${suggestion.quantityNumber}`,
    unit: suggestion.unit,
    expiryDate: suggestion.expiryDate === null ? '' : displayDate(suggestion.expiryDate),
    ean: suggestion.ean ?? '',
  };
}

/**
 * Resultado de Open Food Facts → formulario pre-relleno. La cantidad de
 * OFF es texto libre («500 g») y no parseable de forma fiable: se deja la
 * cantidad por defecto (1) y el nombre/marca/categoría en el nombre.
 * El EAN consultado se conserva en el formulario (el código físico del
 * envase es un dato cierto, venga o no de la BD local).
 */
export function formFromOff(lookup: OffProductLookup, ean?: string): ProductFormState {
  const label = [lookup.name, lookup.brand].filter(Boolean).join(' · ');
  return {
    name: label.length > 0 ? label : lookup.name ?? '',
    quantity: '1',
    unit: 'unit',
    expiryDate: '',
    ean: ean ?? '',
  };
}

/** Registro aprendido de la BD local de EAN → formulario (sin fecha: no se guarda). */
export function formFromEanRecord(record: EanRecord): ProductFormState {
  const label = record.name;
  return {
    name: label,
    quantity: record.defaultQuantity === undefined ? '1' : `${record.defaultQuantity.value}`,
    unit: record.unit ?? 'unit',
    expiryDate: '',
    ean: record.ean,
  };
}

// ─── Validación campo a campo ────────────────────────────────────────────────

/** Errores por campo del formulario (vacío = formulario válido). */
export interface AddProductFieldErrors {
  readonly name?: string;
  readonly quantity?: string;
  readonly expiryDate?: string;
  readonly ean?: string;
}

/** Parseo intermedio de la cantidad. */
export function parseFormQuantity(raw: string): number | null {
  if (raw.trim().length === 0) {
    return null;
  }
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

/**
 * Valida el formulario con las reglas del dominio:
 *  - nombre obligatorio;
 *  - cantidad numérica finita > 0;
 *  - fecha ISO válida si se indica;
 *  - EAN-13 válido (formato + checksum) si se indica.
 */
export function validateProductForm(form: ProductFormState): AddProductFieldErrors {
  const errors: {
    name?: string;
    quantity?: string;
    expiryDate?: string;
    ean?: string;
  } = {};

  if (form.name.trim().length === 0) {
    errors.name = t('validation.productNameRequired');
  }

  if (parseFormQuantity(form.quantity) === null) {
    errors.quantity = t('validation.quantityInvalid');
  }

  if (form.expiryDate.trim().length > 0 && parseDisplayDate(form.expiryDate.trim()) === null) {
    errors.expiryDate = t('validation.expiryInvalid');
  }

  const ean = form.ean.trim();
  if (ean.length > 0) {
    const eanResult = validateEan(ean);
    if (!eanResult.valid) {
      errors.ean = eanResult.issues[0]?.message ?? t('validation.eanInvalid');
    }
  }

  return {
    ...(errors.name !== undefined && {name: errors.name}),
    ...(errors.quantity !== undefined && {quantity: errors.quantity}),
    ...(errors.expiryDate !== undefined && {expiryDate: errors.expiryDate}),
    ...(errors.ean !== undefined && {ean: errors.ean}),
  };
}

/** `true` si el formulario no tiene ningún error de campo. */
export function isProductFormValid(form: ProductFormState): boolean {
  const errors = validateProductForm(form);
  return (
    errors.name === undefined &&
    errors.quantity === undefined &&
    errors.expiryDate === undefined &&
    errors.ean === undefined
  );
}

// ─── Construcción del Product ───────────────────────────────────────────────

/**
 * Construye el `Product` a partir del formulario. Contrato: llamar solo
 * cuando `isProductFormValid(form)` es true; si el producto final no pasa
 * `validateProduct` (la barrera del dominio), lanza con el primer mensaje.
 */
export function productFromForm(
  form: ProductFormState,
  nowMs: number,
  original?: Product,
): Product {
  const quantity = parseFormQuantity(form.quantity);
  if (quantity === null) {
    throw new Error(t('validation.quantityInvalid'));
  }
  const expiryIso = form.expiryDate.trim();
  const expiresAt = expiryIso.length === 0 ? undefined : parseDisplayDate(expiryIso);
  if (expiresAt === null) {
    throw new Error(t('validation.expiryInvalid'));
  }
  const ean = form.ean.trim();

  const product: Product = {
    id: original?.id ?? newId(),
    ...(original?.notes !== undefined && {notes: original.notes}),
    ...(original?.location !== undefined && {location: original.location}),
    ...(original?.category !== undefined && {category: original.category}),
    name: form.name.trim(),
    quantity: {value: quantity},
    unit: form.unit,
    addedAt: original?.addedAt ?? nowMs,
    ...(expiresAt !== null && expiresAt !== undefined && {expiresAt}),
    ...(ean.length > 0 && {ean}),
  };

  const validation = validateProduct(product);
  if (!validation.valid) {
    const message = validation.issues[0]?.message ?? t('validation.productInvalid');
    throw new Error(message);
  }
  return product;
}
