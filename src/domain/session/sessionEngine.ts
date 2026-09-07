// ─── Session engine ───────────────────────────────────────────────────────────
// ADR-005/ADR-007: pure state machine. Every transition takes an explicit `now`
// timestamp; the clock never comes from `Date.now()` directly. The rest timer
// is derived from timestamps, so backgrounding the app does not drift the clock.
//
// All transitions are pure: they return a new immutable Session; the input is
// never mutated. Functions that should not be possible (negative reps, etc.)
// throw synchronously so the UI can present the error.
//
// Per-series config (this module): each ExerciseResult carries a `setConfigs`
// array (one SetConfig per planned series). PerformedSet entries are aligned
// positionally with their planned set: result.sets[i] corresponds to the
// configuration result.setConfigs[i]. Series are mutable from the UI:
// addSeries, removeSeries, updateSetConfig. After adding/removing the engine
// re-aligns PerformedSet entries preserving completed sets.

import { newId } from '../ids';
import { validatePerformedSet } from '../validation';
import { validateSetConfig } from '../validation';
import type { SessionSnapshot } from '../snapshot';
import type {
  ExerciseResult,
  PerformedSet,
  Session,
  WorkoutTemplate,
  SetConfig,
  TemplateExercise,
} from '../types';
import {
  addSeries as addSeriesToTemplate,
  removeSeriesAt as removeSeriesAtFromTemplate,
  setSeriesTarget as setSeriesTargetToTemplate,
  setSeriesRest as setSeriesRestToTemplate,
  setSeriesWeight as setSeriesWeightToTemplate,
  ensureMinSeries,
} from '../templateSeries';

// ─── Create ───────────────────────────────────────────────────────────────────

export interface CreateSessionInput {
  readonly template: WorkoutTemplate | null;
  readonly now: number;
}

/**
 * Create a new session, snapshotting the template at `now`.
 * The session starts with no completed sets, no rest, no pause.
 */
export function createSession({ template, now }: CreateSessionInput): Session {
  if (now < 0) throw new Error('createSession: now must be a non-negative timestamp');
  const results: ExerciseResult[] =
    template === null
      ? []
      : template.exercises.map((te) => {
          const performedSets: PerformedSet[] = te.sets.map((cfg) =>
            buildPendingPerformedSet(cfg),
          );
          return {
            exerciseId: te.exerciseId,
            order: te.order,
            setConfigs: te.sets.map(cloneSetConfig),
            sets: performedSets,
          };
        });

  return {
    id: newId(),
    startedAt: now,
    ...(template !== null ? { templateId: template.id, templateName: template.name } : {}),
    results,
    restState: null,
  };
}

// ─── Per-set config snapshot ──────────────────────────────────────────────────

/**
 * Return the SetConfig snapshot for a given exercise / series index, or
 * undefined if the index is out of range.
 */
export function getSetConfigForIndex(
  result: ExerciseResult,
  setIndex: number,
): SetConfig | undefined {
  return result.setConfigs[setIndex];
}

/**
 * Return the rest seconds for a given exercise / series index.
 */
export function getRestSecondsForIndex(
  result: ExerciseResult,
  setIndex: number,
): number {
  return result.setConfigs[setIndex]?.restSeconds ?? 0;
}

// ─── Complete / fail a set ───────────────────────────────────────────────────

export interface CompleteSetInput {
  readonly exerciseIndex: number;
  readonly setIndex?: number;
  readonly now: number;
  readonly performedReps: number;
  readonly weight?: number;
  readonly duration?: number;
}

/**
 * Add a performed set to the given exercise. Validates input — throws on invalid.
 *
 * Behaviour:
 * - If `setIndex` is provided, the set is written into that slot of the
 *   performed array (replacing any previous value for that series).
 * - If not provided, the engine finds the first pending series.
 * - For rep-based sets, performedReps must be a non-negative integer; weight
 *   is optional and defaults to the configured target.
 * - For time-based sets, duration must be positive and performedReps is 0.
 */
