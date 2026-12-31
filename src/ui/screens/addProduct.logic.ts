import type {EanRecord, Product, StorageLocation, Unit} from '../../domain/types';
import {validateEan, validateProduct} from '../../domain/validation';
import {newId} from '../../domain/ids';
import {t} from '../../i18n';
import {parseIsoDateToUtcNoon} from '../../services/visionClient';
import type {OffProductLookup, VisionSuggestion} from '../../services/types';
export interface ProductFormState {
  readonly name: string;
  readonly quantity: string;
  readonly unit: Unit;
  readonly expiryDate: string;
  readonly location?: StorageLocation | '';
  readonly category?: string;
  readonly notes?: string;
  readonly bestBefore?: boolean;
  readonly opened?: string;
  readonly frozen?: string;
  readonly favorite?: boolean;
  readonly ean: string;
}
export function emptyProductForm(): ProductFormState {
  return {
    name: '',
    quantity: '1',
    unit: 'unit',
    expiryDate: '',
    ean: '',
  };
}
export function isoFromUtcNoon(ms: number): string {
  const d = new Date(ms);
  const y = `${d.getUTCFullYear()}`.padStart(4, '0');
  const m = `${d.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${d.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function utcNoonFromIso(iso: string): number | null {
  return parseIsoDateToUtcNoon(iso);
}
export function displayDate(ms: number): string {
  return isoFromUtcNoon(ms).split('-').reverse().join('/');
}
export function formFromProduct(product: Product): ProductFormState {
  return {
    name: product.name,
    location: product.location ?? '',
    category: product.category ?? '',
    notes: product.notes ?? '',
    bestBefore: !!product.bestBefore,
    opened: product.openedAt === undefined ? '' : displayDate(product.openedAt),
    frozen: product.frozenAt === undefined ? '' : displayDate(product.frozenAt),
    quantity: String(product.quantity.value),
    unit: product.unit,
    expiryDate: product.expiresAt === undefined ? '' : displayDate(product.expiresAt),
    ean: product.ean ?? '',
  };
}
export function maskDate(text: string) {
  return text
    .replace(/[^0-9]/g, '')
    .slice(0, 8)
    .replace(/^(\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
}
export function parseDisplayDate(date: string): number | null {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(date)
    ? utcNoonFromIso(date.split('/').reverse().join('-'))
    : null;
}
export function formFromVision(suggestion: VisionSuggestion): ProductFormState {
  return {
    name: suggestion.name,
    quantity: `${suggestion.quantityNumber}`,
    unit: suggestion.unit,
    expiryDate: suggestion.expiryDate === null ? '' : displayDate(suggestion.expiryDate),
    ean: suggestion.ean ?? '',
  };
}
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
export interface AddProductFieldErrors {
  readonly name?: string;
  readonly quantity?: string;
  readonly expiryDate?: string;
  readonly ean?: string;
}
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
    ...(errors.name !== undefined && {
      name: errors.name,
    }),
    ...(errors.quantity !== undefined && {
      quantity: errors.quantity,
    }),
    ...(errors.expiryDate !== undefined && {
      expiryDate: errors.expiryDate,
    }),
    ...(errors.ean !== undefined && {
      ean: errors.ean,
    }),
  };
}
export function isProductFormValid(form: ProductFormState): boolean {
  const errors = validateProductForm(form);
  return (
    errors.name === undefined &&
    errors.quantity === undefined &&
    errors.expiryDate === undefined &&
    [form.opened, form.frozen].every(date => !date || parseDisplayDate(date) !== null) &&
    errors.ean === undefined
  );
}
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
  const notes = (form.notes ?? original?.notes)?.trim();
  const category = (form.category ?? original?.category)?.trim();
  const location = form.location ?? original?.location;
  const openedAt = form.opened ? parseDisplayDate(form.opened) : undefined;
  const frozenAt = form.frozen ? parseDisplayDate(form.frozen) : undefined;
  if (openedAt === null || frozenAt === null) {
    throw new Error(t('validation.expiryInvalid'));
  }
  const product: Product = {
    id: original?.id ?? newId(),
    ...(notes && {notes}),
    ...(category && {category}),
    ...(location && {location}),
    ...(form.bestBefore && expiresAt !== undefined && {bestBefore: true}),
    ...(openedAt != null && {openedAt}),
    ...(frozenAt != null && {frozenAt}),
    name: form.name.trim(),
    quantity: {
      value: quantity,
    },
    unit: form.unit,
    addedAt: original?.addedAt ?? nowMs,
    ...(expiresAt !== null &&
      expiresAt !== undefined && {
        expiresAt,
      }),
    ...(ean.length > 0 && {
      ean,
    }),
  };
  const validation = validateProduct(product);
  if (!validation.valid) {
    const message = validation.issues[0]?.message ?? t('validation.productInvalid');
    throw new Error(message);
  }
  return product;
}
