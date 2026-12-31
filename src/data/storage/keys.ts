export const STORAGE_NAMESPACE = 'neveralista';
export const CURRENT_VERSION = 'v1' as const;
export const KEY_PREFIX = `${STORAGE_NAMESPACE}.${CURRENT_VERSION}` as const;
export const KEY_PRODUCTS = 'neveralista.products.v1' as const;
export const KEY_EAN = 'neveralista.ean.v1' as const;
export const KEY_SETTINGS = 'neveralista.settings.v1' as const;
export const KEY_SHOPPING = 'neveralista.shopping.v1' as const;
export const KEY_UI_PREFERENCES = 'neveralista.prefs.v1' as const;
export const KEY_NOTIFICATIONS = 'neveralista.notifications.v1' as const;
export const KEY_TEMPLATES = 'neveralista.templates.v1';
export const KEY_INVENTORY_VIEW = 'neveralista.inventoryView.v1' as const;
export const KEY_ONBOARDING = 'neveralista.onboarding.v1' as const;
export const ALL_V1_KEYS: readonly string[] = [
  KEY_PRODUCTS,
  KEY_TEMPLATES,
  KEY_EAN,
  KEY_SETTINGS,
  KEY_UI_PREFERENCES,
  KEY_NOTIFICATIONS,
  KEY_SHOPPING,
  KEY_INVENTORY_VIEW,
  KEY_ONBOARDING,
] as const;
export function isV1Key(key: string): boolean {
  return key.startsWith(`${KEY_PREFIX}.`);
}
