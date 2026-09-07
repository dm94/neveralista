// ─── Template helpers (pure logic, no React) ──────────────────────────────────
// These helpers live in the UI layer (src/ui/templates/) so they can be
// imported directly by screens without coupling to data layer internals.
// The repository is passed in as a dependency — making these functions
// testable with the InMemoryRepository in tests.
//
// They are intentionally free of React/AsyncStorage imports so they can be
// tested in the node Jest environment (testEnvironment: node).
//
// Per-series model: every TemplateExercise stores an explicit
// `sets: SetConfig[]` array — one entry per series, each with its own target
// (reps XOR time), optional target weight and rest seconds. The editor works
// with a `LocalExercise.sets: LocalSet[]` shape that mirrors the domain and is
// converted only at persistence time (and back when loading).

import { newId } from '../../domain/ids';
import type { SetConfig, TemplateExercise, WorkoutTemplate } from '../../domain/types';
import {
  DEFAULT_SERIES_COUNT,
  DEFAULT_REPS,
  DEFAULT_REST_SECONDS,
  MIN_SERIES,
  MAX_SERIES,
  addSeries as addSeriesDomain,
  removeSeriesAt as removeSeriesDomain,
  setSeriesTarget as setSeriesTargetDomain,
  setSeriesRest as setSeriesRestDomain,
  setSeriesWeight as setSeriesWeightDomain,
} from '../../domain/templateSeries';

// ─── Constants ───────────────────────────────────────────────────────────────

export const DEFAULT_SERIES = DEFAULT_SERIES_COUNT;
export const MIN_SETS = MIN_SERIES;
export const MAX_SETS = MAX_SERIES;

// ─── Local (UI) model ─────────────────────────────────────────────────────────

/** One editable series row in the template editor. Reps and time are exclusive. */
export interface LocalSet {
  /** Target reps; null for time-based series. */
  readonly reps: number | null;
  /** Target duration in seconds; null for rep-based series. */
  readonly time: number | null;
  /** Optional target weight in kg; null = not configured. */
  readonly weight: number | null;
  /** Rest after this series, in seconds (>= 0). */
  readonly restSeconds: number;
}

/** One editable exercise row in the template editor. */
export interface LocalExercise {
  readonly exerciseId: string;
  readonly exerciseName: string;
  readonly sets: readonly LocalSet[];
}

// ─── Conversion local ⇄ domain ────────────────────────────────────────────────

/** Convert an editable row to domain SetConfig[] (persistence time). */
export function toSetConfigs(sets: readonly LocalSet[]): SetConfig[] {
  return sets.map((s) => {
    const cfg: SetConfig = { restSeconds: s.restSeconds };
    if (s.time !== null) {
      (cfg as { targetTime?: number }).targetTime = s.time;
    } else {
      (cfg as { targetReps?: number }).targetReps = s.reps ?? DEFAULT_REPS;
    }
    if (s.weight !== null) {
      (cfg as { targetWeight?: number }).targetWeight = s.weight;
    }
    return cfg;
  });
}

/** Convert domain SetConfig[] to the editable LocalSet[] shape (load time). */
export function toLocalSets(sets: readonly SetConfig[]): LocalSet[] {
  return sets.map((cfg) => ({
    reps: cfg.targetReps ?? null,
    time: cfg.targetTime ?? null,
    weight: cfg.targetWeight ?? null,
    restSeconds: cfg.restSeconds,
  }));
}

// ─── Default config ───────────────────────────────────────────────────────────

/** Build a default LocalSet (10 reps, 90 s rest) for newly added series. */
export function makeDefaultLocalSet(): LocalSet {
  return { reps: DEFAULT_REPS, time: null, weight: null, restSeconds: DEFAULT_REST_SECONDS };
}

/** Build a default time-based LocalSet for newly added series. */
export function makeDefaultTimeLocalSet(durationSeconds = 30): LocalSet {
  return { reps: null, time: durationSeconds, weight: null, restSeconds: DEFAULT_REST_SECONDS };
}

/**
 * Build the default LocalExercise for a newly picked exercise.
 * Creates `DEFAULT_SERIES_COUNT` identical series using `DEFAULT_REPS`.
 */
export function computeDefaultSetConfig(): LocalExercise {
  const sets: LocalSet[] = Array.from({ length: DEFAULT_SERIES_COUNT }, () =>
    makeDefaultLocalSet(),
  );
  return {
    exerciseId: '',
    exerciseName: '',
    sets,
  };
}

// ─── Template factory ─────────────────────────────────────────────────────────

export interface CreateTemplateOptions {
  readonly name: string;
  readonly exercises?: ReadonlyArray<{
    readonly exerciseId: string;
    readonly sets: readonly LocalSet[];
  }>;
}

