// ─── Versioned storage keys (NeveraLista) ────────────────────────────────────
// Todas las claves empiezan por `neveralista.` y llevan versión (`v1`). El
// segmento de versión permite migrar en un futuro si cambia el formato en
// disco: bump a v2 → leer v1 una vez, transformar, escribir v2.
//
// Las claves describen QUÉ contienen, no QUIÉN las lee: el repositorio es el
// único consumidor; la UI nunca toca AsyncStorage directamente.

/** Prefijo de namespace de todas las claves de la app. */
export const STORAGE_NAMESPACE = 'neveralista';

/** Versión del esquema en disco. Bump cuando cambie la forma de los datos. */
export const CURRENT_VERSION = 'v1' as const;

/** Prefijo completo de la versión actual. */
export const KEY_PREFIX = `${STORAGE_NAMESPACE}.${CURRENT_VERSION}` as const;

/** Inventario del usuario: lista de productos. */
export const KEY_PRODUCTS = 'neveralista.products.v1' as const;

/** BD local aprendida de códigos de barras (mapa EAN → registro). */
export const KEY_EAN = 'neveralista.ean.v1' as const;

/** Ajustes de la app (visión IA, avisos). */
export const KEY_SETTINGS = 'neveralista.settings.v1' as const;

/** Lista de la compra. */
export const KEY_SHOPPING = 'neveralista.shopping.v1' as const;

/** Preferencias de UI (tema claro/oscuro/sistema). Un único blob JSON. */
export const KEY_UI_PREFERENCES = 'neveralista.prefs.v1' as const;

/**
 * Estado de la fase de notificaciones: dedupe por día natural y registro
 * de la última sincronización. Un único blob JSON.
 */
export const KEY_NOTIFICATIONS = 'neveralista.notifications.v1' as const;

/**
 * Lista canónica de todas las claves v1. Cualquier clave fuera de esta lista,
 * o con otro prefijo de versión, se considera ajena y se ignora al leer.
 */
export const ALL_V1_KEYS: readonly string[] = [
  KEY_PRODUCTS,
  KEY_EAN,
  KEY_SETTINGS,
  KEY_UI_PREFERENCES,
  KEY_NOTIFICATIONS,
  KEY_SHOPPING,
] as const;

/** True cuando `key` pertenece al namespace v1 de esta app. */
export function isV1Key(key: string): boolean {
  return key.startsWith(`${KEY_PREFIX}.`);
}
