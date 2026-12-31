import type {Template, EanRecord, Product, ShoppingItem} from '../../domain/types';
import {isTemplates, isEanRecordMap, isProductArray, isShoppingItemArray} from './serializer';
import {KEY_PRODUCTS, KEY_TEMPLATES, KEY_SHOPPING, KEY_EAN} from './keys';
import {t} from '../../i18n';
export const BACKUP_VERSION = 1 as const;
export interface BackupData {
  readonly templates?: readonly Template[];
  readonly products: readonly Product[];
  readonly ean: Readonly<Record<string, EanRecord>>;
  readonly shopping?: readonly ShoppingItem[];
}
export type BackupParseResult =
  | {
      readonly ok: true;
      readonly value: BackupData;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };
export function createBackup(
  products: readonly Product[],
  ean: Readonly<Record<string, EanRecord>>,
  shoppingOrExportedAt?: readonly ShoppingItem[] | number,
  exportedAt: number = Date.now(),
  templates?: readonly Template[],
): string {
  let shopping: readonly ShoppingItem[] | undefined;
  let when = exportedAt;
  if (Array.isArray(shoppingOrExportedAt)) {
    shopping = shoppingOrExportedAt;
  } else if (typeof shoppingOrExportedAt === 'number') {
    when = shoppingOrExportedAt;
  }
  return JSON.stringify(
    {
      app: 'neveralista',
      templates,
      version: BACKUP_VERSION,
      exportedAt: when,
      products,
      ean,
      ...(shopping !== undefined && {
        shopping,
      }),
    },
    (key, value) => (key === 'visionApiKey' || key === 'apiKey' ? undefined : value),
    2,
  );
}
export function parseBackup(raw: string): BackupParseResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return {
      ok: false,
      error: t('backup.empty'),
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return {
      ok: false,
      error: t('backup.invalidJson'),
    };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      error: t('backup.badFormat'),
    };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== 'neveralista') {
    return {
      ok: false,
      error: t('backup.notNevera'),
    };
  }
  if (obj.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: t('backup.version', {
        version: String(obj.version),
      }),
    };
  }
  if (
    (obj.templates !== undefined && !isTemplates(obj.templates)) ||
    !isProductArray(obj.products) ||
    new Set(obj.products.map(p => p.id)).size !== obj.products.length
  ) {
    return {
      ok: false,
      error: t('backup.badProducts'),
    };
  }
  if (!isEanRecordMap(obj.ean)) {
    return {
      ok: false,
      error: t('backup.badEan'),
    };
  }
  for (const record of Object.values(obj.ean)) {
    if (obj.ean[record.ean] !== record) {
      return {
        ok: false,
        error: t('backup.badKeys'),
      };
    }
  }
  let shopping: readonly ShoppingItem[] | undefined;
  if (obj.shopping !== undefined) {
    if (!isShoppingItemArray(obj.shopping)) {
      return {
        ok: false,
        error: t('backup.badShopping'),
      };
    }
    shopping = obj.shopping;
  }
  return {
    ok: true,
    value: {
      products: obj.products,
      ...(obj.templates !== undefined && {templates: obj.templates}),
      ean: obj.ean,
      ...(shopping !== undefined && {
        shopping,
      }),
    },
  };
}

export function restoreEntries(data: BackupData): [string, string][] {
  const entries: [string, string][] = [
    [KEY_PRODUCTS, JSON.stringify(data.products)],
    [KEY_EAN, JSON.stringify(data.ean)],
    [KEY_TEMPLATES, JSON.stringify(data.templates ?? [])],
  ];
  if (data.shopping !== undefined) {
    entries.push([KEY_SHOPPING, JSON.stringify(data.shopping)]);
  }
  return entries;
}
const MAX_ANDROID_ROW_BYTES = 2_000_000;
function exceedsRowLimit(json: string) {
  if (json.length * 3 <= MAX_ANDROID_ROW_BYTES) {
    return false;
  }
  let size = 0;
  for (const character of json) {
    const code = character.codePointAt(0) ?? 0;
    size += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (size > MAX_ANDROID_ROW_BYTES) {
      return true;
    }
  }
  return false;
}
export async function restoreBackup(
  data: BackupData,
  storage: {
    multiSet: (entries: [string, string][]) => Promise<void>;
    multiGet: (keys: string[]) => Promise<readonly (readonly [string, string | null])[]>;
    removeItem: (key: string) => Promise<void>;
  },
  atomic: boolean,
) {
  const entries = restoreEntries(data);
  if (atomic) {
    if (entries.some(([, value]) => exceedsRowLimit(value))) {
      throw new Error(t('backup.tooLarge'));
    }
    await storage.multiSet(entries);
    return;
  }
  const previous = await storage.multiGet(entries.map(([key]) => key));
  try {
    await storage.multiSet(entries);
  } catch (error) {
    const updated = new Map(entries);
    const difference = ([key, value]: readonly [string, string | null]) =>
      (value?.length ?? 0) - (updated.get(key)?.length ?? 0);
    for (const [key, value] of [...previous].sort((a, b) => difference(a) - difference(b))) {
      if (value === null) {
        await storage.removeItem(key);
      } else {
        await storage.multiSet([[key, value]]);
      }
    }
    throw error;
  }
}
