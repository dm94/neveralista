import {
  newId,
  resetIdGenerator,
  setCustomIdGenerator,
  UUID_V4_REGEX,
} from '../../../src/domain/ids';
import type {
  Exercise,
  ExerciseResult,
  PerformedSet,
  Session,
  SessionVolume,
  SetConfig,
  ValidationIssue,
  ValidationResult,
  VolumeSummary,
  WorkoutTemplate,
} from '../../../src/domain/types';

/**
 * Smoke test del modelo de datos (docs/architecture/00-architecture.md):
 * los tipos existen, aceptan las formas documentadas y el generador de IDs
 * produce UUID v4 (con generador inyectable para tests deterministas).
 */

describe('modelo de datos (smoke de tipos)', () => {
  it('Exercise acepta ejercicio de máquina y ejercicio libre', () => {
    const pressBanca: Exercise = {
      id: newId(),
      name: 'Press de banca',
      machineRef: 'M-12',
      muscleGroups: ['pecho', 'tríceps'],
    };
    const dominadas: Exercise = { id: newId(), name: 'Dominadas', muscleGroups: ['espalda'] };

    expect(pressBanca.machineRef).toBe('M-12');
    expect(dominadas.machineRef).toBeUndefined();
    expect(pressBanca.notes).toBeUndefined();
  });

  it('SetConfig: targetReps y targetTime son excluyentes por forma', () => {
    const porReps: SetConfig = { targetReps: 8, targetWeight: 60, restSeconds: 90 };
    const porTiempo: SetConfig = { targetTime: 60, restSeconds: 45 };

    expect(porReps.targetReps).toBe(8);
    expect(porTiempo.targetTime).toBe(60);
  });

  it('WorkoutTemplate con TemplateExercise ordenados', () => {
    const template: WorkoutTemplate = {
      id: newId(),
      name: 'Empuje',
      createdAt: 1_000,
      updatedAt: 2_000,
      exercises: [{ exerciseId: 'ex-1', order: 0, sets: [{ targetReps: 10, restSeconds: 60 }] }],
    };

    expect(template.exercises[0]?.order).toBe(0);
  });

  it('Session con resultados y snapshot de plantilla', () => {
    const sets: PerformedSet[] = [{ targetReps: 8, performedReps: 8, weight: 60, completed: true }];
    const result: ExerciseResult = { exerciseId: 'ex-1', order: 0, setConfigs: [{ restSeconds: 60 }], sets };
    const session: Session = {
      id: newId(),
      templateId: 'tpl-1',
      templateName: 'Empuje',
      startedAt: 1_000_000,
      results: [result],
    };

    expect(session.endedAt).toBeUndefined();
    expect(session.results[0]?.sets[0]?.performedReps).toBe(8);
  });

  it('tipos de cálculo y validación están exportados y son formas correctas', () => {
    const summary: VolumeSummary = { total: 480, calculableSets: 1, nonCalculableSets: 0, isFullyCalculable: true };
    const sessionVolume: SessionVolume = {
      total: 480,
      hasNonCalculableSets: false,
      byExercise: [{ exerciseId: 'ex-1', order: 0, summary }],
    };
    const issue: ValidationIssue = { code: 'TEMPLATE_NAME_REQUIRED', message: 'El nombre es obligatorio' };
    const result: ValidationResult = { valid: false, issues: [issue] };

    expect(summary.isFullyCalculable).toBe(true);
    expect(sessionVolume.byExercise[0]?.summary.total).toBe(480);
    expect(result.issues[0]?.code).toBe('TEMPLATE_NAME_REQUIRED');
  });
});

describe('ids: UUID v4 sin dependencias externas', () => {
  beforeEach(() => {
    resetIdGenerator();
  });

  it('newId genera UUID v4 válido', () => {
    const id = newId();
    expect(id).toMatch(UUID_V4_REGEX);
  });

  it('genera IDs únicos en secuencia', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()));
    expect(ids.size).toBe(50);
  });

  it('acepta generador inyectable (tests deterministas)', () => {
    let counter = 0;
    setCustomIdGenerator(() => `determinista-${(counter += 1)}`);

    expect(newId()).toBe('determinista-1');
    expect(newId()).toBe('determinista-2');
  });

  it('resetIdGenerator vuelve al generador nativo', () => {
    setCustomIdGenerator(() => 'fake');
    expect(newId()).toBe('fake');
    resetIdGenerator();
    expect(newId()).toMatch(UUID_V4_REGEX);
  });
});
