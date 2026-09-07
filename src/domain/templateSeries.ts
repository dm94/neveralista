// ─── Per-series operations on TemplateExercise ─────────────────────────────────
// Domain-pure helpers for managing the `sets: SetConfig[]` array on
// TemplateExercise. All functions are pure and return new immutable objects.
// These live in `src/domain/` so they can be imported by the session engine
// (for runtime session mutations) without pulling in UI layer code.
//
// Invariants enforced:
//   - Minimum 1 series (enforced by `ensureMinSeries` and all mutating helpers)
//   - targetReps / targetTime are mutually exclusive per set
//   - restSeconds >= 0, targetWeight >= 0, targetReps >= 1, targetTime >= 1

import type { SetConfig, TemplateExercise } from './types';
import { validateSetConfig } from './validation';

// ─── Constants ────────────────────────────────────────────────────────────────

export const DEFAULT_SERIES_COUNT = 3;
export const DEFAULT_REPS = 10;
export const DEFAULT_REST_SECONDS = 90;
export const MIN_SERIES = 1;
export const MAX_SERIES = 20;

// ─── Factory ─────────────────────────────────────────────────────────────────

/** Build a default SetConfig for a rep-based exercise. */
export function defaultRepSetConfig(): SetConfig {
  return { targetReps: DEFAULT_REPS, restSeconds: DEFAULT_REST_SECONDS };
}

/** Build a default SetConfig for a time-based exercise. */
export function defaultTimeSetConfig(durationSeconds = 30): SetConfig {
  return { targetTime: durationSeconds, restSeconds: DEFAULT_REST_SECONDS };
}

/**
 * Build a TemplateExercise from exerciseId with `count` identical series.
 * Used for backwards-compatible migration (old templates with 1 SetConfig).
 */
export function buildTemplateExercise(
  exerciseId: string,
  order: number,
  count: number,
  repConfig?: SetConfig,
  _timeConfig?: SetConfig,
): TemplateExercise {
  if (count < MIN_SERIES || count > MAX_SERIES) {
    throw new Error(`buildTemplateExercise: series count ${count} out of range`);
  }
  const base = repConfig ?? defaultRepSetConfig();
  const sets: readonly SetConfig[] = Array.from({ length: count }, () => ({
    ...base,
  }));
  return { exerciseId, order, sets };
}

// ─── Add / remove series ─────────────────────────────────────────────────────

/**
 * Append a new series (identical copy of the last existing series, or a default
 * rep-based config if the exercise has no sets yet).
 */
export function addSeries(te: TemplateExercise): TemplateExercise {
  const last = te.sets[te.sets.length - 1];
  const newSet = last ? { ...last } : defaultRepSetConfig();
  return { ...te, sets: [...te.sets, newSet] };
}

/**
 * Remove the series at `index`. Throws if index is out of bounds or would
 * reduce the exercise to fewer than MIN_SERIES series.
 */
export function removeSeriesAt(te: TemplateExercise, index: number): TemplateExercise {
  if (index < 0 || index >= te.sets.length) {
    throw new Error(`removeSeriesAt: index ${index} out of range`);
  }
  if (te.sets.length <= MIN_SERIES) {
    throw new Error('removeSeriesAt: cannot reduce below minimum series count');
  }
  return { ...te, sets: te.sets.filter((_, i) => i !== index) };
}

/**
 * Insert a new series at `index` (copied from the series at `index - 1`, or
 * default rep-based config if inserting at position 0). Throws if result
 * would exceed MAX_SERIES.
 */
export function insertSeriesAt(te: TemplateExercise, index: number): TemplateExercise {
  if (index < 0 || index > te.sets.length) {
    throw new Error(`insertSeriesAt: index ${index} out of range`);
  }
  if (te.sets.length >= MAX_SERIES) {
    throw new Error(`insertSeriesAt: cannot exceed maximum of ${MAX_SERIES} series`);
  }
  const copyFrom = index > 0 ? te.sets[index - 1]! : defaultRepSetConfig();
  const newSets = [...te.sets];
  newSets.splice(index, 0, { ...copyFrom });
  return { ...te, sets: newSets };
}

// ─── Update individual series ────────────────────────────────────────────────

