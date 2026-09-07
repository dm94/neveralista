import { buildSessionSnapshot } from '../../../src/domain/snapshot';
import type { Session, WorkoutTemplate } from '../../../src/domain/types';
import {
  SessionEngine,
  completeSet,
  computeRestRemaining,
  createSession,
  finishSession,
  markFailedSet,
  pauseSession,
  resumeSession,
  restoreSession,
  skipRest,
  startRest,
} from '../../../src/domain/session/sessionEngine';
import { deriveSessionView } from '../../../src/ui/screens/sessionView';

/**
 * Casos de referencia: docs/qa/01-test-cases.md y ADR-005/ADR-007
 * - TC-S04, TC-S05: timestamps, no ticks; el cronómetro no deriva
 * - TC-X03: descanso tras completar, "Saltar" pasa a la siguiente serie
 * - TC-F02: finalizar sin series completadas debe rechazar
 * - TC-X02: completar serie inválida rechaza y no avanza
 * - Snapshot al iniciar y autonomía del mismo
 *
 * Modelo per-series: cada TemplateExercise lleva `sets: SetConfig[]` y cada
 * ExerciseResult lleva `setConfigs: SetConfig[]` alineados posición a posición
 * con `sets: PerformedSet[]`.
 */

const TEMPLATE: WorkoutTemplate = {
  id: 'tpl-1',
  name: 'Empuje',
  createdAt: 1_000,
  updatedAt: 2_000,
  exercises: [
    {
      exerciseId: 'ex-press-banca',
      order: 0,
      sets: [
        { targetReps: 8, targetWeight: 60, restSeconds: 90 },
        { targetReps: 8, targetWeight: 60, restSeconds: 90 },
        { targetReps: 8, targetWeight: 60, restSeconds: 90 },
      ],
    },
    { exerciseId: 'ex-plancha', order: 1, sets: [{ targetTime: 60, restSeconds: 30 }] },
  ],
};

describe('createSession', () => {
  it('TC-P01: la sesión nace con snapshot del nombre, orden y per-series SetConfig', () => {
    const session = createSession({ template: TEMPLATE, now: 5_000 });
    expect(session.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(session.startedAt).toBe(5_000);
    expect(session.templateId).toBe('tpl-1');
    expect(session.templateName).toBe('Empuje');
    expect(session.results).toHaveLength(2);
    expect(session.results[0]?.exerciseId).toBe('ex-press-banca');
    expect(session.results[0]?.setConfigs).toEqual(TEMPLATE.exercises[0]?.sets);
    expect(session.results[0]?.sets).toHaveLength(3);
    expect(session.results[0]?.sets.every((s) => !s.completed)).toBe(true);
    expect(session.endedAt).toBeUndefined();
  });

  it('createSession libre (sin plantilla) genera una sesión vacía', () => {
    const session = createSession({ template: null, now: 1_000 });
    expect(session.templateId).toBeUndefined();
    expect(session.templateName).toBeUndefined();
    expect(session.results).toEqual([]);
  });

  it('TC-P02: la edición de la plantilla tras createSession no afecta a la sesión', () => {
    // clonar TEMPLATE para no contaminar el fixture compartido entre tests
    const local: WorkoutTemplate = JSON.parse(JSON.stringify(TEMPLATE)) as WorkoutTemplate;
    const session = createSession({ template: local, now: 1_000 });
    (local as { name: string }).name = 'Renombrado';
    (local.exercises[0] as { sets: unknown }).sets = [];
    expect(session.templateName).toBe('Empuje');
    expect(session.results[0]?.setConfigs[0]?.targetReps).toBe(8);
  });
});

describe('completeSet / markFailedSet', () => {
  it('completeSet sin setIndex completa la primera serie pendiente', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = completeSet(session, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 });

    expect(after.results[0]?.sets[0]).toEqual({
      targetReps: 8,
      performedReps: 8,
      weight: 60,
      completed: true,
    });
    // Las otras dos series siguen pendientes
    expect(after.results[0]?.sets).toHaveLength(3);
    expect(after.results[0]?.sets[1]?.completed).toBe(false);
    expect(after.results[0]?.sets[2]?.completed).toBe(false);
  });

  it('completeSet con setIndex concreto escribe en ese slot', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = completeSet(session, {
      exerciseIndex: 0,
      setIndex: 2,
      now: 2_000,
      performedReps: 6,
    });
    expect(after.results[0]?.sets[0]?.completed).toBe(false);
    expect(after.results[0]?.sets[2]).toEqual({
      targetReps: 8,
      performedReps: 6,
      weight: 60,
      completed: true,
    });
  });

  it('por tiempo: guarda duration y deja performedReps en 0', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = completeSet(session, {
      exerciseIndex: 1,
      setIndex: 0,
      now: 2_000,
      performedReps: 0,
      duration: 58,
    });
    expect(after.results[1]?.sets[0]).toEqual({
      performedReps: 0,
      duration: 58,
      completed: true,
    });
  });

  it('markFailedSet registra la serie con 0 reps, completed=false y failed=true', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = markFailedSet(session, { exerciseIndex: 0, setIndex: 1, now: 2_000 });
    expect(after.results[0]?.sets[1]).toEqual({
      targetReps: 8,
      performedReps: 0,
      weight: 60,
      completed: false,
      failed: true,
    });
  });

  it('completar una serie de un ejercicio inexistente lanza error', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() =>
      completeSet(session, { exerciseIndex: 5, now: 2_000, performedReps: 8 }),
    ).toThrow();
  });
});

