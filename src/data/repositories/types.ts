import type {AppSettings, EanRecord, Product, ShoppingItem} from '../../domain/types';
export interface ProductRepository {
  list(): Promise<readonly Product[]>;
  getById(id: string): Promise<Product | null>;
  save(product: Product): Promise<void>;
  remove(id: string): Promise<void>;
}
export interface ShoppingRepository {
  list(): Promise<readonly ShoppingItem[]>;
  getById(id: string): Promise<ShoppingItem | null>;
  save(item: ShoppingItem): Promise<'saved' | 'duplicate'>;
  remove(id: string): Promise<void>;
  removePurchased(snapshot: readonly ShoppingItem[]): Promise<void>;
  replaceAll(items: readonly ShoppingItem[]): Promise<void>;
}
export interface EanRepository {
  getByEan(ean: string): Promise<EanRecord | null>;
  upsert(record: EanRecord): Promise<void>;
  incrementUsage(ean: string, nowMs?: number): Promise<EanRecord | null>;
  list(): Promise<readonly EanRecord[]>;
  replaceAll(records: readonly EanRecord[]): Promise<void>;
}
export interface SettingsRepository {
  get(): Promise<AppSettings>;
  save(settings: AppSettings): Promise<void>;
}
