// ─── Repository factory ─────────────────────────────────────────────────────
// Returns the appropriate repository implementations based on the runtime
// environment. The factory is the only place that knows whether we are in a
// test, dev, or production context.
//
// Environment detection:
//   - `process.env.NODE_ENV === 'test'` → InMemory (no AsyncStorage needed)
//   - All other values (development, production) → AsyncStorage
//
// Import this module in your app entry point:
//
//   import { repositories } from '@/data/repositories/repositoryFactory';
//   const { workoutTemplateRepository, sessionRepository, exerciseRepository } = repositories;
//
// The returned object is a frozen singleton per process.

import { createInMemoryStore, createWorkoutTemplateRepository, createSessionRepository, createExerciseRepository, createPreferencesRepository } from './InMemoryRepository';
import { workoutTemplateRepository, sessionRepository, exerciseRepository, preferencesRepository } from './AsyncStorageRepository';
import type { ExerciseRepository, PreferencesRepository, SessionRepository, WorkoutTemplateRepository } from './types';

export interface Repositories {
  readonly workoutTemplateRepository: WorkoutTemplateRepository;
  readonly sessionRepository: SessionRepository;
  readonly exerciseRepository: ExerciseRepository;
  readonly preferencesRepository: PreferencesRepository;
}

/** True when the current process is a Jest test (not an E2E, not a browser). */
export function isTestEnvironment(): boolean {
  // Jest sets NODE_ENV=test by convention. The jest.config.js preset also
  // injects global variables, but checking the env is the most portable signal.
  // We access process via globalThis to keep the file compatible with the
  // strict tsconfig that does NOT include @types/node.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  return g.process?.env?.NODE_ENV === 'test';
}

/** Singleton in-memory store (only created when in test environment). */
let _testStore: ReturnType<typeof createInMemoryStore> | null = null;

function getTestStore() {
  if (!_testStore) {
    _testStore = createInMemoryStore();
  }
  return _testStore;
}

/**
 * Reset the in-memory store between test runs.
 * Call this in a `beforeEach` or `beforeAll` to prevent cross-test pollution.
 *
 * Usage in a Jest test file:
 *
 *   import { resetTestStore } from '@/data/repositories/repositoryFactory';
 *
 *   beforeEach(() => { resetTestStore(); });
 */
export function resetTestStore(): void {
  _testStore = null;
}

/**
 * Factory: returns the repository singleton appropriate for the current environment.
 *
 * In production / development → AsyncStorage.
 * In tests → in-memory (fast, no I/O, deterministic).
 */
export function createRepositories(): Repositories {
  if (isTestEnvironment()) {
    const store = getTestStore();
    return Object.freeze({
      workoutTemplateRepository: createWorkoutTemplateRepository(store),
      sessionRepository: createSessionRepository(store),
      exerciseRepository: createExerciseRepository(store),
      preferencesRepository: createPreferencesRepository(store),
    });
  }

  // Production / development
  return Object.freeze({
    workoutTemplateRepository,
    sessionRepository,
    exerciseRepository,
    preferencesRepository,
  });
}

/**
 * The canonical repository instance for the current environment.
 * Lazily constructed on first access; frozen after creation.
 */
export const repositories: Repositories = createRepositories();
