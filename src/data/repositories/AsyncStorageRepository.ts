import {buildShoppingRepository} from './shoppingRepository';
// ─── AsyncStorage repository implementation ──────────────────────────────────
// Implementa las interfaces de ./types usando
// @react-native-async-storage/async-storage. Todos los métodos son async y
// serializan a través del codec JSON de ../storage/serializer.ts.
//
// Reglas de esta implementación:
//   - Todas las claves viven en el namespace `neveralista.v1` (keys.ts).
//   - Un blob que no pasa la guard del serializador degrada a estado vacío
//     (lista vacía / registro null / defaults) sin lanzar.
//   - Sin migraciones de datos antiguos (no hay legado gym).
//
// Exclusión web: esta implementación NO se empaqueta en web (metro.config.js
// resuelve react-native → react-native-web, y AsyncStorage funciona vía su
// shim web). Para tests se usa InMemoryRepository a través del factory.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type {AppSettings, EanRecord, Product} from '../../domain/types';
import {DEFAULT_APP_SETTINGS} from '../../domain/types';
import {validateSettings} from '../../domain/validation';
import {
  decode,
  encode,
  isAppSettings,
  isEanRecordMap,
  isProductArray,
  isShoppingItemArray,
} from '../storage/serializer';
import {KEY_EAN, KEY_PRODUCTS, KEY_SETTINGS, KEY_SHOPPING} from '../storage/keys';
import type {
  EanRepository,
  ProductRepository,
  SettingsRepository,
  ShoppingRepository,
} from './types';

// ─── Shared storage surface ──────────────────────────────────────────────────

/** Interfaz mínima de AsyncStorage usada por la implementación y el mock. */
export interface AsyncStorageInterface {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Construye los tres repositorios del MVP sobre un storage inyectado.
 * Es el punto de inyección para los tests (mockAsyncStorage); en la app se
 * usan los singletons de más abajo, que pasan AsyncStorage real.
 */
export function createAsyncStorageRepositories(injectedStorage: AsyncStorageInterface): {
  readonly products: ProductRepository;
  readonly ean: EanRepository;
  readonly settings: SettingsRepository;
  readonly shopping: ShoppingRepository;
} {
  return buildRepositories(injectedStorage);
}

/** Cast del singleton de AsyncStorage a nuestra interfaz. */
function storage(): AsyncStorageInterface {
  return AsyncStorage as unknown as AsyncStorageInterface;
}

// ─── ProductRepository ───────────────────────────────────────────────────────

/** Repositorios sobre una superficie de storage dada (inyección de tests). */
function buildRepositories(store: AsyncStorageInterface): {
  readonly products: ProductRepository;
  readonly ean: EanRepository;
  readonly settings: SettingsRepository;
  readonly shopping: ShoppingRepository;
} {
  // ── ProductRepository ──────────────────────────────────────────────────────
  const products: ProductRepository = {
    async list(): Promise<readonly Product[]> {
      const raw = await store.getItem(KEY_PRODUCTS);
      if (raw === null) {
        return [];
      }
      const result = decode(raw, isProductArray);
      return result.ok ? result.value : [];
    },

    async getById(id: string): Promise<Product | null> {
      const all = await products.list();
      return all.find(p => p.id === id) ?? null;
    },

    async save(product: Product): Promise<void> {
      const all = await products.list();
      const exists = all.some(p => p.id === product.id);
      const next = exists ? all.map(p => (p.id === product.id ? product : p)) : [...all, product];
      await store.setItem(KEY_PRODUCTS, encode(next));
    },

    async remove(id: string): Promise<void> {
      const all = await products.list();
      const next = all.filter(p => p.id !== id);
      await store.setItem(KEY_PRODUCTS, encode(next));
    },
  };

  // ── EanRepository ──────────────────────────────────────────────────────────
  // La BD aprendida se guarda como un único objeto JSON { ean: EanRecord }.
  const ean: EanRepository = {
    async getByEan(eanCode: string): Promise<EanRecord | null> {
      const map = await loadEanMap(store);
      return map[eanCode] ?? null;
    },

    async upsert(record: EanRecord): Promise<void> {
      const map = await loadEanMap(store);
      map[record.ean] = record;
      await store.setItem(KEY_EAN, encode(map));
    },

    async incrementUsage(eanCode: string, nowMs?: number): Promise<EanRecord | null> {
      const map = await loadEanMap(store);
      const existing = map[eanCode];
      if (existing === undefined) {
        return null;
      }
      const updated: EanRecord = {
        ...existing,
        timesUsed: existing.timesUsed + 1,
        lastSeenAt: nowMs ?? Date.now(),
      };
      map[eanCode] = updated;
      await store.setItem(KEY_EAN, encode(map));
      return updated;
    },

    async list(): Promise<readonly EanRecord[]> {
      const map = await loadEanMap(store);
      return Object.values(map);
    },

    async replaceAll(records: readonly EanRecord[]): Promise<void> {
      const next: Record<string, EanRecord> = {};
      for (const record of records) {
        next[record.ean] = record;
      }
      await store.setItem(KEY_EAN, encode(next));
    },
  };

  // ── SettingsRepository ─────────────────────────────────────────────────────
  // Un único blob JSON bajo KEY_SETTINGS. Corrupto o parcial → defaults.
  const settingsRepo: SettingsRepository = {
    async get(): Promise<AppSettings> {
      const raw = await store.getItem(KEY_SETTINGS);
      if (raw === null) {
        return DEFAULT_APP_SETTINGS;
      }
      const result = decode(raw, isAppSettings);
      if (!result.ok) {
        return DEFAULT_APP_SETTINGS;
      }
      // Doble check de rango: un blob con valores fuera de rango cae a defaults.
      return validateSettings(result.value).valid ? result.value : DEFAULT_APP_SETTINGS;
    },

    async save(next: AppSettings): Promise<void> {
      await store.setItem(KEY_SETTINGS, encode(next));
    },
  };

  // ── ShoppingRepository ─────────────────────────────────────────────────────
  const shopping = buildShoppingRepository(
    async () => {
      const raw = await store.getItem(KEY_SHOPPING);
      if (raw === null) {
        return [];
      }
      const result = decode(raw, isShoppingItemArray);
      if (!result.ok) {
        throw new Error('Invalid stored shopping list');
      }
      return result.value;
    },
    items => store.setItem(KEY_SHOPPING, encode(items)),
  );
  return {products, ean, settings: settingsRepo, shopping};
}

/** Decodifica el mapa EAN → registro; vacío si falta o está corrupto. */
async function loadEanMap(store: AsyncStorageInterface): Promise<Record<string, EanRecord>> {
  const raw = await store.getItem(KEY_EAN);
  if (raw === null) {
    return {};
  }
  const result = decode(raw, isEanRecordMap);
  return result.ok ? {...result.value} : {};
}

// ─── Singletons de la app (AsyncStorage real) ────────────────────────────────

const realRepos = buildRepositories(storage());

export const productRepository: ProductRepository = realRepos.products;
export const eanRepository: EanRepository = realRepos.ean;
export const settingsRepository: SettingsRepository = realRepos.settings;
export const shoppingRepository: ShoppingRepository = realRepos.shopping;