export function completeSet(session: Session, input: CompleteSetInput): Session {
  const result = accessResult(session, input.exerciseIndex);
  if (input.now < session.startedAt) {
    throw new Error('completeSet: now cannot be earlier than session.startedAt');
  }

  const setIndex = resolveSetIndex(result, input.setIndex);
  const setConfig = requireSetConfigForIndex(result, setIndex);
  const isTimeBased = setConfig.targetTime !== undefined;

  // Pre-validate based on mode
  if (isTimeBased) {
    if (input.duration === undefined || input.duration <= 0) {
      throw new Error('completeSet: time-based set requires a positive duration');
    }
  } else {
    if (!Number.isInteger(input.performedReps) || input.performedReps < 0) {
      throw new Error('completeSet: performedReps must be a non-negative integer');
    }
    if (input.duration !== undefined) {
      throw new Error('completeSet: rep-based set must not have a duration');
    }
  }

  // targetReps is guaranteed present for rep-based exercises (SetConfig validation)
  const set: PerformedSet = isTimeBased
    ? {
        performedReps: 0,
        duration: input.duration!,
        completed: true,
      }
    : {
        targetReps: setConfig.targetReps as number,
        performedReps: input.performedReps,
        completed: true,
        // El peso confirmado por el usuario gana; si no hay, usa el objetivo
        ...(setConfig.targetWeight !== undefined ? { weight: setConfig.targetWeight } : {}),
        ...(input.weight !== undefined ? { weight: input.weight } : {}),
      };

  // Run the full validation (rejects > 500 kg, etc.)
  const validation = validatePerformedSet(set);
  if (!validation.valid) {
    throw new Error(`completeSet: ${validation.issues.map((i) => i.message).join('; ')}`);
  }

  return replaceResult(session, input.exerciseIndex, {
    ...result,
    sets: writePerformedSetAt(result.sets, setIndex, set),
  });
}

/**
 * Register a failed set (performedReps=0, completed=false).
 * Used when the user hits "No completé esta serie".
 */
export function markFailedSet(
  session: Session,
  input: Omit<CompleteSetInput, 'duration' | 'performedReps'>,
): Session {
  const result = accessResult(session, input.exerciseIndex);
  if (input.now < session.startedAt) {
    throw new Error('markFailedSet: now cannot be earlier than session.startedAt');
  }
  const setIndex = resolveSetIndex(result, input.setIndex);
  const setConfig = requireSetConfigForIndex(result, setIndex);
  if (setConfig.targetTime !== undefined) {
    throw new Error('markFailedSet: time-based exercises use completeSet with duration');
  }
  const set: PerformedSet = {
    targetReps: setConfig.targetReps as number,
    performedReps: 0,
    completed: false,
    failed: true,
    ...(setConfig.targetWeight !== undefined ? { weight: setConfig.targetWeight } : {}),
    ...(input.weight !== undefined ? { weight: input.weight } : {}),
  };
  return replaceResult(session, input.exerciseIndex, {
    ...result,
    sets: writePerformedSetAt(result.sets, setIndex, set),
  });
}

// ─── Edit a performed set in-place (without changing its position) ────────────

export interface EditPerformedSetInput {
  readonly exerciseIndex: number;
  readonly setIndex: number;
  readonly now: number;
  readonly performedReps?: number;
  readonly weight?: number;
  readonly duration?: number;
  readonly markCompleted?: boolean;
}

/**
 * Update one performed set slot without changing its slot index. Used by the
 * session UI to edit reps/weight/duration after a set was created (e.g. the
 * user changes their mind about the weight before marking it done).
 *
 * Throws if the slot does not exist. If `markCompleted` is false, the set is
 * kept pending; if true, the set is marked as completed.
 */