describe('editPerformedSet', () => {
  it('edita reps y peso de una serie ya registrada sin cambiar su slot', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const done = completeSet(session, { exerciseIndex: 0, setIndex: 0, now: 2_000, performedReps: 8 });
    const edited = SessionEngine.editPerformedSet(done, {
      exerciseIndex: 0,
      setIndex: 0,
      now: 2_500,
      performedReps: 6,
      weight: 62.5,
    });
    expect(edited.results[0]?.sets[0]).toEqual({
      targetReps: 8,
      performedReps: 6,
      weight: 62.5,
      completed: true,
    });
  });

  it('rechaza índices fuera de rango', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() =>
      SessionEngine.editPerformedSet(session, {
        exerciseIndex: 0,
        setIndex: 7,
        now: 2_000,
        performedReps: 5,
      }),
    ).toThrow();
  });
});

describe('addSeries / removeSeries / updateSetConfig (runtime)', () => {
  it('addSeries añade un slot pendiente heredando la config de la última serie', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = SessionEngine.addSeries(session, 0, 2_000);
    expect(after.results[0]?.setConfigs).toHaveLength(4);
    expect(after.results[0]?.sets).toHaveLength(4);
    expect(after.results[0]?.sets[3]?.completed).toBe(false);
    expect(after.results[0]?.setConfigs[3]?.targetReps).toBe(8);
  });

  it('removeSeries elimina la serie indicada si no está completada', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = SessionEngine.removeSeries(session, 0, 2, 2_000);
    expect(after.results[0]?.setConfigs).toHaveLength(2);
    expect(after.results[0]?.sets).toHaveLength(2);
  });

  it('removeSeries rechaza eliminar una serie ya completada', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = completeSet(session, { exerciseIndex: 0, setIndex: 0, now: 2_000, performedReps: 8 });
    expect(() => SessionEngine.removeSeries(session, 0, 0, 2_100)).toThrow();
  });

  it('updateSetConfig cambia la config de una serie concreta', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const after = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 1,
      targetReps: 12,
      restSeconds: 120,
    });
    expect(after.results[0]?.setConfigs[1]).toEqual({
      targetReps: 12,
      targetWeight: 60,
      restSeconds: 120,
    });
    expect(after.results[0]?.setConfigs[0]?.targetReps).toBe(8);
  });

  it('updateSetConfig rechaza valores inválidos', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() =>
      SessionEngine.updateSetConfig(session, {
        exerciseIndex: 0,
        setIndex: 0,
        targetReps: 0,
      }),
    ).toThrow();
  });
});

describe('rest', () => {
  it('startRest usa el descanso de la serie indicada (per-series)', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    // Serie 2 del ejercicio 0 con descanso distinto para verificar per-series
    const custom = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 1,
      restSeconds: 45,
    });
    const resting = startRest(custom, {
      exerciseIndex: 0,
      setIndex: 1,
      now: 2_000,
      restSeconds: 999,
    });
    expect(resting.restState?.durationSeconds).toBe(45);
  });

  it('startRest sin setIndex usa el restSeconds pasado', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const resting = startRest(session, { exerciseIndex: 0, now: 2_000, restSeconds: 30 });
    expect(resting.restState?.durationSeconds).toBe(30);
  });

  it('startRest con restSeconds=0 no entra en descanso', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const resting = startRest(session, { exerciseIndex: 0, now: 2_000, restSeconds: 0 });
    expect(resting.restState).toBeNull();
  });

  it('computeRestRemaining devuelve 0 sin descanso activo y el tiempo restante con él', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(computeRestRemaining(session, 2_000)).toBe(0);
    const resting = startRest(session, { exerciseIndex: 0, now: 2_000, restSeconds: 60 });
    expect(computeRestRemaining(resting, 2_000)).toBeCloseTo(60);
    // 30 s después de now=2_000 → 32_000 ms
    expect(computeRestRemaining(resting, 32_000)).toBeCloseTo(30);
    expect(computeRestRemaining(resting, 62_000)).toBe(0);
  });

  it('skipRest cancela el descanso', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const resting = startRest(session, { exerciseIndex: 0, now: 2_000, restSeconds: 60 });
    const skipped = skipRest(resting, 2_100);
    expect(skipped.restState).toBeNull();
  });
});

