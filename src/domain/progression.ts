// ─── Exercise progression ─────────────────────────────────────────────────────
// TC-V04: registros ordenados por fecha ascendente; solo datos comparables
// (series con peso registrado, no por tiempo). Sin datos → estado vacío
// accionable (entries: []), no se inventa valor.

import type { ExerciseResult, ExerciseProgression, ProgressionEntry, Session } from './types';
import { isVolumeCalculable, roundToTwoDecimals } from './volume';

export function getProgressionByExercise(
  exerciseId: string,
  sessions: readonly Session[],
): ExerciseProgression {
  // Sort by date ascending; defensive copy prevents mutating caller input.
  const entries: ProgressionEntry[] = sessions
    .slice()
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((session) => buildEntry(exerciseId, session))
    .filter((entry): entry is ProgressionEntry => entry !== null);

  return { exerciseId, entries };
}

function buildEntry(exerciseId: string, session: Session): ProgressionEntry | null {
  const matchingResults: ExerciseResult[] = session.results.filter((r) => r.exerciseId === exerciseId);
  if (matchingResults.length === 0) return null;

  let totalVolume = 0;
  let setCount = 0;
  let hasAnyCalculable = false;

  for (const result of matchingResults) {
    for (const set of result.sets) {
      if (isVolumeCalculable(set) && set.weight !== undefined) {
        totalVolume = roundToTwoDecimals(totalVolume + set.weight * set.performedReps);
        setCount++;
        hasAnyCalculable = true;
      }
    }
  }

  if (!hasAnyCalculable) return null;

  return {
    sessionId: session.id,
    date: session.startedAt,
    totalVolume,
    setCount,
  };
}