export function editPerformedSet(
  session: Session,
  input: EditPerformedSetInput,
): Session {
  const result = accessResult(session, input.exerciseIndex);
  if (input.now < session.startedAt) {
    throw new Error('editPerformedSet: now cannot be earlier than session.startedAt');
  }
  if (input.setIndex < 0 || input.setIndex >= result.sets.length) {
    throw new Error(`editPerformedSet: setIndex ${input.setIndex} out of range`);
  }
  const previous = result.sets[input.setIndex];
  if (!previous) {
    throw new Error(`editPerformedSet: missing set at index ${input.setIndex}`);
  }
  const setConfig = requireSetConfigForIndex(result, input.setIndex);
  const isTimeBased = setConfig.targetTime !== undefined;

  const next: PerformedSet = (() => {
    if (isTimeBased) {
      const duration = input.duration !== undefined ? input.duration : previous.duration;
      if (duration === undefined || duration <= 0) {
        throw new Error('editPerformedSet: time-based set requires a positive duration');
      }
      return {
        performedReps: 0,
        duration,
        completed: input.markCompleted ?? previous.completed,
      };
    }
    const performedReps =
      input.performedReps !== undefined ? input.performedReps : previous.performedReps;
    if (!Number.isInteger(performedReps) || performedReps < 0) {
      throw new Error('editPerformedSet: performedReps must be a non-negative integer');
    }
    const weight = input.weight !== undefined ? input.weight : previous.weight;
    return {
      targetReps: setConfig.targetReps as number,
      performedReps,
      completed: input.markCompleted ?? previous.completed,
      ...(weight !== undefined ? { weight } : {}),
    };
  })();

  const validation = validatePerformedSet(next);
  if (!validation.valid) {
    throw new Error(`editPerformedSet: ${validation.issues.map((i) => i.message).join('; ')}`);
  }

  return replaceResult(session, input.exerciseIndex, {
    ...result,
    sets: writePerformedSetAt(result.sets, input.setIndex, next),
  });
}

// ─── Add / remove series at runtime ───────────────────────────────────────────

/**
 * Add a new (pending) series to the given exercise. The new series inherits
 * the configuration of the most recent series (or default if empty).
 */
export function addSeries(session: Session, exerciseIndex: number, now: number): Session {
  if (now < session.startedAt) {
    throw new Error('addSeries: now cannot be earlier than session.startedAt');
  }
  const result = accessResult(session, exerciseIndex);
  const newTemplate: TemplateExercise = {
    exerciseId: result.exerciseId,
    order: result.order,
    sets: result.setConfigs,
  };
  const updatedTemplate = addSeriesToTemplate(newTemplate);
  const newSet = buildPendingPerformedSet(updatedTemplate.sets[updatedTemplate.sets.length - 1]!);
  return replaceResult(session, exerciseIndex, {
    ...result,
    setConfigs: updatedTemplate.sets,
    sets: [...result.sets, newSet],
  });
}

/**
 * Remove a series from the given exercise. If the series was completed, the
 * removal is rejected. The exercise must keep at least 1 series.
 */
export function removeSeries(
  session: Session,
  exerciseIndex: number,
  setIndex: number,
  now: number,
): Session {
  if (now < session.startedAt) {
    throw new Error('removeSeries: now cannot be earlier than session.startedAt');
  }
  const result = accessResult(session, exerciseIndex);
  const newTemplate: TemplateExercise = {
    exerciseId: result.exerciseId,
    order: result.order,
    sets: result.setConfigs,
  };
  const updatedTemplate = removeSeriesAtFromTemplate(newTemplate, setIndex);
  if (result.sets[setIndex]?.completed) {
    throw new Error('removeSeries: cannot remove a completed series');
  }
  return replaceResult(session, exerciseIndex, {
    ...result,
    setConfigs: updatedTemplate.sets,
    sets: result.sets.filter((_, i) => i !== setIndex),
  });
}

/**
 * Update the target of one series (target reps, target time, or rest).
 * Throws if the resulting config is invalid (mutual exclusion, ranges).
 */
export interface UpdateSetConfigInput {
  readonly exerciseIndex: number;
  readonly setIndex: number;
  readonly targetReps?: number;
  readonly targetTime?: number;
  readonly targetWeight?: number;
  /** Pass true to remove the target weight from this series. */
  readonly clearTargetWeight?: boolean;
  readonly restSeconds?: number;
}

