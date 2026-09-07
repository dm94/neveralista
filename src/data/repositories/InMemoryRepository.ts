// ─── In-memory repository (for integration tests) ────────────────────────────
// Full contract implementation backed by plain JavaScript Maps.
// Satisfies the same three repository interfaces as AsyncStorageRepository,
// so the integration test suite can run the complete contract without I/O.
//
// This is the spec for any future backend (SQLite, REST, etc.): drop in a
// different adapter with the same interface and all integration tests keep
// passing.

import type {
  Exercise,
  Session,
  WorkoutTemplate,
} from '../../domain/types';
import type {
  ExerciseRepository,
  Preferences,
  PreferencesRepository,
  SessionRepository,
  WorkoutTemplateRepository,
} from './types';
import { getLocalExerciseCatalog } from '../../domain/catalog';

// ─── State ──────────────────────────────────────────────────────────────────

interface InMemoryStore {
  templates: Map<string, WorkoutTemplate>;
  sessions: Map<string, Session>;
  activeSession: Session | null;
  exercises: Map<string, Exercise>;
  preferences: Preferences | null;
}

/** Create a fresh, empty in-memory store. */
export function createInMemoryStore(): InMemoryStore {
  return {
    templates: new Map<string, WorkoutTemplate>(),
    sessions: new Map<string, Session>(),
    activeSession: null,
    exercises: new Map<string, Exercise>(),
    preferences: null,
  };
}

// ─── WorkoutTemplateRepository ───────────────────────────────────────────────

export function createWorkoutTemplateRepository(
  store: InMemoryStore,
): WorkoutTemplateRepository {
  return {
    async getAll(): Promise<readonly WorkoutTemplate[]> {
      return Array.from(store.templates.values());
    },

    async getById(id: string): Promise<WorkoutTemplate | null> {
      return store.templates.get(id) ?? null;
    },

    async save(template: WorkoutTemplate): Promise<void> {
      store.templates.set(template.id, template);
    },

    async update(template: WorkoutTemplate): Promise<void> {
      if (!store.templates.has(template.id)) {
        throw new Error(`update: template ${template.id} not found`);
      }
      store.templates.set(template.id, template);
    },

    async delete(id: string): Promise<void> {
      store.templates.delete(id);
    },
  };
}

// ─── SessionRepository ───────────────────────────────────────────────────────

export function createSessionRepository(store: InMemoryStore): SessionRepository {
  return {
    async saveActive(session: Session | null): Promise<void> {
      store.activeSession = session;
    },

    async getActive(): Promise<Session | null> {
      return store.activeSession;
    },

    async saveCompleted(session: Session): Promise<void> {
      // Move from active into history, removing any stale entry for the same id
      if (store.activeSession?.id === session.id) {
        store.activeSession = null;
      }
      store.sessions.set(session.id, session);
    },

    async getHistory(): Promise<readonly Session[]> {
      return Array.from(store.sessions.values())
        .filter((s) => s.endedAt !== undefined && s.endedAt !== null)
        .sort((a, b) => b.startedAt - a.startedAt);
    },

    async getById(id: string): Promise<Session | null> {
      if (store.activeSession?.id === id) return store.activeSession;
      return store.sessions.get(id) ?? null;
    },

    async delete(id: string): Promise<void> {
      store.sessions.delete(id);
      if (store.activeSession?.id === id) {
        store.activeSession = null;
      }
    },
  };
}

// ─── ExerciseRepository ──────────────────────────────────────────────────────

export function createExerciseRepository(store: InMemoryStore): ExerciseRepository {
  return {
    async getAll(): Promise<readonly Exercise[]> {
      return Array.from(store.exercises.values());
    },

    async getById(id: string): Promise<Exercise | null> {
      return store.exercises.get(id) ?? null;
    },

    async save(exercise: Exercise): Promise<void> {
      store.exercises.set(exercise.id, exercise);
    },

    async update(exercise: Exercise): Promise<void> {
      if (!store.exercises.has(exercise.id)) {
        throw new Error(`update: exercise ${exercise.id} not found`);
      }
      store.exercises.set(exercise.id, exercise);
    },

    async delete(id: string): Promise<void> {
      store.exercises.delete(id);
    },

    async seedCatalog(): Promise<void> {
      if (store.exercises.size > 0) return;
      const catalog = getLocalExerciseCatalog();
      for (const ex of catalog) {
        store.exercises.set(ex.id, ex);
      }
    },
  };
}

// ─── PreferencesRepository ──────────────────────────────────────────────────

export function createPreferencesRepository(store: InMemoryStore): PreferencesRepository {
  return {
    async getPreferences(): Promise<Preferences | null> {
      return store.preferences;
    },
    async savePreferences(prefs: Preferences): Promise<void> {
      store.preferences = prefs;
    },
  };
}
