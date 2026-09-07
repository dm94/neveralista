// ─── Storage version migration ───────────────────────────────────────────────
// The v1 namespace ships in the MVP. When the on-disk shape changes we will:
//   1. Bump CURRENT_VERSION in keys.ts to 'v2'.
//   2. Add a `migrateV1ToV2` step here that reads the old keys, transforms
//      each value, and writes the new keys.
//   3. Keep the v1 reader around for one release so a user upgrading from
//      the previous version is migrated on first read instead of losing data.
//
// For now (MVP) there is nothing to migrate; this file is the placeholder
// the next sprint will hang real logic on. Keeping it empty-but-present makes
// the upgrade path obvious without forcing dead code today.

import { CURRENT_VERSION } from './keys';

/**
 * Plan: declare the set of migrations from `from` → CURRENT_VERSION. The
 * factory below is a no-op today, but its signature is the contract: every
 * migration receives the raw AsyncStorage-like interface and returns a
 * promise that resolves once the new shape is persisted.
 */
export interface MigrationStep {
  readonly from: string;
  readonly to: string;
  readonly run: (storage: MigrationStorage) => Promise<void>;
}

/**
 * Minimal storage surface a migration needs. Matches the subset of
 * AsyncStorage we actually use (getItem/setItem/removeItem + multiGet for
 * snapshots) so the test harness can drive it without RN.
 */
export interface MigrationStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  multiGet(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
}

/**
 * All known migrations. Empty in v1; extend this array when v2 lands.
 *
 * Order matters: the runner walks top-to-bottom and stops when `current` matches
 * a step's `to`.
 */
export const MIGRATIONS: readonly MigrationStep[] = [] as const;

/**
 * Run every migration that brings the storage forward to CURRENT_VERSION.
 *
 * Today this is a no-op: MIGRATIONS is empty. The function still exists so
 * the repository can call it on every read without conditionals.
 */
export async function runMigrations(storage: MigrationStorage): Promise<void> {
  for (const step of MIGRATIONS) {
    if (step.to === CURRENT_VERSION) {
      await step.run(storage);
    }
  }
}
