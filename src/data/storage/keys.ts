// ─── Versioned storage keys ──────────────────────────────────────────────────
// All keys MUST start with `gymbrosaurio/v1/`. The version segment lets us
// run a one-shot migration when the on-disk shape changes (see migration.ts):
// bumping to v2 means reading v1 once, transforming, then writing v2.
//
// Keys are intentionally descriptive of WHAT they hold, not WHO is reading:
// the repository is the only consumer; UI never touches AsyncStorage directly.

/** Namespace prefix for every key this app writes to AsyncStorage. */
export const STORAGE_NAMESPACE = 'gymbrosaurio';

/** Current on-disk schema version. Bump this when the shape of stored data changes. */
export const CURRENT_VERSION = 'v1' as const;

/** Prefix every key in v1 with this. */
export const KEY_PREFIX = `${STORAGE_NAMESPACE}/${CURRENT_VERSION}` as const;

/** User-created workout templates (US-01, US-02, US-03). */
export const KEY_TEMPLATES = `${KEY_PREFIX}/templates` as const;

/** Completed (finalised) sessions, ordered by `startedAt` (US-15). */
export const KEY_SESSIONS = `${KEY_PREFIX}/sessions` as const;

/** The session that is in progress at the moment; null/absent = no active session (ADR-007). */
export const KEY_ACTIVE_SESSION = `${KEY_PREFIX}/active-session` as const;

/** Local exercise catalog (US-06). */
export const KEY_EXERCISES = `${KEY_PREFIX}/exercises` as const;

/**
 * User preferences (theme, units, …). Single JSON object keyed by `gymbrosaurio/v1/preferences`.
 * Sprint 3: introduced to persist the manual theme override chosen in Ajustes.
 */
export const KEY_PREFERENCES = `${KEY_PREFIX}/preferences` as const;

/**
 * The canonical list of all v1 keys. Any key not in this list, or with a
 * different version prefix, is treated as foreign and ignored on read —
 * see `serializer.ts` and `migration.ts`.
 */
export const ALL_V1_KEYS: readonly string[] = [
  KEY_TEMPLATES,
  KEY_SESSIONS,
  KEY_ACTIVE_SESSION,
  KEY_EXERCISES,
  KEY_PREFERENCES,
] as const;

/**
 * True when `key` is owned by the v1 namespace of this app.
 * Used as a cheap guard before reading a value back from AsyncStorage.
 */
export function isV1Key(key: string): boolean {
  return key.startsWith(`${KEY_PREFIX}/`);
}
