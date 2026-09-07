// ─── AsyncStorage repository implementation ────────────────────────────────────
// Implements the repository interfaces from src/domain/types using
// @react-native-async-storage/async-storage. Every method is async and
// serialises/deserialises through the JSON codec in ../storage/serializer.ts.
//
// Rules enforced by this implementation:
//   - All keys are versioned under `gymbrosaurio/v1/` (see storage/keys.ts).
//   - Sessions without `endedAt` are stored in KEY_ACTIVE_SESSION and NEVER
//     appear in getHistory().
//   - The active session is persisted AFTER EVERY transition (ADR-007); callers
//     must invoke saveActive() after completeSet, startRest, pauseSession, etc.
//   - JSON corruption is caught by the schema validator and degrades to empty.
//
// Web exclusion: the AsyncStorage implementation is NOT bundled for the web build
// (metro.config.js resolves `react-native` → `react-native-web` on the web platform).
// Instead, the web app uses the InMemoryRepository via repositoryFactory, which
// returns in-memory storage when `process.env.NODE_ENV !== 'test'` but
// the web platform detects it via the factory's `isTestEnvironment()` guard.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Exercise,
  Session,
  WorkoutTemplate,
} from '../../domain/types';
import {
  decode,
  encode,
  isExerciseArray,
  isSession,
  isSessionArray,
  isWorkoutTemplateArray,
} from '../storage/serializer';
import { runMigrations } from '../storage/migration';
import {
  KEY_ACTIVE_SESSION,
  KEY_EXERCISES,
  KEY_PREFERENCES,
  KEY_SESSIONS,
  KEY_TEMPLATES,
} from '../storage/keys';
import type {
  ExerciseRepository,
  Preferences,
  PreferencesRepository,
  SessionRepository,
  WorkoutTemplateRepository,
} from './types';

// ─── Shared storage surface ──────────────────────────────────────────────────

/** Minimal AsyncStorage interface used by both the implementation and the mock. */
export interface AsyncStorageInterface {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  multiGet(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
}

/** Cast the singleton AsyncStorage instance to our interface. */
function storage(): AsyncStorageInterface {
  return AsyncStorage as unknown as AsyncStorageInterface;
}

// ─── Base repository ─────────────────────────────────────────────────────────

/**
 * Run migrations before every public read to ensure stale data is upgraded
 * to the current schema on first access.
 */
async function ensureMigrated(): Promise<void> {
  await runMigrations(storage());
}

// ─── WorkoutTemplateRepository ───────────────────────────────────────────────

/** @satisfies WorkoutTemplateRepository */
export const workoutTemplateRepository: WorkoutTemplateRepository = {
  async getAll(): Promise<readonly WorkoutTemplate[]> {
    await ensureMigrated();
    const raw = await storage().getItem(KEY_TEMPLATES);
    if (raw === null) return [];
    const result = decode(raw, isWorkoutTemplateArray);
    return result.ok ? result.value : [];
  },

  async getById(id: string): Promise<WorkoutTemplate | null> {
    const all = await this.getAll();
    return all.find((t) => t.id === id) ?? null;
  },

  async save(template: WorkoutTemplate): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const exists = all.some((t) => t.id === template.id);
    const next = exists ? all.map((t) => (t.id === template.id ? template : t)) : [...all, template];
    await storage().setItem(KEY_TEMPLATES, encode(next));
  },

  async update(template: WorkoutTemplate): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const idx = all.findIndex((t) => t.id === template.id);
    if (idx === -1) {
      throw new Error(`update: template ${template.id} not found`);
    }
    const next = all.slice();
    next[idx] = template;
    await storage().setItem(KEY_TEMPLATES, encode(next));
  },

  async delete(id: string): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const next = all.filter((t) => t.id !== id);
    await storage().setItem(KEY_TEMPLATES, encode(next));
  },
};

// ─── SessionRepository ───────────────────────────────────────────────────────

