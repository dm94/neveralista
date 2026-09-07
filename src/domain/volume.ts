import type { ExerciseResult, PerformedSet, Session, SessionVolume, VolumeSummary } from './types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Rounds a number to 2 decimal places using standard half-up rounding.
 * Used to avoid floating-point precision errors (e.g. 0.1 + 0.2 !== 0.3).
 */
export function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

// ─── Volume of a single set ──────────────────────────────────────────────────

/**
 * Returns the volume of a single set, or null when it cannot be calculated.
 * Volume is calculable when the exercise is rep-based (not time-based) AND
 * a weight is recorded.
 *
 * - Series without weight → null
 * - Series by time (duration set) → null  (TC-V03 / TC-T03)
 * - Series with 0 performedReps → 0 (e.g. a failed set, but weight is known)
 */
export function calculateSetVolume(set: PerformedSet): number | null {
  // Time-based exercise: excluded from volume calculation
  if (set.duration !== undefined) return null;
  // No weight recorded: not calculable
  if (set.weight === undefined) return null;
  return roundToTwoDecimals(set.weight * set.performedReps);
}

/**
 * True when the set's volume CAN be calculated:
 * weight is present AND the set is not time-based.
 */
export function isVolumeCalculable(set: PerformedSet): boolean {
  return set.weight !== undefined && set.duration === undefined;
}

// ─── Volume for an exercise ───────────────────────────────────────────────────

/**
 * Aggregates volume for all sets of a single exercise within a session.
 * Calculable and non-calculable sets are reported separately.
 */
export function calculateExerciseVolume(result: ExerciseResult): VolumeSummary {
  let total = 0;
  let calculableSets = 0;
  let nonCalculableSets = 0;

  for (const set of result.sets) {
    if (isVolumeCalculable(set)) {
      const vol = calculateSetVolume(set);
      if (vol !== null) {
        total = roundToTwoDecimals(total + vol);
        calculableSets++;
      }
    } else {
      nonCalculableSets++;
    }
  }

  return {
    total,
    calculableSets,
    nonCalculableSets,
    isFullyCalculable: nonCalculableSets === 0,
  };
}

// ─── Volume for an entire session ────────────────────────────────────────────

/**
 * Returns volume breakdown per exercise plus session total.
 * Non-calculable sets (time-based or missing weight) are excluded from the total
 * but reported in each exercise's summary.
 */
export function calculateSessionVolume(session: Session): SessionVolume {
  let total = 0;
  let hasNonCalculableSets = false;

  const byExercise: SessionVolume['byExercise'] = session.results.map((result) => {
    const summary = calculateExerciseVolume(result);
    total = roundToTwoDecimals(total + summary.total);
    if (!summary.isFullyCalculable) hasNonCalculableSets = true;
    return {
      exerciseId: result.exerciseId,
      order: result.order,
      summary,
    };
  });

  return { total, hasNonCalculableSets, byExercise };
}
