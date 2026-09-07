import type { ExerciseResult, PerformedSet, Session } from '../../../src/domain/types';
import {
  calculateExerciseVolume,
  calculateSessionVolume,
  calculateSetVolume,
  isVolumeCalculable,
  roundToTwoDecimals,
} from '../../../src/domain/volume';

/**
 * Casos de referencia: docs/qa/01-test-cases.md
 * - TC-V01: volumen de serie (8 reps × 60 kg = 480)
 * - TC-V02: volumen por sesión/ejercicio (suma agrupada)
 * - TC-V03: series no calculables (sin peso o por tiempo) se excluyen y se marcan
 * - Casos límite: performedReps 0 (fallada), decimales (12,5 kg), redondeos
 */

function aSet(partial: Partial<PerformedSet> & { performedReps: number }): PerformedSet {
  return { completed: true, ...partial };
}

function aResult(exerciseId: string, order: number, sets: PerformedSet[]): ExerciseResult {
  return { exerciseId, order, setConfigs: [{ restSeconds: 90 }], sets };
}

function aSession(results: ExerciseResult[]): Session {
  return {
    id: 'session-1',
    templateId: 'template-1',
    templateName: 'Empuje',
    startedAt: 1_000_000,
    results,
  };
}

describe('calculateSetVolume', () => {
  it('TC-V01: 8 reps × 60 kg = 480', () => {
    expect(calculateSetVolume(aSet({ performedReps: 8, weight: 60 }))).toBe(480);
  });

  it('admite decimales: 12,5 kg × 4 reps = 50', () => {
    expect(calculateSetVolume(aSet({ performedReps: 4, weight: 12.5 }))).toBe(50);
  });

  it('redondea flotantes a 2 decimales: 0,1 kg × 3 reps = 0,3', () => {
    expect(calculateSetVolume(aSet({ performedReps: 3, weight: 0.1 }))).toBe(0.3);
  });

  it('serie sin peso → no calculable (null)', () => {
    expect(calculateSetVolume(aSet({ performedReps: 8 }))).toBeNull();
  });

  it('TC-V03 / TC-T03: serie por tiempo → no calculable aunque registre peso', () => {
    expect(calculateSetVolume(aSet({ performedReps: 0, weight: 20, duration: 60 }))).toBeNull();
  });

  it('serie fallada con peso y 0 reps → calculable, suma 0 (no inventa valor)', () => {
    expect(calculateSetVolume(aSet({ performedReps: 0, weight: 60, completed: false }))).toBe(0);
  });
});

describe('isVolumeCalculable', () => {
  it('calculable = con peso y sin duración', () => {
    expect(isVolumeCalculable(aSet({ performedReps: 8, weight: 60 }))).toBe(true);
    expect(isVolumeCalculable(aSet({ performedReps: 8 }))).toBe(false);
    expect(isVolumeCalculable(aSet({ performedReps: 0, duration: 30 }))).toBe(false);
    expect(isVolumeCalculable(aSet({ performedReps: 0, weight: 10, duration: 30 }))).toBe(false);
  });
});

