import {buildShoppingRepository} from './shoppingRepository';
// ─── In-memory repository (para tests e integración) ─────────────────────────
// Implementación completa de los tres contratos sobre Maps de JS. Satisface
// las mismas interfaces que AsyncStorageRepository, así la suite de tests
// puede correr el contrato completo sin I/O.
//
// Es la especificación de cualquier backend futuro (SQLite, REST, …): basta
// con soltar otro adaptador con la misma interfaz.

import type {AppSettings, EanRecord, Product, ShoppingItem} from '../../domain/types';
import {DEFAULT_APP_SETTINGS} from '../../domain/types';
import {validateSettings} from '../../domain/validation';
import type {
  EanRepository,
  ProductRepository,
  SettingsRepository,
  ShoppingRepository,
} from './types';

// ─── State ───────────────────────────────────────────────────────────────────

export interface InMemoryStore {
  products: Map<string, Product>;
  ean: Map<string, EanRecord>;
  settings: AppSettings | null;
  shopping: Map<string, ShoppingItem>;
}

/** Crea un store en-memory vacío y fresco. */
export function createInMemoryStore(): InMemoryStore {
  const shopping = new Map<string, ShoppingItem>();
  return {
    products: new Map<string, Product>(),
    ean: new Map<string, EanRecord>(),
    settings: null,
    shopping,
  };
}

// ─── ProductRepository ───────────────────────────────────────────────────────

export function createProductRepository(store: InMemoryStore): ProductRepository {
  return {
    async list(): Promise<readonly Product[]> {
      return Array.from(store.products.values());
    },

    async getById(id: string): Promise<Product | null> {
      return store.products.get(id) ?? null;
    },

    async save(product: Product): Promise<void> {
      store.products.set(product.id, product);
    },

    async remove(id: string): Promise<void> {
      store.products.delete(id);
    },
  };
}

// ─── EanRepository ───────────────────────────────────────────────────────────

export function createEanRepository(store: InMemoryStore): EanRepository {
  return {
    async getByEan(ean: string): Promise<EanRecord | null> {
      return store.ean.get(ean) ?? null;
    },

    async upsert(record: EanRecord): Promise<void> {
      store.ean.set(record.ean, record);
    },

    async incrementUsage(ean: string, nowMs?: number): Promise<EanRecord | null> {
      const existing = store.ean.get(ean);
      if (existing === undefined) {
        return null;
      }
      const updated: EanRecord = {
        ...existing,
        timesUsed: existing.timesUsed + 1,
        lastSeenAt: nowMs ?? Date.now(),
      };
      store.ean.set(ean, updated);
      return updated;
    },

    async list(): Promise<readonly EanRecord[]> {
      return Array.from(store.ean.values());
    },

    async replaceAll(records: readonly EanRecord[]): Promise<void> {
      store.ean = new Map(records.map(record => [record.ean, record]));
    },
  };
}

// ─── SettingsRepository ──────────────────────────────────────────────────────

export function createSettingsRepository(store: InMemoryStore): SettingsRepository {
  return {
    async get(): Promise<AppSettings> {
      if (store.settings === null) {
        return DEFAULT_APP_SETTINGS;
      }
      // Mismo contrato que AsyncStorage: valores fuera de rango → defaults.
      return validateSettings(store.settings).valid ? store.settings : DEFAULT_APP_SETTINGS;
    },

    async save(settings: AppSettings): Promise<void> {
      store.settings = settings;
    },
  };
}

// ─── ShoppingRepository ───────────────────────────────────────────────────────

export function createShoppingRepository(store: InMemoryStore): ShoppingRepository {
  return buildShoppingRepository(
    async () => Array.from(store.shopping.values()),
    async items => {
      store.shopping = new Map(items.map(i => [i.id, i]));
    },
  );
}
