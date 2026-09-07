/**
 * Tests del barrel público del dominio (src/domain/index.ts).
 * Verifica que la API pública exporta los símbolos esperados.
 */
import * as domain from '../../../src/domain';

describe('domain barrel (API pública)', () => {
  it('exporta las funciones de volumen', () => {
    expect(typeof domain.calculateSetVolume).toBe('function');
    expect(typeof domain.calculateExerciseVolume).toBe('function');
    expect(typeof domain.calculateSessionVolume).toBe('function');
    expect(typeof domain.isVolumeCalculable).toBe('function');
  });

  it('exporta las validaciones', () => {
    expect(typeof domain.validateSetConfig).toBe('function');
    expect(typeof domain.validatePerformedSet).toBe('function');
    expect(typeof domain.validateTemplateName).toBe('function');
    expect(typeof domain.validateExerciseForm).toBe('function');
  });

  it('exporta el motor de sesión y recuperación', () => {
    expect(typeof domain.createSession).toBe('function');
    expect(typeof domain.completeSet).toBe('function');
    expect(typeof domain.markFailedSet).toBe('function');
    expect(typeof domain.startRest).toBe('function');
    expect(typeof domain.skipRest).toBe('function');
    expect(typeof domain.computeRestRemaining).toBe('function');
    expect(typeof domain.pauseSession).toBe('function');
    expect(typeof domain.resumeSession).toBe('function');
    expect(typeof domain.finishSession).toBe('function');
    expect(typeof domain.findInterruptedSessions).toBe('function');
    expect(typeof domain.resumeInterruptedSession).toBe('function');
    expect(typeof domain.discardInterruptedSession).toBe('function');
  });

  it('exporta snapshot, progresión y catálogo', () => {
    expect(typeof domain.buildSessionSnapshot).toBe('function');
    expect(typeof domain.getProgressionByExercise).toBe('function');
    expect(typeof domain.getLocalExerciseCatalog).toBe('function');
    expect(domain.DEFAULT_EXERCISES.length).toBeGreaterThanOrEqual(10);
  });

  it('exporta el generador de IDs y produce UUIDs v4', () => {
    expect(typeof domain.newId).toBe('function');
    expect(domain.UUID_V4_REGEX.test(domain.newId())).toBe(true);
  });
});
