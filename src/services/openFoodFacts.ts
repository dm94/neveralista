import type {OffProductLookup} from './types';
export const OFF_TIMEOUT_MS = 10_000;
export const OFF_BASE_URL = 'https://world.openfoodfacts.org';
export type FetchLike = (
  input: string,
  init?: {
    signal?: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function asNonEmptyString(v: unknown): string | undefined {
  if (typeof v !== 'string') {
    return undefined;
  }
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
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
const NOT_FOUND: OffProductLookup = {
  found: false,
} as const;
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
      return NOT_FOUND;
    }
    let body: unknown;
    try {
      body = JSON.parse(await response.text());
    } catch {
      return NOT_FOUND;
    }
    if (!isRecord(body)) {
      return NOT_FOUND;
    }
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
    if (name === undefined) {
      return NOT_FOUND;
    }
    return {
      found: true,
      name,
      ...(brand !== undefined && {
        brand,
      }),
      ...(quantityText !== undefined && {
        quantityText,
      }),
      ...(category !== undefined && {
        category,
      }),
    };
  } catch {
    return NOT_FOUND;
  } finally {
    clearTimeout(timer);
  }
}