export function updateSetConfig(
  session: Session,
  input: UpdateSetConfigInput,
): Session {
  const result = accessResult(session, input.exerciseIndex);
  if (!result.setConfigs) {
    throw new Error('updateSetConfig: ExerciseResult has no setConfigs snapshot');
  }
  const current = result.setConfigs[input.setIndex];
  if (!current) {
    throw new Error(`updateSetConfig: missing config at setIndex ${input.setIndex}`);
  }
  // Modo excluyente: reps y tiempo no pueden coexistir en una misma serie.
  if (input.targetReps !== undefined && input.targetTime !== undefined) {
    throw new Error(
      'updateSetConfig: targetReps and targetTime are mutually exclusive',
    );
  }
  // Mutually-exclusive rebuild (not a spread): passing targetTime drops
  // targetReps and vice versa, so switching the series mode is one call.
  const merged: SetConfig = {
    restSeconds: input.restSeconds ?? current.restSeconds,
    ...(input.targetReps !== undefined
      ? { targetReps: input.targetReps }
      : input.targetTime !== undefined
        ? { targetTime: input.targetTime }
        : current.targetReps !== undefined
          ? { targetReps: current.targetReps }
          : { targetTime: current.targetTime as number }),
    ...(input.clearTargetWeight === true
      ? {}
      : input.targetWeight !== undefined
        ? { targetWeight: input.targetWeight }
        : current.targetWeight !== undefined
          ? { targetWeight: current.targetWeight }
          : {}),
  };
  const validation = validateSetConfig(merged);
  if (!validation.valid) {
    throw new Error(
      `updateSetConfig: ${validation.issues.map((i) => i.message).join('; ')}`,
    );
  }
  const newConfigs = result.setConfigs.map((cfg, i) => (i === input.setIndex ? merged : cfg));
  // Re-sync the pending PerformedSet placeholders with the new config so the
  // performed-array stays aligned (targetReps/weight/duration previews).
  const newSets = result.sets.map((set, i) => {
    if (i !== input.setIndex || set.completed || set.failed) return set;
    return buildPendingPerformedSet(newConfigs[i]!);
  });
  return replaceResult(session, input.exerciseIndex, {
    ...result,
    setConfigs: newConfigs,
    sets: newSets,
  });
}

// ─── Rest state ──────────────────────────────────────────────────────────────

export interface StartRestInput {
  readonly exerciseIndex: number;
  readonly setIndex?: number;
  readonly now: number;
  readonly restSeconds: number;
}

/**
 * Transition to REST state. The rest timer derives from `now + restSeconds*1000`.
 * If `restSeconds <= 0` the session stays in WORK state (no rest).
 * If `setIndex` is provided and a per-set config exists, the per-set rest is
 * used (overriding `restSeconds`).
 */
export function startRest(session: Session, input: StartRestInput): Session {
  if (input.now < session.startedAt) {
    throw new Error('startRest: now cannot be earlier than session.startedAt');
  }
  const result = accessResult(session, input.exerciseIndex);
  let restSeconds = input.restSeconds;
  if (input.setIndex !== undefined) {
    const cfg = result.setConfigs[input.setIndex];
    if (cfg) restSeconds = cfg.restSeconds;
  }
  if (restSeconds < 0) {
    throw new Error('startRest: restSeconds cannot be negative');
  }
  if (restSeconds === 0) {
    return { ...session, restState: null };
  }
  return {
    ...session,
    restState: {
      startedAt: input.now,
      endsAt: input.now + restSeconds * 1000,
      durationSeconds: restSeconds,
    },
  };
}

/**
 * Return the remaining rest time in **seconds** at `now`.
 * - 0 if the session is not currently resting
 * - 0 if the timer has already passed (clamped, never negative)
 * - Frozen value while the session is paused (uses `pausedRemainingSeconds`)
 */
export function computeRestRemaining(session: Session, now: number): number {
  const rest = session.restState;
  if (!rest) return 0;

  // Paused: report the frozen remaining seconds
  if (session.pausedAt !== undefined && session.pausedAt !== null) {
    return rest.pausedRemainingSeconds ?? rest.durationSeconds;
  }

  const remainingMs = rest.endsAt - now;
  if (remainingMs <= 0) return 0;
  return remainingMs / 1000;
}

/** Cancel the current rest period and return to WORK state. */
export function skipRest(session: Session, _now: number): Session {
  return { ...session, restState: null };
}

// ─── Pause / resume ──────────────────────────────────────────────────────────

export interface PauseInput {
  readonly now: number;
}

/**
 * Pause the session. While paused:
 * - the rest timer is frozen (computeRestRemaining uses pausedRemainingSeconds)
 * - subsequent transitions should not advance time
 */
