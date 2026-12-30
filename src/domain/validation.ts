import type {AppSettings, Product, ValidationIssue, ValidationResult} from './types';
import {t} from '../i18n';
function issue(code: ValidationIssue['code'], message: string): ValidationIssue {
  return {
    code,
    message,
  };
}
function result(issues: readonly ValidationIssue[]): ValidationResult {
  return {
    valid: issues.length === 0,
    issues,
  };
}
export const EAN_LENGTH = 13;
export function validateEan(ean: string): ValidationResult {
  if (typeof ean !== 'string' || !/^\d{13}$/.test(ean)) {
    return result([
      issue(
        'EAN_FORMAT_INVALID',
        t('validation.eanFormat', {
          length: EAN_LENGTH,
        }),
      ),
    ]);
  }
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(ean[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const expected = (10 - (sum % 10)) % 10;
  const actual = Number(ean[12]);
  if (actual !== expected) {
    return result([
      issue(
        'EAN_CHECKSUM_INVALID',
        t('validation.eanChecksum', {
          expected,
          actual,
        }),
      ),
    ]);
  }
  return result([]);
}
export function validateProduct(product: Product): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (typeof product.name !== 'string' || product.name.trim().length === 0) {
    issues.push(issue('PRODUCT_NAME_REQUIRED', t('validation.productNameRequired')));
  }
  if (
    typeof product.quantity?.value !== 'number' ||
    !Number.isFinite(product.quantity.value) ||
    product.quantity.value <= 0
  ) {
    issues.push(issue('PRODUCT_QUANTITY_INVALID', t('validation.quantityInvalid')));
  }
  if (product.expiresAt !== undefined && !(product.expiresAt > 0)) {
    issues.push(issue('PRODUCT_EXPIRY_INVALID', t('validation.expiryInvalid')));
  }
  if (product.ean !== undefined) {
    const eanResult = validateEan(product.ean);
    if (!eanResult.valid) {
      issues.push(...eanResult.issues);
    }
  }
  return result(issues);
}
export const WARN_DAYS_MIN = 0;
export const WARN_DAYS_MAX = 30;
export const NOTIFY_HOUR_MIN = 0;
export const NOTIFY_HOUR_MAX = 23;
export function validateSettings(settings: AppSettings): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (
    typeof settings.warnDaysBefore !== 'number' ||
    !Number.isInteger(settings.warnDaysBefore) ||
    settings.warnDaysBefore < WARN_DAYS_MIN ||
    settings.warnDaysBefore > WARN_DAYS_MAX
  ) {
    issues.push(
      issue(
        'SETTINGS_WARN_DAYS_INVALID',
        t('validation.warnDays', {
          min: WARN_DAYS_MIN,
          max: WARN_DAYS_MAX,
        }),
      ),
    );
  }
  if (
    typeof settings.notifyHour !== 'number' ||
    !Number.isInteger(settings.notifyHour) ||
    settings.notifyHour < NOTIFY_HOUR_MIN ||
    settings.notifyHour > NOTIFY_HOUR_MAX
  ) {
    issues.push(
      issue(
        'SETTINGS_NOTIFY_HOUR_INVALID',
        t('validation.notifyHour', {
          min: NOTIFY_HOUR_MIN,
          max: NOTIFY_HOUR_MAX,
        }),
      ),
    );
  }
  const parsed = parseHttpUrl(settings.visionBaseUrl);
  if (!parsed) {
    issues.push(issue('SETTINGS_BASE_URL_INVALID', t('validation.baseUrlInvalid')));
  }
  return result(issues);
}
export function parseHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const rest = trimmed.slice(trimmed.indexOf('://') + 3);
  if (rest.length === 0 || /\s/.test(rest)) {
    return null;
  }
  return trimmed;
}
