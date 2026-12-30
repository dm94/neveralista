// ─── Open Food Facts client (NeveraLista) ────────────────────────────────────
// Cliente de solo-lectura contra la API pública v2 de Open Food Facts.
// No requiere API key. Contrato de este módulo:
//
//   - `fetchProductByEan(ean)` NUNCA lanza: ante cualquier error (red,
//     timeout, 404, JSON roto, producto vacío) devuelve `{ found: false }`.
//   - Parseo defensivo: cada campo se comprueba por tipo antes de usarse.
//   - El `fetch` es inyectable para tests (determinismo, sin red real).
//
// Endpoint: https://world.openfoodfacts.org/api/v2/product/<EAN>.json
// Respuesta 200: { status: 1, product: { product_name, brands, quantity,
// categories, ... } }. `status: 0` = producto no encontrado.

import type {OffProductLookup} from './types';

/** Timeout por defecto para la petición (ms). */
export const OFF_TIMEOUT_MS = 10_000;

/** Base URL canónica de la API pública (sin key). */
export const OFF_BASE_URL = 'https://world.openfoodfacts.org';

/**
 * Tipo mínimo de `fetch` que necesitamos. Coincide con el fetch global de
 * RN/web/Node 18+ y permite inyectar un fake en tests.
 */
export type FetchLike = (
  input: string,
  init?: {signal?: AbortSignal},
) => Promise<{ok: boolean; status: number; text(): Promise<string>}>;

// ─── Helpers de parseo defensivo ─────────────────────────────────────────────

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Extrae un string no vacío de un valor desconocido; `undefined` si no lo es. */
function asNonEmptyString(v: unknown): string | undefined {
  if (typeof v !== 'string') {
    return undefined;
  }
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Une las categorías tags de OFF en un string legible, o undefined. */
function joinCategories(v: unknown): string | undefined {
  if (!Array.isArray(v)) {
    return undefined;
  }
  const joined = v
    .filter((c): c is string => typeof c === 'string')
    .map(c => c.trim())
    .filter(c => c.length > 0)
    .join(', ');
  return joined.length > 0 ? joined : undefined;
}

/** Not-found / error tipado interno. */
const NOT_FOUND: OffProductLookup = {found: false} as const;

// ─── API ─────────────────────────────────────────────────────────────────────

/**
 * Consulta Open Food Facts por EAN. Nunca lanza: cualquier fallo se traduce
 * en `{ found: false }` para que la UI muestre el flujo manual.
 *
 * @param ean          EAN-13 (debe venir validado por el dominio).
 * @param dependencies Inyección para tests: `fetchImpl` y `baseUrl`.
 */
export async function fetchProductByEan(
  ean: string,
  dependencies: {
    readonly fetchImpl?: FetchLike;
    readonly baseUrl?: string;
    readonly timeoutMs?: number;
  } = {},
): Promise<OffProductLookup> {
  const doFetch = dependencies.fetchImpl ?? fetch;
  const baseUrl = dependencies.baseUrl ?? OFF_BASE_URL;
  const timeoutMs = dependencies.timeoutMs ?? OFF_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await doFetch(`${baseUrl}/api/v2/product/${encodeURIComponent(ean)}.json`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      return NOT_FOUND; // 404, 5xx, etc. → no encontrado, sin lanzar
    }

    // Parseo del cuerpo: cualquier JSON roto o forma inesperada → not found.
    let body: unknown;
    try {
      body = JSON.parse(await response.text());
    } catch {
      return NOT_FOUND;
    }
    if (!isRecord(body)) {
      return NOT_FOUND;
    }

    // `status === 1` (o ausente con product válido) = encontrado.
    const status = body.status;
    const productRaw = body.product;
    if (!isRecord(productRaw)) {
      return NOT_FOUND;
    }
    if (status !== undefined && status !== 1) {
      return NOT_FOUND;
    }

    const name = asNonEmptyString(productRaw.product_name);
    const brand = asNonEmptyString(productRaw.brands);
    const quantityText = asNonEmptyString(productRaw.quantity);
    const category = joinCategories(productRaw.categories_tags);

    // Un producto sin nombre no sirve para rellenar el formulario.
    if (name === undefined) {
      return NOT_FOUND;
    }

    return {
      found: true,
      name,
      ...(brand !== undefined && {brand}),
      ...(quantityText !== undefined && {quantityText}),
      ...(category !== undefined && {category}),
    };
  } catch {
    // Error de red, abort por timeout, etc. → nunca lanzar.
    return NOT_FOUND;
  } finally {
    clearTimeout(timer);
  }
}