describe('pause / resume', () => {
  it('pauseSession congela el descanso restante y resumeSession lo re-ancla', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const resting = startRest(session, { exerciseIndex: 0, now: 2_000, restSeconds: 60 });
    // endsAt = 62_000. Pausar a los 30s → now = 32_000
    const paused = pauseSession(resting, { now: 32_000 });
    expect(computeRestRemaining(paused, 32_000)).toBeCloseTo(30);
    // Reanudar a los 30s restantes exactos (elapsed = 0)
    const resumed = resumeSession(paused, { now: 32_000 });
    expect(computeRestRemaining(resumed, 32_000)).toBeCloseTo(30);
  });

  it('resumeSession en frío rechaza sesiones sin series completadas', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() => resumeSession(session, { now: 2_000 })).toThrow();
  });
});

describe('finish', () => {
  it('TC-F02: finalizar sin series completadas rechaza', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() => finishSession(session, { now: 2_000 })).toThrow();
  });

  it('finalizar con al menos una serie completada marca endedAt y limpia estado', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = completeSet(session, { exerciseIndex: 0, setIndex: 0, now: 2_000, performedReps: 8 });
    session = startRest(session, { exerciseIndex: 0, now: 2_100, restSeconds: 60 });
    const finished = finishSession(session, { now: 3_000 });
    expect(finished.endedAt).toBe(3_000);
    expect(finished.restState).toBeNull();
  });
});

describe('restoreSession', () => {
  it('re-alinea las series con el snapshot y re-crea slots pendientes', () => {
    const snapshot = buildSessionSnapshot(TEMPLATE);
    const persisted: Session = {
      id: 's1',
      templateId: TEMPLATE.id,
      templateName: TEMPLATE.name,
      startedAt: 1_000,
      results: [
        {
          exerciseId: 'ex-press-banca',
          order: 0,
          setConfigs: TEMPLATE.exercises[0]!.sets,
          sets: [{ targetReps: 8, performedReps: 8, weight: 60, completed: true }],
        },
        {
          exerciseId: 'ex-plancha',
          order: 1,
          setConfigs: TEMPLATE.exercises[1]!.sets,
          sets: [],
        },
      ],
    };

    const restored = restoreSession(persisted, snapshot);
    expect(restored.id).toBe('s1');
    expect(restored.startedAt).toBe(1_000);
    // 3 series del snapshot, la 1ª conservada y 2 pendientes recreadas
    expect(restored.results[0]?.sets).toHaveLength(3);
    expect(restored.results[0]?.sets[0]).toEqual({ targetReps: 8, performedReps: 8, weight: 60, completed: true });
    expect(restored.results[0]?.sets[1]?.completed).toBe(false);
    expect(restored.results[0]?.sets[2]?.completed).toBe(false);
    expect(restored.results[1]?.sets).toHaveLength(1);
    expect(restored.results[1]?.sets[0]?.completed).toBe(false);
  });
});

describe('updateSetConfig (edición por serie en sesión activa)', () => {
  it('actualiza targetReps de una serie pendiente y re-sincroniza el placeholder', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const updated = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 1,
      targetReps: 12,
    });
    expect(updated.results[0]?.setConfigs[1]?.targetReps).toBe(12);
    // placeholder re-sincronizado con la nueva config
    expect(updated.results[0]?.sets[1]?.targetReps).toBe(12);
    // la serie 0 no cambió
    expect(updated.results[0]?.setConfigs[0]?.targetReps).toBe(8);
  });

  it('actualiza restSeconds de una serie concreta sin tocar las demás', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const updated = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 2,
      restSeconds: 45,
    });
    expect(updated.results[0]?.setConfigs[2]?.restSeconds).toBe(45);
    expect(updated.results[0]?.setConfigs[0]?.restSeconds).toBe(90);
  });

  it('clearTargetWeight elimina el peso objetivo de la serie', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const cleared = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 0,
      clearTargetWeight: true,
    });
    expect(cleared.results[0]?.setConfigs[0]?.targetWeight).toBeUndefined();
    // sin peso no debe haber targetReps fantasma de otra serie
    expect(cleared.results[0]?.setConfigs[0]?.targetReps).toBe(8);
    // placeholder re-sincronizado: sin weight
    expect(cleared.results[0]?.sets[0]?.weight).toBeUndefined();
  });

  it('rechaza targetReps y targetTime a la vez (modo mutuamente excluyente)', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    expect(() =>
      SessionEngine.updateSetConfig(session, {
        exerciseIndex: 0,
        setIndex: 0,
        targetReps: 10,
        targetTime: 30,
      }),
    ).toThrow();
  });

  it('no re-sincroniza placeholders de series ya completadas', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = completeSet(session, {
      exerciseIndex: 0,
      setIndex: 0,
      now: 2_000,
      performedReps: 8,
    });
    const updated = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 0,
      targetReps: 15,
    });
    // la completada conserva sus valores reales (8 reps hechas)
    expect(updated.results[0]?.sets[0]?.performedReps).toBe(8);
    expect(updated.results[0]?.sets[0]?.targetReps).toBe(8);
    // pero la config sí se actualiza (afectará a series futuras/recuperación)
    expect(updated.results[0]?.setConfigs[0]?.targetReps).toBe(15);
  });
});

