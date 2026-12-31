import type {Template, EanRecord, Product, ShoppingItem} from '../../domain/types';
import {isTemplates, isEanRecordMap, isProductArray, isShoppingItemArray} from './serializer';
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
    null,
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
    parsed = JSON.parse(raw);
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
    !isProductArray(obj.products)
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
