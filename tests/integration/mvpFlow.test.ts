// ─── Smoke test del MVP Gymbrosaurio: flujo completo MUST ───────────────────
// Recorrido de punta a punta usando InMemoryRepository + motor puro
// (SessionEngine). No toca React, AsyncStorage ni RNTL: el objetivo es
// validar que la integración `ui → domain ← data` produce los mismos
// resultados que esperaríamos en un dispositivo (US-01 … US-21).
//
// Escenario (docs/product/01-user-stories.md — recorrido Must):
//   1. Crear una plantilla con 2 ejercicios (reps con peso + tiempo)
//   2. Persistirla vía WorkoutTemplateRepository.save
//   3. Iniciar sesión (createSession) → guarda activa
//   4. Completar 3 series del primer ejercicio, con descanso entre ellas
//   5. Marcar 1 serie fallida del segundo ejercicio (markFailedSet)
//   6. Pausar y reanudar la sesión
//   7. Finalizar → saveCompleted + clearActive
//   8. Verificar getHistory() = 1 sesión; findInterruptedSessions() = []
//   9. Verificar volumen calculado a mano y la progresión
//  10. Verificar que re-finalizar la misma sesión lanza error

import {
  buildSessionSnapshot,
  calculateSessionVolume,
  createSession,
  completeSet,
  computeRestRemaining,
  finishSession,
  findInterruptedSessions,
  getProgressionByExercise,
  markFailedSet,
  pauseSession,
  resumeSession,
  skipRest,
  startRest,
} from '../../src/domain';
import {
  createInMemoryStore,
  createSessionRepository,
  createWorkoutTemplateRepository,
} from '../../src/data/repositories/InMemoryRepository';
import { buildProgression } from '../../src/ui/stats/statsHelpers';
import type { WorkoutTemplate } from '../../src/domain/types';

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeTemplate(): WorkoutTemplate {
  return {
    id: 'tpl-flow',
    name: 'Flujo MVP',
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    exercises: [
      // Ejercicio A: reps con peso, 4 series, 60s descanso
      {
        exerciseId: 'ex-squat',
        order: 1,
        sets: [
          { targetReps: 8, targetWeight: 60, restSeconds: 60 },
          { targetReps: 8, targetWeight: 60, restSeconds: 60 },
          { targetReps: 8, targetWeight: 60, restSeconds: 60 },
          { targetReps: 8, targetWeight: 60, restSeconds: 60 },
        ],
      },
      // Ejercicio B: reps sin peso (peso corporal), 3 series, 45s descanso
      {
        exerciseId: 'ex-pushup',
        order: 2,
        sets: [
          { targetReps: 15, restSeconds: 45 },
          { targetReps: 15, restSeconds: 45 },
          { targetReps: 15, restSeconds: 45 },
        ],
      },
    ],
  };
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('MVP flow — recorrido completo MUST', () => {
  it('ejecuta el flujo: plantilla → sesión → descanso → fail → pausa → finalizar', async () => {
    const store = createInMemoryStore();
    const templateRepo = createWorkoutTemplateRepository(store);
    const sessionRepo = createSessionRepository(store);

    // a) Crear y guardar plantilla
    const template = makeTemplate();
    await templateRepo.save(template);
    expect((await templateRepo.getAll())).toHaveLength(1);
    expect(await templateRepo.getById(template.id)).toEqual(template);

    // b) Iniciar sesión con snapshot
    const t0 = 1_700_000_000_000;
    const snapshot = buildSessionSnapshot(template);
    let session = createSession({ template, now: t0 });
    expect(session.templateId).toBe(template.id);
    expect(session.templateName).toBe('Flujo MVP');
    expect(session.startedAt).toBe(t0);
    expect(session.endedAt).toBeUndefined();
    expect(session.results).toHaveLength(2);

    // Persistir activa y leer
    await sessionRepo.saveActive(session);
    expect(await sessionRepo.getActive()).not.toBeNull();

    // c) Completar 3 series del primer ejercicio con descanso entre ellas
    const exIndex = 0;
    const rest = 60; // coincide con template.exercises[0].setConfig.restSeconds

    // Serie 1: 8 reps × 60 kg
    const t1 = t0 + 30_000;
    session = completeSet(session, {
      exerciseIndex: exIndex,
      now: t1,
      performedReps: 8,
      weight: 60,
    });
    session = startRest(session, { exerciseIndex: exIndex, now: t1, restSeconds: rest });
    expect(session.restState).not.toBeNull();
    expect(session.restState?.durationSeconds).toBe(60);
    expect(computeRestRemaining(session, t1 + 15_000)).toBeCloseTo(45, 1);
    session = skipRest(session, t1 + 15_000);
    expect(session.restState).toBeNull();

    // Serie 2: 8 reps × 60 kg
    const t2 = t1 + 30_000;
    session = completeSet(session, {
      exerciseIndex: exIndex,
      now: t2,
      performedReps: 8,
      weight: 60,
    });
    session = startRest(session, { exerciseIndex: exIndex, now: t2, restSeconds: rest });
    session = skipRest(session, t2 + 10_000);

    // Serie 3: 8 reps × 60 kg
    const t3 = t2 + 30_000;
    session = completeSet(session, {
      exerciseIndex: exIndex,
      now: t3,
      performedReps: 8,
      weight: 60,
    });
    session = startRest(session, { exerciseIndex: exIndex, now: t3, restSeconds: rest });
    session = skipRest(session, t3 + 10_000);

    // Verificar las 4 series del primer ejercicio: 3 con peso completadas + 1 pendiente
    expect(session.results[0]?.sets).toHaveLength(4);
    const completed = session.results[0]?.sets.filter((s) => s.completed === true) ?? [];
    expect(completed).toHaveLength(3);
    expect(completed.every((s) => s.weight === 60 && s.performedReps === 8)).toBe(true);

    // d) Marcar 1 serie fallida del segundo ejercicio (no completada)
    const exIndexB = 1;
    const t4 = t3 + 20_000;
    session = markFailedSet(session, {
      exerciseIndex: exIndexB,
      now: t4,
      // performedReps implícitamente 0, completed=false
    });
    expect(session.results[1]?.sets).toHaveLength(3); // pre-asignadas; 1 fallida + 2 pendientes
    const failedSets = session.results[1]?.sets.filter((s) => s.completed === false) ?? [];
    expect(failedSets).toHaveLength(3); // todas pendientes tras marcar 1 fallida
    const justFailed = session.results[1]?.sets.filter((s) => s.completed === false) ?? [];
    // Solo la serie 0 de ex-pushup está marcada fallida
    expect(session.results[1]?.sets[0]?.performedReps).toBe(0);

    // e) Pausar y reanudar la sesión
    const tPause = t4 + 10_000;
    session = pauseSession(session, { now: tPause });
    expect(session.pausedAt).toBe(tPause);

    const tResume = tPause + 5_000; // 5 segundos en pausa
    session = resumeSession(session, { now: tResume });
    expect(session.pausedAt).toBeNull();

    // f) Finalizar la sesión
    const tFinish = tResume + 5_000;
    session = finishSession(session, { now: tFinish });
    expect(session.endedAt).toBe(tFinish);
    expect(session.restState).toBeNull();

    // g) Persistir completada y comprobar el efecto sobre el repository
    await sessionRepo.saveCompleted(session);
    expect(await sessionRepo.getActive()).toBeNull();

    const history = await sessionRepo.getHistory();
    expect(history).toHaveLength(1);
    expect(history[0]?.id).toBe(session.id);
    expect(history[0]?.endedAt).toBe(tFinish);

    // h) findInterruptedSessions([]) sobre el historial → []
    expect(findInterruptedSessions(history)).toHaveLength(0);

    // i) Volumen de la sesión, calculado a mano y comparado con el dominio
    //    Ejercicio A: 3 × (8 × 60) = 1440 kg
    //    Ejercicio B: serie fallida sin peso → no calculable → no suma
    const expectedVolume = 3 * (8 * 60);
    const domainVolume = calculateSessionVolume(session);
    expect(domainVolume.total).toBe(expectedVolume);
    expect(domainVolume.hasNonCalculableSets).toBe(true); // ejercicio B fallido no cuenta

    // j) Progresión del primer ejercicio: buildProgression devuelve 1 entrada
    const progression = buildProgression(history, 'ex-squat');
    expect(progression.entries).toHaveLength(1);
    expect(progression.entries[0]?.totalVolume).toBe(expectedVolume);
    expect(progression.entries[0]?.setCount).toBe(4); // 4 series del primer ejercicio (3 completadas + 1 pendiente)

    // Progresión directa del dominio, mismo resultado
    const domainProgression = getProgressionByExercise('ex-squat', history);
    expect(domainProgression.entries).toHaveLength(1);

    // k) Reintentar finishSession sobre la misma sesión ya finalizada lanza error
    expect(() => finishSession(session, { now: tFinish + 1000 })).toThrow(
      /session already finished/,
    );

    // l) Snapshot del template está desacoplado: mutar el template original
    //    no afecta a la sesión persistida.
    const mutated: WorkoutTemplate = {
      ...template,
      name: 'Flujo MVP — EDITADO',
      exercises: template.exercises.map((te, i) =>
        i === 0 ? { ...te, sets: [{ ...te.sets[0]!, targetWeight: 999 }] } : te,
      ),
    };
    await templateRepo.update(mutated);
    const fromHistory = await sessionRepo.getById(session.id);
    expect(fromHistory?.templateName).toBe('Flujo MVP'); // snapshot intacto
    expect(fromHistory?.results[0]?.sets[0]?.weight).toBe(60); // snapshot intacto
  });

  it('rechaza finishSession sobre sesión sin series completadas', () => {
    const template = makeTemplate();
    const session = createSession({ template, now: 0 });
    expect(() => finishSession(session, { now: 1000 })).toThrow(
      /at least one completed set/,
    );
  });
});