/** @satisfies SessionRepository */
export const sessionRepository: SessionRepository = {
  /**
   * Persist the in-progress session after every transition (ADR-007).
   * Callers MUST invoke this after every completeSet, exercise change, etc.
   * Sessions without endedAt are stored in KEY_ACTIVE_SESSION only.
   */
  async saveActive(session: Session): Promise<void> {
    await ensureMigrated();
    await storage().setItem(KEY_ACTIVE_SESSION, encode(session));
  },

  /** Load the session that was last persisted as active; null if none. */
  async getActive(): Promise<Session | null> {
    await ensureMigrated();
    const raw = await storage().getItem(KEY_ACTIVE_SESSION);
    if (raw === null) return null;
    const result = decode(raw, isSession);
    return result.ok ? result.value : null;
  },

  /**
   * Move the active session into the history list with its endedAt timestamp.
   * After finalisation the session is removed from KEY_ACTIVE_SESSION.
   */
  async saveCompleted(session: Session): Promise<void> {
    await ensureMigrated();
    const history = await this.getHistory();
    // Remove any orphaned entry (shouldn't happen, but defensive)
    const withoutDup = history.filter((s) => s.id !== session.id);
    const next = [...withoutDup, session];
    await storage().setItem(KEY_SESSIONS, encode(next));
    await storage().removeItem(KEY_ACTIVE_SESSION);
  },

  /**
   * Return all sessions with a defined `endedAt`, ordered by `startedAt` descending.
   * Sessions in progress (no endedAt) are intentionally excluded so the history
   * shows only completed training records.
   */
  async getHistory(): Promise<readonly Session[]> {
    await ensureMigrated();
    const raw = await storage().getItem(KEY_SESSIONS);
    if (raw === null) return [];
    const result = decode(raw, isSessionArray);
    if (!result.ok) return [];
    // Filter: only completed sessions appear in history
    return result.value
      .filter((s) => s.endedAt !== undefined && s.endedAt !== null)
      .sort((a, b) => b.startedAt - a.startedAt);
  },

  async getById(id: string): Promise<Session | null> {
    const active = await this.getActive();
    if (active?.id === id) return active;
    const history = await this.getHistory();
    return history.find((s) => s.id === id) ?? null;
  },

  async delete(id: string): Promise<void> {
    await ensureMigrated();
    // Remove from history
    const history = await this.getHistory();
    const without = history.filter((s) => s.id !== id);
    await storage().setItem(KEY_SESSIONS, encode(without));
    // Remove from active if present
    const active = await this.getActive();
    if (active?.id === id) {
      await storage().removeItem(KEY_ACTIVE_SESSION);
    }
  },
};

// ─── ExerciseRepository ─────────────────────────────────────────────────────

/** @satisfies ExerciseRepository */
export const exerciseRepository: ExerciseRepository = {
  async getAll(): Promise<readonly Exercise[]> {
    await ensureMigrated();
    const raw = await storage().getItem(KEY_EXERCISES);
    if (raw === null) return [];
    const result = decode(raw, isExerciseArray);
    return result.ok ? result.value : [];
  },

  async getById(id: string): Promise<Exercise | null> {
    const all = await this.getAll();
    return all.find((e) => e.id === id) ?? null;
  },

  async save(exercise: Exercise): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const exists = all.some((e) => e.id === exercise.id);
    const next = exists ? all.map((e) => (e.id === exercise.id ? exercise : e)) : [...all, exercise];
    await storage().setItem(KEY_EXERCISES, encode(next));
  },

  async update(exercise: Exercise): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const idx = all.findIndex((e) => e.id === exercise.id);
    if (idx === -1) {
      throw new Error(`update: exercise ${exercise.id} not found`);
    }
    const next = all.slice();
    next[idx] = exercise;
    await storage().setItem(KEY_EXERCISES, encode(next));
  },

  async delete(id: string): Promise<void> {
    await ensureMigrated();
    const all = await this.getAll();
    const next = all.filter((e) => e.id !== id);
    await storage().setItem(KEY_EXERCISES, encode(next));
  },

  /**
   * Seed the exercise catalog from the domain default if no exercises exist.
   * Safe to call on every startup; it is idempotent.
   */
  async seedCatalog(): Promise<void> {
    await ensureMigrated();
    const existing = await this.getAll();
    if (existing.length > 0) return;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const catalog = getDefaultExercises();
    await storage().setItem(KEY_EXERCISES, encode(catalog));
  },
};

// ─── PreferencesRepository ──────────────────────────────────────────────────
// Single JSON blob under `gymbrosaurio/v1/preferences`. Corrupt or unknown
// shapes degrade to `null` (→ defaults) instead of throwing.

/** Structural guard shared with the UI layer (kept in sync with ui/theme/preferences.ts). */
function isPreferencesShape(v: unknown): v is Preferences {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  const okMode = o['themeMode'] === 'light' || o['themeMode'] === 'dark' || o['themeMode'] === 'system';
  const okUnit = o['weightUnit'] === 'kg' || o['weightUnit'] === 'lb';
  return okMode && okUnit;
}

/** @satisfies PreferencesRepository */
export const preferencesRepository: PreferencesRepository = {
  async getPreferences(): Promise<Preferences | null> {
    await ensureMigrated();
    const raw = await storage().getItem(KEY_PREFERENCES);
    if (raw === null) return null;
    const result = decode(raw, isPreferencesShape);
    return result.ok ? result.value : null;
  },

  async savePreferences(prefs: Preferences): Promise<void> {
    await ensureMigrated();
    await storage().setItem(KEY_PREFERENCES, encode(prefs));
  },
};

// ─── Internal helpers ───────────────────────────────────────────────────────

/**
 * Placeholder import resolved at runtime to avoid a circular dependency
 * between the repository and the domain catalog. The domain layer ships the
 * seed data; this file just references it lazily.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getDefaultExercises = (): readonly Exercise[] =>
  // eslint-disable-next-line @typescript-eslint/no-var-requires, import/no-require-imports
  (require('../../domain/catalog') as any).DEFAULT_EXERCISES as readonly Exercise[];