export function pauseSession(session: Session, input: PauseInput): Session {
  if (input.now < session.startedAt) {
    throw new Error('pauseSession: now cannot be earlier than session.startedAt');
  }
  if (session.endedAt !== undefined) {
    throw new Error('pauseSession: cannot pause a finished session');
  }

  let pausedRemainingSeconds: number | undefined;
  if (session.restState) {
    const remainingMs = session.restState.endsAt - input.now;
    pausedRemainingSeconds = remainingMs > 0 ? remainingMs / 1000 : 0;
  }

  return {
    ...session,
    pausedAt: input.now,
    restState: session.restState
      ? {
          ...session.restState,
          ...(pausedRemainingSeconds !== undefined && { pausedRemainingSeconds }),
        }
      : null,
  };
}

export interface ResumeInput {
  readonly now: number;
}

/**
 * Reanudar una sesión pausada o interrumpida.
 *
 * Dos caminos:
 * 1. Sesión pausada (`pausedAt` presente): re-ancla el cronómetro de descanso,
 *    desplazando `endsAt` por la duración de la pausa. El tiempo pausado no
 *    consume descanso.
 * 2. Reanudación en frío (flujo de recovery, sesión no pausada): exige al menos
 *    una serie completada; reanudar una sesión vacía no tiene sentido y se
 *    rechaza para forzar una decisión explícita (reanudar o descartar).
 *
 * Rechaza sesiones ya finalizadas.
 */
export function resumeSession(session: Session, input: ResumeInput): Session {
  if (input.now < session.startedAt) {
    throw new Error('resumeSession: now cannot be earlier than session.startedAt');
  }
  if (session.endedAt !== undefined) {
    throw new Error('resumeSession: cannot resume a finished session');
  }

  const isPaused = session.pausedAt !== undefined && session.pausedAt !== null;
  if (isPaused) {
    const pausedDurationMs = input.now - session.pausedAt;
    const rest = session.restState;
    return {
      ...session,
      pausedAt: null,
      restState: rest
        ? {
            ...rest,
            endsAt: rest.endsAt + pausedDurationMs,
            startedAt: rest.startedAt + pausedDurationMs,
          }
        : null,
    };
  }

  // Reanudación en frío (recovery): sin datos que conservar no hay nada que reanudar
  if (!hasAnyCompletedSet(session)) {
    throw new Error('resumeSession: session has no completed sets to resume');
  }
  return session;
}

// ─── Finish ───────────────────────────────────────────────────────────────────

export interface FinishSessionInput {
  readonly now: number;
}

/**
 * Finish the session. Throws if there are no completed sets (TC-F02).
 * Clears any active rest/pause state for consistent persistence.
 */
export function finishSession(session: Session, input: FinishSessionInput): Session {
  if (input.now < session.startedAt) {
    throw new Error('finishSession: now cannot be earlier than session.startedAt');
  }
  if (session.endedAt !== undefined) {
    throw new Error('finishSession: session already finished');
  }
  if (!hasAnyCompletedSet(session)) {
    throw new Error('finishSession: at least one completed set is required');
  }
  return {
    ...session,
    endedAt: input.now,
    restState: null,
  };
}

// ─── Restore (used after recovery) ───────────────────────────────────────────

/**
 * Re-load a session that was persisted (e.g. after a recovery flow), using a
 * snapshot of the template so future template edits don't affect the session.
 * Returns a new session with cleaned runtime state.
 */
export function restoreSession(persisted: Session, snapshot: SessionSnapshot | null): Session {
  const configByOrder = new Map<number, readonly SetConfig[]>();
  if (snapshot) {
    for (const te of snapshot.exercises) {
      configByOrder.set(te.order, te.sets);
    }
  }
  const results: ExerciseResult[] = persisted.results.map((r) => {
    const cfg = configByOrder.get(r.order);
    if (!cfg) return { ...r };
    // Ensure the result has setConfigs and at least one set slot per config.
    const setConfigs = cfg.map(cloneSetConfig);
    const next: ExerciseResult = {
      ...r,
      setConfigs,
      // Re-create pending slots for any series not yet performed.
      sets: ensureMinSeries(r.sets, setConfigs.length).map(
        (s, i) => s ?? buildPendingPerformedSet(setConfigs[i]!),
      ),
    };
    return next;
  });

  return {
    ...persisted,
    results,
    restState: persisted.restState ?? null,
    pausedAt: persisted.pausedAt ?? null,
  };
}

// ─── Recovery primitives ─────────────────────────────────────────────────────

