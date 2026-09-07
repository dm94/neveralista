// ─── Validación de dominio (NeveraLista) ─────────────────────────────────────
// Pure functions: no React, no storage, no network. Mensajes en español.
// La validación no normaliza: cada función devuelve issues con códigos del
// dominio (`ValidationIssueCode`) para que la UI los muestre tal cual.

import type {
  AppSettings,
  Product,
  ValidationIssue,
  ValidationResult,
} from './types';

// ─── Helpers internos ────────────────────────────────────────────────────────

function issue(code: ValidationIssue['code'], message: string): ValidationIssue {
  return { code, message };
}

function result(issues: readonly ValidationIssue[]): ValidationResult {
  return { valid: issues.length === 0, issues };
}

// ─── EAN-13 ──────────────────────────────────────────────────────────────────

/**
 * Longitud fija de los códigos soportados (EAN-13).
 * Un EAN-13 son 13 dígitos; el último es el dígito de control.
 */
export const EAN_LENGTH = 13;

/**
 * Valida el formato y el checksum EAN-13 (pesos 1/3 desde la izquierda).
 *
 * @returns `{ valid: true, issues: [] }` si es un EAN-13 correcto.
 */
export function validateEan(ean: string): ValidationResult {
  // Formato: exactamente 13 dígitos numéricos.
  if (typeof ean !== 'string' || !/^\d{13}$/.test(ean)) {
    return result([
      issue('EAN_FORMAT_INVALID', `El EAN debe tener ${EAN_LENGTH} dígitos numéricos`),
    ]);
  }

  // Checksum EAN-13: los 12 primeros dígitos ponderados 1,3,1,3… y el
  // dígito de control (13º) cierra al múltiplo de 10 superior.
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
        `Dígito de control inválido: esperado ${expected}, encontrado ${actual}`,
      ),
    ]);
  }
  return result([]);
}

// ─── Product ─────────────────────────────────────────────────────────────────

/** Valida un producto del inventario (nombre, cantidad, fecha y EAN). */
export function validateProduct(product: Product): ValidationResult {
  const issues: ValidationIssue[] = [];

  // Nombre: requerido, no vacío (solo espacios no cuenta).
  if (typeof product.name !== 'string' || product.name.trim().length === 0) {
    issues.push(issue('PRODUCT_NAME_REQUIRED', 'El nombre del producto es obligatorio'));
  }

  // Cantidad: número finito > 0.
  if (
    typeof product.quantity?.value !== 'number' ||
    !Number.isFinite(product.quantity.value) ||
    product.quantity.value <= 0
  ) {
    issues.push(issue('PRODUCT_QUANTITY_INVALID', 'La cantidad debe ser mayor que 0'));
  }

  // Fecha de caducidad: si está presente debe ser un timestamp > 0.
  if (product.expiresAt !== undefined && !(product.expiresAt > 0)) {
    issues.push(issue('PRODUCT_EXPIRY_INVALID', 'La fecha de caducidad no es válida'));
  }

  // EAN: si está presente debe pasar la validación EAN-13 completa.
  if (product.ean !== undefined) {
    const eanResult = validateEan(product.ean);
    if (!eanResult.valid) {
      issues.push(...eanResult.issues);
    }
  }

  return result(issues);
}

// ─── AppSettings ─────────────────────────────────────────────────────────────

/** Rango válido para `warnDaysBefore`. */
export const WARN_DAYS_MIN = 0;
export const WARN_DAYS_MAX = 30;

/** Rango válido para `notifyHour` (hora local del día). */
export const NOTIFY_HOUR_MIN = 0;
export const NOTIFY_HOUR_MAX = 23;

/**
 * Valida los ajustes de la app.
 * `visionApiKey` es opcional y no se valida (es un secreto, no hay formato).
 */
export function validateSettings(settings: AppSettings): ValidationResult {
  const issues: ValidationIssue[] = [];

  // warnDaysBefore: entero en [0, 30].
  if (
    typeof settings.warnDaysBefore !== 'number' ||
    !Number.isInteger(settings.warnDaysBefore) ||
    settings.warnDaysBefore < WARN_DAYS_MIN ||
    settings.warnDaysBefore > WARN_DAYS_MAX
  ) {
    issues.push(
      issue(
        'SETTINGS_WARN_DAYS_INVALID',
        `Los días de aviso deben ser un entero entre ${WARN_DAYS_MIN} y ${WARN_DAYS_MAX}`,
      ),
    );
  }

  // notifyHour: entero en [0, 23].
  if (
    typeof settings.notifyHour !== 'number' ||
    !Number.isInteger(settings.notifyHour) ||
    settings.notifyHour < NOTIFY_HOUR_MIN ||
    settings.notifyHour > NOTIFY_HOUR_MAX
  ) {
    issues.push(
      issue(
        'SETTINGS_NOTIFY_HOUR_INVALID',
        `La hora de aviso debe ser un entero entre ${NOTIFY_HOUR_MIN} y ${NOTIFY_HOUR_MAX}`,
      ),
    );
  }

  // visionBaseUrl: URL http(s) válida.
  const parsed = parseHttpUrl(settings.visionBaseUrl);
  if (!parsed) {
    issues.push(
      issue('SETTINGS_BASE_URL_INVALID', 'La URL base debe ser una URL http(s) válida'),
    );
  }

  return result(issues);
}

// ─── URL parsing (compartido con los servicios) ─────────────────────────────

/**
 * Comprueba que `raw` es una URL absoluta http(s) con host.
 * Se implementa a mano en vez de con el constructor global `URL` porque
 * Hermes (RN) no garantiza `URL` y el tsconfig de tests no incluye DOM.
 * Devuelve la URL normalizada (trim) o `null` si no es válida.
 */
export function parseHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  // Debe tener algo tras el esquema (host) y sin espacios.
  const rest = trimmed.slice(trimmed.indexOf('://') + 3);
  if (rest.length === 0 || /\s/.test(rest)) return null;
  return trimmed;
}
