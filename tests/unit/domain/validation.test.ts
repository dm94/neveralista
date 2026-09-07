import type { PerformedSet, SetConfig } from '../../../src/domain/types';
import {
  MAX_WEIGHT_KG,
  validateExerciseForm,
  validatePerformedSet,
  validateSetName,
  validateSetConfig,
  validateTemplateName,
} from '../../../src/domain/validation';

/**
 * Casos de referencia: docs/qa/01-test-cases.md
 * - TC-X01: nombre de plantilla vacío o solo espacios
 * - TC-X02: SetConfig inválida (objetivo 0, descanso negativo, modos excluyentes)
 * - US-07: peso > 500 kg inválido
 * - Validaciones de series registradas (validatePerformedSet)
 */

describe('validateSetConfig', () => {
  it('acepta config de repeticiones válida (con peso y descanso)', () => {
    const config: SetConfig = { targetReps: 8, targetWeight: 60, restSeconds: 90 };
    expect(validateSetConfig(config)).toMatchObject({ valid: true, issues: [] });
  });

  it('acepta config de tiempo válida', () => {
    expect(validateSetConfig({ targetTime: 60, restSeconds: 45 })).toMatchObject({ valid: true, issues: [] });
  });

  it('acepta descanso 0 (sin descanso)', () => {
    expect(validateSetConfig({ targetReps: 10, restSeconds: 0 }).valid).toBe(true);
  });

  it('targetReps y targetTime son excluyentes', () => {
    const result = validateSetConfig({ targetReps: 8, targetTime: 60, restSeconds: 60 });
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe('SET_CONFIG_MODE_EXCLUSIVE');
  });

  it('exige al menos un modo: sin targetReps ni targetTime es inválida', () => {
    const result = validateSetConfig({ restSeconds: 60 });
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe('SET_CONFIG_MODE_MISSING');
  });

  it('TC-X02: objetivo de reps 0 o negativo es inválido', () => {
    expect(validateSetConfig({ targetReps: 0, restSeconds: 60 }).issues[0]?.code).toBe('SET_CONFIG_TARGET_REPS_INVALID');
    expect(validateSetConfig({ targetReps: -3, restSeconds: 60 }).issues[0]?.code).toBe('SET_CONFIG_TARGET_REPS_INVALID');
    expect(validateSetConfig({ targetReps: 7.5, restSeconds: 60 }).issues[0]?.code).toBe('SET_CONFIG_TARGET_REPS_INVALID');
  });

  it('TC-X02: objetivo de tiempo 0 o negativo es inválido', () => {
    expect(validateSetConfig({ targetTime: 0, restSeconds: 60 }).issues[0]?.code).toBe('SET_CONFIG_TARGET_TIME_INVALID');
    expect(validateSetConfig({ targetTime: -30, restSeconds: 60 }).issues[0]?.code).toBe('SET_CONFIG_TARGET_TIME_INVALID');
  });

  it('TC-X02: peso objetivo 0 o negativo es inválido', () => {
    expect(validateSetConfig({ targetReps: 8, targetWeight: 0, restSeconds: 60 }).issues[0]?.code).toBe(
      'SET_CONFIG_TARGET_WEIGHT_INVALID',
    );
    expect(validateSetConfig({ targetReps: 8, targetWeight: -5, restSeconds: 60 }).issues[0]?.code).toBe(
      'SET_CONFIG_TARGET_WEIGHT_INVALID',
    );
  });

  it('US-07: peso objetivo > 500 kg es inválido; 500 es válido', () => {
    expect(validateSetConfig({ targetReps: 8, targetWeight: 500.5, restSeconds: 60 }).valid).toBe(false);
    expect(validateSetConfig({ targetReps: 8, targetWeight: MAX_WEIGHT_KG + 1, restSeconds: 60 }).valid).toBe(false);
    expect(validateSetConfig({ targetReps: 8, targetWeight: MAX_WEIGHT_KG, restSeconds: 60 }).valid).toBe(true);
  });

  it('TC-X02: descanso negativo es inválido', () => {
    expect(validateSetConfig({ targetReps: 8, restSeconds: -1 }).issues[0]?.code).toBe('SET_CONFIG_REST_SECONDS_INVALID');
  });

  it('restSeconds ausente (datos corruptos) es inválido', () => {
    const broken = { targetReps: 8 } as unknown as SetConfig;
    expect(validateSetConfig(broken).valid).toBe(false);
  });
});

