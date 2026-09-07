// ─── Session view derivation (pure, testable) ────────────────────────────────
// Projects a Session + current timestamp + exercise catalog into the exact
// shape the SessionActiveScreen renders. Pure: no React, no imports from RN.
// Kept in its own .ts module so ts-jest (node env) can import it directly.
//
// Per-series: each DerivedExercise carries one DerivedSet per planned series,
// aligned with the session's per-series configuration (result.setConfigs[i]),
// plus the series' own rest seconds so the rest bottom sheet can use the
// config of the set that was just completed.

import type { Exercise, Session } from '../../domain/types';
import { SessionEngine } from '../../domain/session/sessionEngine';

export interface DerivedSet {
  /** 1-based series number within the exercise. */
  readonly index: number;
  /** 0-based slot index; use it for complete/fail/edit calls. */
  readonly slot: number;
  readonly targetReps: number | null;
  readonly targetTime: number | null;
  readonly targetWeight: number | undefined;
  /** Rest configured for this specific series (falls back to exercise-level). */
  readonly restSeconds: number;
  readonly performedReps: number;
  readonly weight: number | undefined;
  readonly duration: number | undefined;
  readonly performed: 'done' | 'failed' | 'pending';
}

export interface DerivedExercise {
  readonly exerciseId: string;
  readonly order: number;
  readonly name: string;
  readonly sets: readonly DerivedSet[];
  /** True when at least one series in this exercise is time-based. */
  readonly isTimeBased: boolean;
}

export interface DerivedSessionView {
  readonly elapsedMs: number;
  readonly restRemaining: number;
  readonly totalCompleted: number;
  readonly totalRemaining: number;
  readonly totalSets: number;
  readonly exercises: readonly DerivedExercise[];
}

/** Default rest when no per-series config exists (legacy sessions). */
const FALLBACK_REST = 90;

/**
 * Pure projection of a Session + clock + exercise catalog into what the UI
 * shows. The rest remaining and pause state derive from timestamps on each
 * call — never stored.
 */
export function deriveSessionView(
  session: Session | null,
  exercisesById: ReadonlyMap<string, Exercise>,
  now: number,
): DerivedSessionView {
  if (!session) {
    return {
      elapsedMs: 0,
      restRemaining: 0,
      totalCompleted: 0,
      totalRemaining: 0,
      totalSets: 0,
      exercises: [],
    };
  }

  const elapsedMs = Math.max(0, now - session.startedAt);
  const restRemaining = SessionEngine.computeRestRemaining(session, now);

  let totalCompleted = 0;
  let totalRemaining = 0;
  let totalSets = 0;

  const exercises: DerivedExercise[] = session.results.map((r) => {
    const configs = r.setConfigs;
    const planned = Math.max(configs.length, r.sets.length, 1);

    const sets: DerivedSet[] = [];
    for (let i = 0; i < planned; i++) {
      const cfg = configs[i];
      const done = r.sets[i];
      const performed: DerivedSet['performed'] = done
        ? done.completed
          ? 'done'
          : done.failed === true
            ? 'failed'
            : 'pending'
        : 'pending';
      const restSeconds = cfg?.restSeconds ?? FALLBACK_REST;
      if (performed === 'done') totalCompleted += 1;
      else totalRemaining += 1;
      totalSets += 1;
      sets.push({
        index: i + 1,
        slot: i,
        targetReps: cfg?.targetReps ?? null,
        targetTime: cfg?.targetTime ?? null,
        targetWeight: cfg?.targetWeight,
        restSeconds,
        performedReps: done?.performedReps ?? 0,
        weight: done?.weight,
        duration: done?.duration,
        performed,
      });
    }

    return {
      exerciseId: r.exerciseId,
      order: r.order,
      name: exercisesById.get(r.exerciseId)?.name ?? 'Ejercicio',
      sets,
      isTimeBased: sets.some((s) => s.targetTime !== null),
    };
  });

  return {
    elapsedMs,
    restRemaining,
    totalCompleted,
    totalRemaining,
    totalSets,
    exercises,
  };
}
