import type { ExerciseResult, PerformedSet, Session } from '../../../src/domain/types';
import { getProgressionByExercise } from '../../../src/domain/progression';

/**
 * Casos de referencia: docs/qa/01-test-cases.md
 * - TC-V04: progresión de ejercicio: registros ordenados por fecha ascendente;
 *   solo datos comparables; sin datos → estado vacío accionable.
 */

function aSet(performedReps: number, weight?: number, duration?: number): PerformedSet {
  return {
    performedReps,
    completed: performedReps > 0 || duration !== undefined,
    ...(weight !== undefined ? { weight } : {}),
    ...(duration !== undefined ? { duration } : {}),
  };
}

function aResult(exerciseId: string, order: number, sets: PerformedSet[]): ExerciseResult {
  return { exerciseId, order, setConfigs: [{ restSeconds: 90 }], sets };
}

function aSession(id: string, startedAt: number, results: ExerciseResult[]): Session {
  return { id, templateName: 'T', startedAt, results };
}

describe('getProgressionByExercise', () => {
  it('TC-V04: ordena las sesiones por fecha ascendente aunque la entrada venga desordenada', () => {
    const sessions = [
      aSession('s3', 3_000, [aResult('ex-1', 0, [aSet(6, 100)])]), // 600
      aSession('s1', 1_000, [aResult('ex-1', 0, [aSet(8, 60)])]), // 480
      aSession('s2', 2_000, [aResult('ex-1', 0, [aSet(10, 80)])]), // 800
    ];

    const progression = getProgressionByExercise('ex-1', sessions);

    expect(progression.exerciseId).toBe('ex-1');
    expect(progression.entries.map((e) => e.sessionId)).toEqual(['s1', 's2', 's3']);
    expect(progression.entries.map((e) => e.totalVolume)).toEqual([480, 800, 600]);
    expect(progression.entries[0]?.date).toBe(1_000);
  });

  it('cada entrada lleva sessionId, fecha, volumen total y número de series calculables', () => {
    const sessions = [
      aSession('s1', 1_000, [
        aResult('ex-1', 0, [aSet(8, 60), aSet(10, 60), aSet(0)]), // 480 + 600 + no calculable
      ]),
    ];

    const progression = getProgressionByExercise('ex-1', sessions);

    expect(progression.entries).toHaveLength(1);
    expect(progression.entries[0]).toMatchObject({
      sessionId: 's1',
      date: 1_000,
      totalVolume: 1080,
      setCount: 2,
    });
  });

  it('admite decimales: 12,5 kg × 4 reps = 50', () => {
    const sessions = [aSession('s1', 1_000, [aResult('ex-1', 0, [aSet(4, 12.5)])])];
    expect(getProgressionByExercise('ex-1', sessions).entries[0]?.totalVolume).toBe(50);
  });

  it('excluye sesiones donde el ejercicio es solo por tiempo (no comparable)', () => {
    const sessions = [
      aSession('s-tiempo', 1_000, [aResult('ex-1', 0, [aSet(0, undefined, 60)])]),
      aSession('s-reps', 2_000, [aResult('ex-1', 0, [aSet(8, 60)])]),
    ];

    const progression = getProgressionByExercise('ex-1', sessions);

    expect(progression.entries).toHaveLength(1);
    expect(progression.entries[0]?.sessionId).toBe('s-reps');
  });

  it('excluye sesiones donde el ejercicio se hizo sin peso (no comparable)', () => {
    const sessions = [
      aSession('s-sin-peso', 1_000, [aResult('ex-1', 0, [aSet(15)])]),
      aSession('s-con-peso', 2_000, [aResult('ex-1', 0, [aSet(8, 60)])]),
    ];

    expect(getProgressionByExercise('ex-1', sessions).entries.map((e) => e.sessionId)).toEqual(['s-con-peso']);
  });

  it('excluye sesiones que no contienen el ejercicio', () => {
    const sessions = [
      aSession('s-otro', 1_000, [aResult('ex-2', 0, [aSet(8, 60)])]),
      aSession('s-mio', 2_000, [aResult('ex-1', 0, [aSet(8, 60)])]),
    ];

    expect(getProgressionByExercise('ex-1', sessions).entries.map((e) => e.sessionId)).toEqual(['s-mio']);
  });

  it('combina varios ExerciseResult del mismo ejercicio dentro de una misma sesión', () => {
    const sessions = [
      aSession('s1', 1_000, [aResult('ex-1', 0, [aSet(8, 60)]), aResult('ex-1', 5, [aSet(8, 70)])]),
    ];

    const progression = getProgressionByExercise('ex-1', sessions);

    expect(progression.entries).toHaveLength(1);
    expect(progression.entries[0]?.totalVolume).toBe(1040);
    expect(progression.entries[0]?.setCount).toBe(2);
  });

  it('sin datos → estado vacío accionable (entries vacío, sin error)', () => {
    const progression = getProgressionByExercise('ex-desconocido', [
      aSession('s1', 1_000, [aResult('ex-2', 0, [aSet(8, 60)])]),
    ]);

    expect(progression.exerciseId).toBe('ex-desconocido');
    expect(progression.entries).toEqual([]);
  });

  it('sin sesiones → estado vacío accionable', () => {
    expect(getProgressionByExercise('ex-1', []).entries).toEqual([]);
  });

  it('no muta las sesiones de entrada', () => {
    const sessions = [aSession('s1', 1_000, [aResult('ex-1', 0, [aSet(8, 60)])])];
    getProgressionByExercise('ex-1', sessions);
    expect(sessions[0]?.results[0]?.sets).toHaveLength(1);
  });
});