describe('validatePerformedSet', () => {
  it('acepta serie completada con reps y peso', () => {
    const series: PerformedSet = { targetReps: 8, performedReps: 8, weight: 60, completed: true };
    expect(validatePerformedSet(series)).toMatchObject({ valid: true, issues: [] });
  });

  it('acepta serie fallada con 0 reps (sin duración)', () => {
    expect(validatePerformedSet({ performedReps: 0, weight: 60, completed: false }).valid).toBe(true);
  });

  it('acepta serie por tiempo completada con duración y reps 0', () => {
    expect(validatePerformedSet({ performedReps: 0, duration: 60, completed: true }).valid).toBe(true);
  });

  it('repeticiones negativas o decimales son inválidas', () => {
    expect(validatePerformedSet({ performedReps: -1, completed: true }).issues[0]?.code).toBe('PERFORMED_REPS_INVALID');
    expect(validatePerformedSet({ performedReps: 2.5, completed: true }).issues[0]?.code).toBe('PERFORMED_REPS_INVALID');
  });

  it('peso 0, negativo o > 500 es inválido', () => {
    expect(validatePerformedSet({ performedReps: 8, weight: 0, completed: true }).issues[0]?.code).toBe(
      'PERFORMED_WEIGHT_INVALID',
    );
    expect(validatePerformedSet({ performedReps: 8, weight: -10, completed: true }).issues[0]?.code).toBe(
      'PERFORMED_WEIGHT_INVALID',
    );
    expect(validatePerformedSet({ performedReps: 8, weight: 501, completed: true }).issues[0]?.code).toBe(
      'PERFORMED_WEIGHT_INVALID',
    );
  });

  it('duración 0 o negativa es inválida', () => {
    expect(validatePerformedSet({ performedReps: 0, duration: 0, completed: true }).issues[0]?.code).toBe(
      'PERFORMED_DURATION_INVALID',
    );
    expect(validatePerformedSet({ performedReps: 0, duration: -5, completed: true }).issues[0]?.code).toBe(
      'PERFORMED_DURATION_INVALID',
    );
  });

  it('serie completada sin reps y sin duración es inválida (no se inventa contenido)', () => {
    expect(validatePerformedSet({ performedReps: 0, completed: true }).issues[0]?.code).toBe('PERFORMED_SET_EMPTY');
  });
});

describe('validateTemplateName', () => {
  it('TC-X01: nombre vacío es inválido', () => {
    expect(validateTemplateName('')).toMatchObject({ valid: false, issues: [{ code: 'TEMPLATE_NAME_REQUIRED' }] });
  });

  it('TC-X01: nombre solo espacios es inválido', () => {
    expect(validateTemplateName('   ').valid).toBe(false);
    expect(validateTemplateName('\t\n').valid).toBe(false);
  });

  it('acepta nombres con contenido (aunque tengan espacios alrededor)', () => {
    expect(validateTemplateName('  Empuje  ')).toMatchObject({ valid: true, issues: [] });
  });
});

describe('validateExerciseForm', () => {
  it('acepta ejercicio con nombre y grupos musculares', () => {
    expect(validateExerciseForm({ name: 'Press de banca', muscleGroups: ['pecho', 'tríceps'] })).toMatchObject({
      valid: true,
      issues: [],
    });
  });

  it('rechaza nombre vacío o solo espacios', () => {
    expect(validateExerciseForm({ name: '', muscleGroups: ['pecho'] }).issues[0]?.code).toBe('EXERCISE_NAME_REQUIRED');
    expect(validateExerciseForm({ name: '  ', muscleGroups: ['pecho'] }).valid).toBe(false);
  });

  it('rechaza ejercicio sin grupos musculares', () => {
    expect(validateExerciseForm({ name: 'Curl', muscleGroups: [] }).issues[0]?.code).toBe('MUSCLE_GROUPS_REQUIRED');
  });

  it('rechaza grupos musculares con entradas vacías', () => {
    expect(validateExerciseForm({ name: 'Curl', muscleGroups: ['bíceps', '   '] }).issues[0]?.code).toBe(
      'MUSCLE_GROUP_INVALID',
    );
  });
});

describe('validateSetName', () => {
  it('rechaza nombre vacío o solo espacios', () => {
    expect(validateSetName('').valid).toBe(false);
    expect(validateSetName('   ').valid).toBe(false);
  });

  it('acepta nombre con contenido', () => {
    expect(validateSetName('Serie A')).toMatchObject({ valid: true, issues: [] });
  });
});
