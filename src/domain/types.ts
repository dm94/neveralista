export type Unit = 'unit' | 'g' | 'kg' | 'ml' | 'l' | 'pack';
export const UNITS: readonly Unit[] = ['unit', 'g', 'kg', 'ml', 'l', 'pack'] as const;
export type StorageLocation = 'fridge' | 'freezer' | 'pantry' | 'other';
export const STORAGE_LOCATIONS: readonly StorageLocation[] = [
  'fridge',
  'freezer',
  'pantry',
  'other',
] as const;
export interface Quantity {
  readonly value: number;
}
export interface ShoppingItem {
  readonly id: string;
  readonly name: string;
  readonly quantity: Quantity;
  readonly unit: Unit;
  readonly purchased: boolean;
  readonly transferId?: string;
  readonly addedAt?: number;
}
export interface Product {
  readonly id: string;
  readonly name: string;
  readonly ean?: string;
  readonly quantity: Quantity;
  readonly unit: Unit;
  readonly addedAt: number;
  readonly expiresAt?: number;
  readonly bestBefore?: boolean;
  readonly openedAt?: number;
  readonly frozenAt?: number;
  readonly category?: string;
  readonly notes?: string;
  readonly location?: StorageLocation;
}
export interface Template {
  readonly product: Product;
  readonly uses: number;
  readonly favorite: boolean;
}
export interface EanRecord {
  readonly ean: string;
  readonly name: string;
  readonly defaultQuantity?: Quantity;
  readonly unit?: Unit;
  readonly category?: string;
  readonly lastSeenAt: number;
  readonly timesUsed: number;
}
export interface AppSettings {
  readonly visionBaseUrl: string;
  readonly visionModel: string;
  readonly visionApiKey?: string;
  readonly warnDaysBefore: number;
  readonly notifyHour: number;
}
export const DEFAULT_APP_SETTINGS: AppSettings = {
  visionBaseUrl: 'https://api.openai.com/v1',
  visionModel: 'gpt-4o-mini',
  warnDaysBefore: 3,
  notifyHour: 9,
} as const;
export type ExpiryStatus = 'expired' | 'soon' | 'ok' | 'none';
export type NotificationType = 'expiring' | 'expired';
export interface NotificationPlanEntry {
  readonly productId: string;
  readonly productName: string;
  readonly type: NotificationType;
  readonly scheduledAt: number;
  readonly daysLeft: number;
}
export type ValidationIssueCode =
  | 'PRODUCT_NAME_REQUIRED'
  | 'PRODUCT_QUANTITY_INVALID'
  | 'PRODUCT_EXPIRY_INVALID'
  | 'PRODUCT_EAN_INVALID'
  | 'SHOPPING_NAME_REQUIRED'
  | 'SHOPPING_QUANTITY_INVALID'
  | 'SETTINGS_WARN_DAYS_INVALID'
  | 'SETTINGS_NOTIFY_HOUR_INVALID'
  | 'SETTINGS_BASE_URL_INVALID'
  | 'EAN_FORMAT_INVALID'
  | 'EAN_CHECKSUM_INVALID';
export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly message: string;
}
export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}
