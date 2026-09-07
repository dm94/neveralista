// ─── Repository public surface (re-exported for the UI) ──────────────────────
// Per the architecture rule (ADR-003 + docs/architecture/00-architecture.md):
//   ui → domain ← data
// the **interfaces** live in `src/domain/` so the UI can depend on them
// without knowing the storage backend. This module simply re-exports those
// interfaces under the `@/data/repositories` path so the UI has a single
// import line:
//
//   import type { WorkoutTemplateRepository } from '@/data/repositories';
//
// and stays decoupled from the domain import surface.
//
// The implementations in this folder (AsyncStorage, InMemory, …) satisfy
// these interfaces and are constructed via `repositoryFactory`.

export type {
  ExerciseRepository,
  SessionRepository,
  WorkoutTemplateRepository,
} from '../../domain/types';

/**
 * Minimal preferences shape persisted by the UI layer.
 * The type lives here (data layer) because the AsyncStorage-backed implementation
 * lives in AsyncStorageRepository. The UI layer imports and extends it with the
 * UI-specific helpers (isPreferences, mergePreferences).
 */
export type WeightUnit = 'kg' | 'lb';

export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly weightUnit: WeightUnit;
}

/**
 * Persistence surface for user preferences (theme, units).
 * Implemented over the same AsyncStorage key namespace (`gymbrosaurio/v1/preferences`)
 * by AsyncStorageRepository, and over an in-memory Map by InMemoryRepository.
 */
export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}