describe('series dinámicas en sesión (addSeries/removeSeries)', () => {
  it('addSeries añade un placeholder pendiente al final', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const added = SessionEngine.addSeries(session, 0, 3_000);
    expect(added.results[0]?.sets).toHaveLength(4);
    expect(added.results[0]?.setConfigs).toHaveLength(4);
    expect(added.results[0]?.sets[3]?.completed).toBe(false);
    // copia la config de la última serie
    expect(added.results[0]?.setConfigs[3]?.targetReps).toBe(8);
  });

  it('removeSeries elimina una serie pendiente y su config', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const removed = SessionEngine.removeSeries(session, 0, 1, 3_000);
    expect(removed.results[0]?.sets).toHaveLength(2);
    expect(removed.results[0]?.setConfigs).toHaveLength(2);
  });

  it('removeSeries rechaza eliminar una serie ya completada', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = completeSet(session, {
      exerciseIndex: 0,
      setIndex: 0,
      now: 2_000,
      performedReps: 8,
    });
    expect(() => SessionEngine.removeSeries(session, 0, 0, 3_000)).toThrow();
  });
});

describe('sessionView: estados performed (done/failed/pending)', () => {
  it('las series pendientes pre-asignadas NO aparecen como fallidas', () => {
    const session = createSession({ template: TEMPLATE, now: 1_000 });
    const view = deriveSessionView(session, new Map(), 1_500);
    const ex0 = view.exercises[0];
    expect(ex0?.sets.every((s) => s.performed === 'pending')).toBe(true);
    expect(view.totalRemaining).toBe(4);
    expect(view.totalCompleted).toBe(0);
  });

  it('markFailedSet se refleja como performed=failed y el resto sigue pendiente', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = markFailedSet(session, { exerciseIndex: 0, setIndex: 1, now: 2_000 });
    const view = deriveSessionView(session, new Map(), 2_500);
    expect(view.exercises[0]?.sets[1]?.performed).toBe('failed');
    expect(view.exercises[0]?.sets[0]?.performed).toBe('pending');
    expect(view.exercises[0]?.sets[2]?.performed).toBe('pending');
    // completar tras fallar es posible (intentarlo de nuevo)
    const retried = completeSet(session, {
      exerciseIndex: 0,
      setIndex: 1,
      now: 3_000,
      performedReps: 5,
    });
    const view2 = deriveSessionView(retried, new Map(), 3_500);
    expect(view2.exercises[0]?.sets[1]?.performed).toBe('done');
    expect(view2.exercises[0]?.sets[1]?.performedReps).toBe(5);
  });

  it('el descanso por serie llega a la vista (restSeconds)', () => {
    let session = createSession({ template: TEMPLATE, now: 1_000 });
    session = SessionEngine.updateSetConfig(session, {
      exerciseIndex: 0,
      setIndex: 0,
      restSeconds: 33,
    });
    const view = deriveSessionView(session, new Map(), 1_500);
    expect(view.exercises[0]?.sets[0]?.restSeconds).toBe(33);
    expect(view.exercises[0]?.sets[1]?.restSeconds).toBe(90);
  });
});

describe('SessionEngine façade', () => {
  it('expone todas las funciones como API pública', () => {
    expect(typeof SessionEngine.createSession).toBe('function');
    expect(typeof SessionEngine.completeSet).toBe('function');
    expect(typeof SessionEngine.markFailedSet).toBe('function');
    expect(typeof SessionEngine.editPerformedSet).toBe('function');
    expect(typeof SessionEngine.addSeries).toBe('function');
    expect(typeof SessionEngine.removeSeries).toBe('function');
    expect(typeof SessionEngine.updateSetConfig).toBe('function');
    expect(typeof SessionEngine.startRest).toBe('function');
    expect(typeof SessionEngine.skipRest).toBe('function');
    expect(typeof SessionEngine.computeRestRemaining).toBe('function');
    expect(typeof SessionEngine.pauseSession).toBe('function');
    expect(typeof SessionEngine.resumeSession).toBe('function');
    expect(typeof SessionEngine.finishSession).toBe('function');
    expect(typeof SessionEngine.restoreSession).toBe('function');
  });
});