/**
 * Create a new WorkoutTemplate with a fresh ID and the current timestamp.
 * Exercises passed as options are converted to TemplateExercise[] with
 * correct ordering and per-series set configs.
 */
export function createTemplate(options: CreateTemplateOptions): WorkoutTemplate {
  const now = Date.now();
  const exercises: readonly TemplateExercise[] =
    options.exercises !== undefined
      ? options.exercises.map((ex, idx) => ({
          exerciseId: ex.exerciseId,
          order: idx,
          sets: toSetConfigs(ex.sets),
        }))
      : [];

  return {
    id: newId(),
    name: options.name.trim(),
    createdAt: now,
    updatedAt: now,
    exercises,
  };
}

// ─── Template mutation ─────────────────────────────────────────────────────────

export interface UpdateTemplateOptions {
  readonly name: string;
  readonly exercises: ReadonlyArray<{
    readonly exerciseId: string;
    readonly sets: readonly LocalSet[];
  }>;
}

/**
 * Return a new WorkoutTemplate with updated fields and bumped updatedAt.
 * The original template is not mutated.
 */
export function updateTemplate(
  original: WorkoutTemplate,
  options: UpdateTemplateOptions,
): WorkoutTemplate {
  const exercises: readonly TemplateExercise[] = options.exercises.map((ex, idx) => ({
    exerciseId: ex.exerciseId,
    order: idx,
    sets: toSetConfigs(ex.sets),
  }));

  return {
    ...original,
    name: options.name.trim(),
    updatedAt: Date.now(),
    exercises,
  };
}

/** Wrapper: calls repository.delete(id). */
export async function deleteTemplate(
  repo: { delete(id: string): Promise<void> },
  id: string,
): Promise<void> {
  await repo.delete(id);
}

// ─── Editor series mutations (pure, delegated to domain) ──────────────────────

/** Add a series row to a LocalExercise (copy of the last one, or default). */
export function addLocalSeries(exercise: LocalExercise): LocalExercise {
  const domainTe: TemplateExercise = {
    exerciseId: exercise.exerciseId,
    order: 0,
    sets: toSetConfigs(exercise.sets),
  };
  const updated = addSeriesDomain(domainTe);
  return { ...exercise, sets: toLocalSets(updated.sets) };
}

/** Remove the series at `index`; throws via domain when it's the only one. */
export function removeLocalSeriesAt(exercise: LocalExercise, index: number): LocalExercise {
  const domainTe: TemplateExercise = {
    exerciseId: exercise.exerciseId,
    order: 0,
    sets: toSetConfigs(exercise.sets),
  };
  const updated = removeSeriesDomain(domainTe, index);
  return { ...exercise, sets: toLocalSets(updated.sets) };
}

/** Update reps / time of one series. Passing the other mode switches the series mode. */
export function updateLocalSeriesTarget(
  exercise: LocalExercise,
  index: number,
  updates: { targetReps?: number; targetTime?: number },
): LocalExercise {
  const domainTe: TemplateExercise = {
    exerciseId: exercise.exerciseId,
    order: 0,
    sets: toSetConfigs(exercise.sets),
  };
  const updated = setSeriesTargetDomain(domainTe, index, updates);
  return { ...exercise, sets: toLocalSets(updated.sets) };
}

/** Update the rest seconds of one series. */
export function updateLocalSeriesRest(
  exercise: LocalExercise,
  index: number,
  restSeconds: number,
): LocalExercise {
  const domainTe: TemplateExercise = {
    exerciseId: exercise.exerciseId,
    order: 0,
    sets: toSetConfigs(exercise.sets),
  };
  const updated = setSeriesRestDomain(domainTe, index, restSeconds);
  return { ...exercise, sets: toLocalSets(updated.sets) };
}

/** Update (or clear) the target weight of one series. */
export function updateLocalSeriesWeight(
  exercise: LocalExercise,
  index: number,
  weight: number | null,
): LocalExercise {
  const domainTe: TemplateExercise = {
    exerciseId: exercise.exerciseId,
    order: 0,
    sets: toSetConfigs(exercise.sets),
  };
  const updated = setSeriesWeightDomain(domainTe, index, weight ?? undefined);
  return { ...exercise, sets: toLocalSets(updated.sets) };
}

// ─── Name duplication ─────────────────────────────────────────────────────────

/**
 * Check whether `name` already exists in the template list.
 * Comparison is case-insensitive and trimmed.
 * Pass `skipId` to exclude the template being edited (so renaming "Empuje" to
 * "EMPUJE" doesn't flag itself as a duplicate).
 */
export function duplicateNameExists(
  name: string,
  templates: readonly WorkoutTemplate[],
  skipId?: string,
): boolean {
  const normalized = name.trim().toLowerCase();
  return templates.some(
    (t) => t.name.trim().toLowerCase() === normalized && t.id !== skipId,
  );
}