/** Update reps and/or rest of a specific series. Throws on validation failure. */
export function setSeriesTarget(
  te: TemplateExercise,
  index: number,
  updates: { targetReps?: number; targetTime?: number },
): TemplateExercise {
  const current = te.sets[index];
  if (!current) throw new Error(`setSeriesTarget: no series at index ${index}`);
  // Build the replacement setConfig, honouring mutual exclusivity:
  // passing one mode clears the other.
  const base: SetConfig = { restSeconds: current.restSeconds };
  const withReps: SetConfig =
    current.targetWeight !== undefined
      ? { ...base, targetReps: 0, targetWeight: current.targetWeight }
      : { ...base, targetReps: 0 };
  const withTime: SetConfig = current.targetWeight !== undefined
    ? { ...base, targetTime: 0, targetWeight: current.targetWeight }
    : { ...base, targetTime: 0 };
  const replacement: SetConfig =
    updates.targetReps !== undefined
      ? { ...withReps, targetReps: updates.targetReps }
      : updates.targetTime !== undefined
        ? { ...withTime, targetTime: updates.targetTime }
        : current;
  // Validation
  if (updates.targetReps !== undefined && updates.targetTime !== undefined) {
    throw new Error('setSeriesTarget: cannot set both targetReps and targetTime (modes are mutually exclusive)');
  }
  const validation = validateSetConfig(replacement);
  if (!validation.valid) {
    throw new Error(`setSeriesTarget: ${validation.issues.map((i) => i.message).join('; ')}`);
  }
  return {
    ...te,
    sets: te.sets.map((s, i) => (i === index ? replacement : s)),
  };
}

/** Update the rest time of a specific series. Throws on validation failure. */
export function setSeriesRest(te: TemplateExercise, index: number, restSeconds: number): TemplateExercise {
  if (restSeconds < 0) throw new Error('setSeriesRest: restSeconds cannot be negative');
  const cfg = te.sets[index];
  if (!cfg) throw new Error(`setSeriesRest: no series at index ${index}`);
  const merged: SetConfig = { ...cfg, restSeconds };
  return { ...te, sets: te.sets.map((s, i) => (i === index ? merged : s)) };
}

/** Update the target weight of a specific series. Pass undefined to clear weight. */
export function setSeriesWeight(
  te: TemplateExercise,
  index: number,
  targetWeight: number | undefined,
): TemplateExercise {
  if (targetWeight !== undefined && targetWeight < 0) {
    throw new Error('setSeriesWeight: weight cannot be negative');
  }
  const cfg = te.sets[index];
  if (!cfg) throw new Error(`setSeriesWeight: no series at index ${index}`);
  const merged: SetConfig = { ...cfg };
  if (targetWeight !== undefined) {
    (merged as { targetWeight?: number }).targetWeight = targetWeight;
  } else {
    delete (merged as { targetWeight?: number }).targetWeight;
  }
  return { ...te, sets: te.sets.map((s, i) => (i === index ? merged : s)) };
}

/** Copy the configuration of one series to another. */
export function copySeriesTo(te: TemplateExercise, fromIndex: number, toIndex: number): TemplateExercise {
  const source = te.sets[fromIndex];
  if (!source) throw new Error(`copySeriesTo: no series at index ${fromIndex}`);
  if (toIndex < 0 || toIndex >= te.sets.length) {
    throw new Error(`copySeriesTo: toIndex ${toIndex} out of range`);
  }
  return {
    ...te,
    sets: te.sets.map((s, i) => (i === toIndex ? { ...source } : s)),
  };
}

// ─── Bulk helpers ────────────────────────────────────────────────────────────

/**
 * Ensure an array of PerformedSets has at least `minLength` entries by padding
 * with `undefined`. Used by restoreSession to re-align the performed set array
 * with a (possibly expanded) template configuration.
 */
export function ensureMinSeries<T>(
  sets: readonly (T | undefined)[],
  minLength: number,
): readonly (T | undefined)[] {
  if (sets.length >= minLength) return sets;
  const padding = Array.from({ length: minLength - sets.length }) as (T | undefined)[];
  return [...sets, ...padding];
}

/**
 * Return the total number of sets for an exercise (length of the sets array).
 */
export function getSeriesCount(te: TemplateExercise): number {
  return te.sets.length;
}

/**
 * Return true if all sets in the exercise have the same rest time.
 */
export function isUniformRest(te: TemplateExercise): boolean {
  if (te.sets.length <= 1) return true;
  const first = te.sets[0]!.restSeconds;
  return te.sets.every((s) => s.restSeconds === first);
}

/**
 * Return true if all sets in the exercise have the same target reps (or all time-based).
 */
export function isUniformReps(te: TemplateExercise): boolean {
  if (te.sets.length <= 1) return true;
  const firstReps = te.sets[0]!.targetReps;
  return te.sets.every((s) => s.targetReps === firstReps);
}
