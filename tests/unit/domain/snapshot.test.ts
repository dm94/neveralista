import type { WorkoutTemplate } from '../../../src/domain/types';
import { buildSessionSnapshot } from '../../../src/domain/snapshot';

/**
 * Casos de referencia: docs/qa/01-test-cases.md
 * - TC-P01: snapshot al iniciar sesión copia nombre, orden y SetConfig
 * - TC-P02: editar la plantilla después no muta el snapshot
 * - TC-P03: borrar la plantilla no afecta al historial (snapshot autónomo)
 * - TC-P04: la edición solo afecta a sesiones futuras
 */

function aTemplate(): WorkoutTemplate {
  return {
    id: 'tpl-1',
    name: 'Empuje',
    createdAt: 1_000,
    updatedAt: 2_000,
    exercises: [
      { exerciseId: 'ex-press-banca', order: 0, sets: [{ targetReps: 8, targetWeight: 60, restSeconds: 90 }] },
      { exerciseId: 'ex-plancha', order: 1, sets: [{ targetTime: 60, restSeconds: 30 }] },
    ],
  };
}

describe('buildSessionSnapshot', () => {
  it('TC-P01: copia nombre, id de plantilla y ejercicios con su SetConfig', () => {
    const template = aTemplate();
    const snapshot = buildSessionSnapshot(template);

    expect(snapshot.templateId).toBe('tpl-1');
    expect(snapshot.templateName).toBe('Empuje');
    expect(snapshot.exercises).toHaveLength(2);
    expect(snapshot.exercises[0]).toMatchObject({
      exerciseId: 'ex-press-banca',
      order: 0,
      sets: [{ targetReps: 8, targetWeight: 60, restSeconds: 90 }],
    });
    expect(snapshot.exercises[1]).toMatchObject({
      exerciseId: 'ex-plancha',
      order: 1,
      sets: [{ targetTime: 60, restSeconds: 30 }],
    });
  });

  it('TC-P02: editar la plantilla tras el snapshot no altera la sesión', () => {
    const template = aTemplate();
    const snapshot = buildSessionSnapshot(template);

    // Simula edición posterior de la plantilla (mismos objetos, mutados in place)
    const editable = template as unknown as { name: string; exercises: Array<{ sets: { targetReps?: number }[] }> };
    editable.name = 'Empuje EDITADA';
    editable.exercises[0]!.sets[0]!.targetReps = 12;
    (template.exercises as unknown as unknown[]).pop();

    expect(snapshot.templateName).toBe('Empuje');
    expect(snapshot.exercises[0]?.sets[0]?.targetReps).toBe(8);
    expect(snapshot.exercises).toHaveLength(2);
  });

  it('TC-P03: el snapshot es autónomo: sobrevive a mutaciones del array de ejercicios', () => {
    const template = aTemplate();
    const snapshot = buildSessionSnapshot(template);

    (template.exercises as unknown as unknown[]).pop();

    expect(snapshot.exercises).toHaveLength(2);
    expect(snapshot.exercises[1]?.exerciseId).toBe('ex-plancha');
  });

  it('TC-P04: un snapshot nuevo tras editar la plantilla refleja la config actualizada', () => {
    const template = aTemplate();
    const oldSnapshot = buildSessionSnapshot(template);

    const editable = template as unknown as { exercises: Array<{ sets: { targetReps: number }[] }> };
    editable.exercises[0]!.sets[0]!.targetReps = 12;

    const newSnapshot = buildSessionSnapshot(template);

    expect(oldSnapshot.exercises[0]?.sets[0]?.targetReps).toBe(8);
    expect(newSnapshot.exercises[0]?.sets[0]?.targetReps).toBe(12);
  });

  it('sesión libre (sin plantilla) → snapshot sin nombre ni ejercicios', () => {
    const snapshot = buildSessionSnapshot(null);
    expect(snapshot.templateId).toBeUndefined();
    expect(snapshot.templateName).toBeUndefined();
    expect(snapshot.exercises).toHaveLength(0);
  });

  it('plantilla vacía → snapshot con nombre pero sin ejercicios', () => {
    const snapshot = buildSessionSnapshot({
      id: 'tpl-vacia',
      name: 'Vacía',
      createdAt: 1,
      updatedAt: 1,
      exercises: [],
    });
    expect(snapshot.templateName).toBe('Vacía');
    expect(snapshot.exercises).toHaveLength(0);
  });
});
