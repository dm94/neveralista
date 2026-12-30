// ─── Repository public surface (re-exported for the UI) ──────────────────────
// Per the architecture rule (docs/architecture/00-architecture.md):
//   ui → domain ← data
// the **interfaces** live here under `@/data/repositories` so the UI has a
// single import line and stays decoupled from the storage backend.
//
// The implementations in this folder (AsyncStorage, InMemory, …) satisfy
// these interfaces and are constructed via `repositoryFactory`.

import type {AppSettings, EanRecord, Product, ShoppingItem} from '../../domain/types';

// ─── ProductRepository ───────────────────────────────────────────────────────

/** Persistencia del inventario (lista de productos). */
export interface ProductRepository {
  /** Todos los productos del inventario. */
  list(): Promise<readonly Product[]>;
  /** Un producto por id; `null` si no existe. */
  getById(id: string): Promise<Product | null>;
  /** Inserta o actualiza (por `id`). */
  save(product: Product): Promise<void>;
  /** Elimina por `id` (no-op si no existe). */
  remove(id: string): Promise<void>;
}

// ─── ShoppingRepository ──────────────────────────────────────────────────────

/** Persistencia de la lista de la compra. */
export interface ShoppingRepository {
  list(): Promise<readonly ShoppingItem[]>;
  getById(id: string): Promise<ShoppingItem | null>;
  save(item: ShoppingItem): Promise<'saved' | 'duplicate'>;
  remove(id: string): Promise<void>;
  replaceAll(items: readonly ShoppingItem[]): Promise<void>;
}

// ─── EanRepository ───────────────────────────────────────────────────────────

/** Persistencia de la BD local aprendida de códigos de barras (EAN-13). */
export interface EanRepository {
  /** Registro aprendido para ese EAN; `null` si es desconocido. */
  getByEan(ean: string): Promise<EanRecord | null>;
  /** Inserta o reemplaza el registro (por `record.ean`). */
  upsert(record: EanRecord): Promise<void>;
  /**
   * Marca el EAN como reutilizado: incrementa `timesUsed` y actualiza
   * `lastSeenAt`. Devuelve el registro actualizado, o `null` si el EAN
   * no existe en la BD local.
   */
  incrementUsage(ean: string, nowMs?: number): Promise<EanRecord | null>;
  /** Todos los registros aprendidos (para exportar copias). */
  list(): Promise<readonly EanRecord[]>;
  /** Reemplaza la BD completa (importar copia). */
  replaceAll(records: readonly EanRecord[]): Promise<void>;
}

// ─── SettingsRepository ──────────────────────────────────────────────────────

/** Persistencia de los ajustes de la app. */
export interface SettingsRepository {
  /**
   * Ajustes guardados. Si no existen (primera ejecución) o el blob está
   * corrupto, devuelve `DEFAULT_APP_SETTINGS` (nunca `null`).
   */
  get(): Promise<AppSettings>;
  /** Guarda los ajustes completos. */
  save(settings: AppSettings): Promise<void>;
}