describe('calculateExerciseVolume', () => {
  it('TC-V02: suma solo las series calculables y las cuenta por ejercicio', () => {
    const result = aResult('ex-press-banca', 0, [
      aSet({ performedReps: 8, weight: 60 }), // 480
      aSet({ performedReps: 10, weight: 60 }), // 600
      aSet({ performedReps: 0 }), // sin peso → no calculable
      aSet({ performedReps: 0, duration: 45 }), // por tiempo → no calculable
    ]);

    const summary = calculateExerciseVolume(result);

    expect(summary.total).toBe(1080);
    expect(summary.calculableSets).toBe(2);
    expect(summary.nonCalculableSets).toBe(2);
    expect(summary.isFullyCalculable).toBe(false);
  });

  it('todas las series calculables → isFullyCalculable true', () => {
    const summary = calculateExerciseVolume(
      aResult('ex-1', 0, [aSet({ performedReps: 5, weight: 80 }), aSet({ performedReps: 5, weight: 80 })]),
    );
    expect(summary.total).toBe(800);
    expect(summary.isFullyCalculable).toBe(true);
    expect(summary.nonCalculableSets).toBe(0);
  });

  it('ejercicio sin series registradas → total 0, vacío pero calculable', () => {
    const summary = calculateExerciseVolume(aResult('ex-1', 0, []));
    expect(summary.total).toBe(0);
    expect(summary.calculableSets).toBe(0);
    expect(summary.nonCalculableSets).toBe(0);
    expect(summary.isFullyCalculable).toBe(true);
  });

  it('ejercicio solo por tiempo → total 0 y marcado no calculable', () => {
    const summary = calculateExerciseVolume(aResult('ex-plancha', 0, [aSet({ performedReps: 0, duration: 60 })]));
    expect(summary.total).toBe(0);
    expect(summary.calculableSets).toBe(0);
    expect(summary.nonCalculableSets).toBe(1);
    expect(summary.isFullyCalculable).toBe(false);
  });

  it('no muta el ExerciseResult de entrada', () => {
    const result = aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 60 })]);
    calculateExerciseVolume(result);
    expect(result.sets).toHaveLength(1);
  });
});

describe('calculateSessionVolume', () => {
  it('TC-V02: agrupa por ejercicio en orden y totaliza la sesión', () => {
    const session = aSession([
      aResult('ex-press-banca', 0, [aSet({ performedReps: 8, weight: 60 })]), // 480
      aResult('ex-remo', 1, [aSet({ performedReps: 10, weight: 40 }), aSet({ performedReps: 8, weight: 40 })]), // 720
    ]);

    const sessionVolume = calculateSessionVolume(session);

    expect(sessionVolume.total).toBe(1200);
    expect(sessionVolume.hasNonCalculableSets).toBe(false);
    expect(sessionVolume.byExercise).toHaveLength(2);
    expect(sessionVolume.byExercise[0]).toMatchObject({ exerciseId: 'ex-press-banca', summary: { total: 480 } });
    expect(sessionVolume.byExercise[1]).toMatchObject({ exerciseId: 'ex-remo', summary: { total: 720 } });
  });

  it('sesión mixta (reps con peso + tiempo sin peso): el total excluye las no calculables y las marca', () => {
    const session = aSession([
      aResult('ex-press-banca', 0, [aSet({ performedReps: 8, weight: 60 })]), // 480
      aResult('ex-plancha', 1, [aSet({ performedReps: 0, duration: 60 })]), // no calculable
      aResult('ex-curl', 2, [aSet({ performedReps: 10 })]), // sin peso → no calculable
    ]);

    const sessionVolume = calculateSessionVolume(session);

    expect(sessionVolume.total).toBe(480);
    expect(sessionVolume.hasNonCalculableSets).toBe(true);
    expect(sessionVolume.byExercise[1]?.summary.nonCalculableSets).toBe(1);
    expect(sessionVolume.byExercise[2]?.summary.nonCalculableSets).toBe(1);
  });

  it('sesión sin resultados → total 0 y lista vacía', () => {
    const sessionVolume = calculateSessionVolume(aSession([]));
    expect(sessionVolume.total).toBe(0);
    expect(sessionVolume.byExercise).toHaveLength(0);
    expect(sessionVolume.hasNonCalculableSets).toBe(false);
  });

  it('no muta la sesión de entrada', () => {
    const session = aSession([aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 60 })])]);
    calculateSessionVolume(session);
    expect(session.results[0]?.sets).toHaveLength(1);
    expect(session.results[0]?.sets[0]?.performedReps).toBe(8);
  });
});

describe('roundToTwoDecimals', () => {
  it('redondea a 2 decimales sin errores de coma flotante', () => {
    expect(roundToTwoDecimals(0.1 + 0.2)).toBe(0.3);
    expect(roundToTwoDecimals(480)).toBe(480);
    expect(roundToTwoDecimals(87.499999)).toBe(87.5);
    expect(roundToTwoDecimals(12.345)).toBe(12.35); // redondeo estándar (half-up)
  });
});