/**
 * Sesiones sin finalizar (`endedAt` ausente o null): candidatas a ser
 * reanudadas o descartadas tras un cierre inesperado de la app (TC-S01).
 * Vive aquí (y recovery.ts la re-exporta) para evitar dependencias circulares.
 */
export function findInterruptedSessions(sessions: readonly Session[]): readonly Session[] {
  return sessions.filter((s) => s.endedAt == null);
}

// ─── Façade ──────────────────────────────────────────────────────────────────

/**
 * Façade object: re-exports every public function as `SessionEngine.xxx` for
 * callers that prefer namespaced imports.
 */
export const SessionEngine = {
  createSession,
  completeSet,
  markFailedSet,
  editPerformedSet,
  addSeries,
  removeSeries,
  updateSetConfig,
  getSetConfigForIndex,
  getRestSecondsForIndex,
  startRest,
  skipRest,
  computeRestRemaining,
  pauseSession,
  resumeSession,
  finishSession,
  restoreSession,
  findInterruptedSessions,
} as const;

// ─── Internal helpers ────────────────────────────────────────────────────────

function accessResult(session: Session, index: number): ExerciseResult {
  const result = session.results[index];
  if (!result) throw new Error(`accessResult: no exercise at index ${index}`);
  return result;
}

function requireSetConfigForIndex(
  result: ExerciseResult,
  setIndex: number,
): SetConfig {
  const cfg = result.setConfigs[setIndex];
  if (!cfg) {
    throw new Error(
      `requireSetConfigForIndex: no config for setIndex ${setIndex}`,
    );
  }
  return cfg;
}

function resolveSetIndex(result: ExerciseResult, setIndex?: number): number {
  if (setIndex !== undefined) {
    if (setIndex < 0 || setIndex >= result.sets.length) {
      throw new Error(`setIndex ${setIndex} out of range (0..${result.sets.length - 1})`);
    }
    return setIndex;
  }
  // Default: first non-completed slot
  for (let i = 0; i < result.sets.length; i++) {
    if (!result.sets[i]?.completed) return i;
  }
  // All completed: append
  return result.sets.length;
}

function writePerformedSetAt(
  sets: readonly PerformedSet[],
  index: number,
  next: PerformedSet,
): PerformedSet[] {
  const out = sets.slice();
  while (out.length <= index) {
    out.push(buildPendingPerformedSetPlaceholder(next));
  }
  out[index] = next;
  return out;
}

function buildPendingPerformedSetPlaceholder(template: PerformedSet): PerformedSet {
  const pending: PerformedSet = {
    performedReps: 0,
    completed: false,
  };
  if (template.targetReps !== undefined) {
    (pending as { targetReps?: number }).targetReps = template.targetReps;
  }
  return pending;
}

function buildPendingPerformedSet(cfg: SetConfig): PerformedSet {
  const pending: PerformedSet = {
    performedReps: 0,
    completed: false,
  };
  if (cfg.targetReps !== undefined) {
    (pending as { targetReps?: number }).targetReps = cfg.targetReps;
  }
  if (cfg.targetWeight !== undefined) {
    (pending as { weight?: number }).weight = cfg.targetWeight;
  }
  if (cfg.targetTime !== undefined) {
    (pending as { duration?: number }).duration = cfg.targetTime;
  }
  return pending;
}

function replaceResult(
  session: Session,
  index: number,
  newResult: ExerciseResult,
): Session {
  const newResults = session.results.slice();
  newResults[index] = newResult;
  return { ...session, results: newResults };
}

function hasAnyCompletedSet(session: Session): boolean {
  for (const r of session.results) {
    for (const set of r.sets) {
      if (set.completed) return true;
    }
  }
  return false;
}

function cloneSetConfig(config: SetConfig): SetConfig {
  return { ...config };
}

// Re-export validation for advanced callers
export { validateSetConfig };

// Re-export template series helpers for callers that work on the
// TemplateExercise shape rather than ExerciseResult.
export {
  addSeriesToTemplate as addSeriesToTemplateExercise,
  removeSeriesAtFromTemplate as removeSeriesAtFromTemplateExercise,
  setSeriesTargetToTemplate as setSeriesTargetOnTemplateExercise,
  setSeriesRestToTemplate as setSeriesRestOnTemplateExercise,
  setSeriesWeightToTemplate as setSeriesWeightOnTemplateExercise,
  ensureMinSeries,
};
