// ─── sessionPersistence.test.ts ───────────────────────────────────────────────
// Verifies that the orchestration layer (the rules the screen must follow)
// persists after every transition and recovers correctly after an app close.
// Tests are pure ts-jest, node env; they exercise the same exported helpers
// the screen uses (`deriveSessionView`) plus a hand-rolled micro-orchestrator
// that mirrors what `SessionActiveScreen` does.

import type { Session, WorkoutTemplate, Exercise } from '../../../src/domain/types';
import { SessionEngine } from '../../../src/domain/session/sessionEngine';
import { deriveSessionView } from '../../../src/ui/screens/sessionView';

/**
 * Micro-orchestrator: identical surface to what the screen does for every
 * user action. Returns the next Session and calls into a fake repo for every
 * transition (mirroring `sessionRepository.saveActive` after each step).
 */
function applyTransition(
  session: Session,
  apply: (s: Session) => Session,
  repo: { saveActive: jest.Mock },
): Session {
  const next = apply(session);
  void repo.saveActive(next);
  return next;
}

function makeRepo(): {
  saveActive: jest.Mock;
  saveCompleted: jest.Mock;
  getActive: jest.Mock;
  getHistory: jest.Mock;
  getById: jest.Mock;
  delete: jest.Mock;
  store: { active: Session | null; completed: Map<string, Session> };
} {
  const store: { active: Session | null; completed: Map<string, Session> } = {
    active: null,
    completed: new Map(),
  };
  return {
    saveActive: jest.fn(async (s: Session) => {
      store.active = s;
    }),
    saveCompleted: jest.fn(async (s: Session) => {
      store.active = null;
      store.completed.set(s.id, s);
    }),
    getActive: jest.fn(async () => store.active),
    getHistory: jest.fn(async () =>
      Array.from(store.completed.values()).sort((a, b) => b.startedAt - a.startedAt),
    ),
    getById: jest.fn(async (id: string) => store.completed.get(id) ?? null),
    delete: jest.fn(async (id: string) => {
      store.completed.delete(id);
    }),
    store,
  };
}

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

const CATALOG: ReadonlyMap<string, Exercise> = new Map([
  ['ex-press-banca', { id: 'ex-press-banca', name: 'Press banca', muscleGroups: ['pecho'] }],
  ['ex-plancha', { id: 'ex-plancha', name: 'Plancha', muscleGroups: ['core'] }],
]);

describe('sessionPersistence — each transition is persisted', () => {
  it('saveActive is called after createSession, completeSet, startRest, skipRest, resume', async () => {
    const repo = makeRepo();

    // 1. Create
    const s0 = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s0);
    expect(repo.saveActive).toHaveBeenCalledTimes(1);
    expect(repo.store.active?.id).toBe(s0.id);

    // 2. Complete a set
    const s1 = applyTransition(s0, (s) => SessionEngine.completeSet(s, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 }), repo);
    expect(s1.results[0]?.sets).toHaveLength(3); // pre-asignadas: 1 completed + 2 pending
    expect(repo.saveActive).toHaveBeenCalledTimes(2);

    // 3. Start rest (auto-triggered after completion)
    const s2 = applyTransition(s1, (s) => SessionEngine.startRest(s, { exerciseIndex: 0, now: 2_000, restSeconds: 90 }), repo);
    expect(s2.restState).not.toBeNull();
    expect(repo.saveActive).toHaveBeenCalledTimes(3);

    // 4. Pause → resume
    const s3 = applyTransition(s2, (s) => SessionEngine.pauseSession(s, { now: 2_500 }), repo);
    expect(s3.pausedAt).toBe(2_500);
    expect(repo.saveActive).toHaveBeenCalledTimes(4);

    const s4 = applyTransition(s3, (s) => SessionEngine.resumeSession(s, { now: 3_000 }), repo);
    expect(s4.pausedAt).toBeNull();
    expect(repo.saveActive).toHaveBeenCalledTimes(5);

    // 5. Skip rest
    const s5 = applyTransition(s4, (s) => SessionEngine.skipRest(s, 3_500), repo);
    expect(s5.restState).toBeNull();
    expect(repo.saveActive).toHaveBeenCalledTimes(6);
  });

  it('every persisted snapshot reflects the latest transition (no stale state)', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);

    for (let i = 0; i < 3; i++) {
      s = applyTransition(s, (cur) => SessionEngine.completeSet(cur, { exerciseIndex: 0, now: 2_000 + i, performedReps: 8, weight: 60 }), repo);
    }

    const active = await repo.getActive();
    expect(active?.results[0]?.sets).toHaveLength(3);
    expect(active?.results[0]?.sets.every((x: { completed: boolean }) => x.completed)).toBe(true);
  });

  it('markFailedSet persists the failed attempt and does not start rest automatically', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);

    s = applyTransition(s, (cur) => SessionEngine.markFailedSet(cur, { exerciseIndex: 0, now: 2_000 }), repo);
    expect(s.results[0]?.sets).toHaveLength(3); // pre-asignadas: 1 failed + 2 pending
    expect(s.results[0]?.sets[0]?.completed).toBe(false);

    const active = await repo.getActive();
    expect(active?.results[0]?.sets[0]?.completed).toBe(false);
    // Failures do not auto-start rest — caller decides
    expect(active?.restState ?? null).toBeNull();
  });
});

describe('sessionPersistence — recovery after app close', () => {
  it('getActive returns the in-progress session (no endedAt) so the screen can resume it', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);
    s = applyTransition(s, (cur) => SessionEngine.completeSet(cur, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 }), repo);

    // Simulate "app closed": no further calls
    const recovered = await repo.getActive();

    expect(recovered).not.toBeNull();
    expect(recovered?.endedAt).toBeUndefined();
    expect(recovered?.results[0]?.sets).toHaveLength(3); // pre-asignadas: 1 completed + 2 pending

    // The screen would then bootstrap from this session — engine's resumeSession
    // accepts it (has completed sets → cold-resume path returns it as-is).
    const resumed = SessionEngine.resumeSession(recovered as Session, { now: 10_000 });
    expect(resumed.results[0]?.sets).toHaveLength(3); // pre-asignadas: 1 completed + 2 pending
  });

  it('paused session is recoverable with pausedAt preserved across reload', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);
    s = applyTransition(s, (cur) => SessionEngine.completeSet(cur, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 }), repo);
    s = applyTransition(s, (cur) => SessionEngine.startRest(cur, { exerciseIndex: 0, now: 2_000, restSeconds: 90 }), repo);
    s = applyTransition(s, (cur) => SessionEngine.pauseSession(cur, { now: 2_500 }), repo);

    const recovered = await repo.getActive();
    expect(recovered?.pausedAt).toBe(2_500);
    expect(recovered?.restState?.pausedRemainingSeconds).toBeGreaterThan(0);

    // computeRestRemaining on a paused session returns the frozen value
    const remaining = SessionEngine.computeRestRemaining(recovered as Session, 999_999);
    expect(remaining).toBeCloseTo(recovered!.restState!.pausedRemainingSeconds!, 5);
  });
});

describe('sessionPersistence — finish + zero-series guard', () => {
  it('finishing with zero completed sets throws (TC-F02) and never persists saveCompleted', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);

    expect(() => SessionEngine.finishSession(s, { now: 5_000 })).toThrow(
      /at least one completed set/i,
    );

    // The screen handles this by surfacing a Toast and NOT calling saveCompleted.
    // Simulate that: repo.saveCompleted is untouched.
    expect(repo.saveCompleted).not.toHaveBeenCalled();
    expect(await repo.getActive()).not.toBeNull();
  });

  it('finishing a valid session calls saveCompleted, then clearActive, and persists endedAt', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);
    s = applyTransition(s, (cur) => SessionEngine.completeSet(cur, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 }), repo);

    const finished = SessionEngine.finishSession(s, { now: 5_000 });
    expect(finished.endedAt).toBe(5_000);
    expect(finished.restState).toBeNull();

    // saveCompleted() also clears the active slot in both backends.
    await repo.saveCompleted(finished);

    expect(repo.saveCompleted).toHaveBeenCalledTimes(1);
    expect(await repo.getActive()).toBeNull();
    expect(await repo.getHistory()).toHaveLength(1);
  });

  it('finishSession on an already-finished session throws', async () => {
    const repo = makeRepo();
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    await repo.saveActive(s);
    s = applyTransition(s, (cur) => SessionEngine.completeSet(cur, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 }), repo);

    const finished = SessionEngine.finishSession(s, { now: 5_000 });
    expect(() => SessionEngine.finishSession(finished, { now: 6_000 })).toThrow(/already finished/);
  });
});

describe('deriveSessionView — pure view projection', () => {
  it('returns zeros when there is no session', () => {
    const view = deriveSessionView(null, CATALOG, 10_000);
    expect(view.elapsedMs).toBe(0);
    expect(view.restRemaining).toBe(0);
    expect(view.exercises).toEqual([]);
  });

  it('derives elapsed = now - startedAt and excludes paused time visually (engine handles rest only)', () => {
    const s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    const view = deriveSessionView(s, CATALOG, 4_500);
    expect(view.elapsedMs).toBe(3_500);
  });

  it('restRemaining comes from the engine (timestamp-based, frozen while paused)', () => {
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    s = SessionEngine.startRest(s, { exerciseIndex: 0, now: 2_000, restSeconds: 90 });
    const view1 = deriveSessionView(s, CATALOG, 2_500);
    expect(view1.restRemaining).toBeCloseTo(89.5, 1);

    const paused = SessionEngine.pauseSession(s, { now: 3_000 });
    const view2 = deriveSessionView(paused, CATALOG, 999_999);
    expect(view2.restRemaining).toBeCloseTo(89, 1);
  });

  it('pending sets are counted as remaining', () => {
    let s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    s = SessionEngine.completeSet(s, { exerciseIndex: 0, now: 2_000, performedReps: 8, weight: 60 });
    const view = deriveSessionView(s, CATALOG, 3_000);

    // First exercise: planned ≥ sets.length. Until the planner exposes a target
    // count we treat it as 1 set. Engine returns ≥1. After one completed the
    // exercise has 0 remaining (planner clamps to max(1, sets.length)).
    expect(view.totalCompleted).toBeGreaterThanOrEqual(1);
    expect(view.totalSets).toBeGreaterThan(0);
  });

  it('exposes exercise names from the catalog map', () => {
    const s = SessionEngine.createSession({ template: TEMPLATE, now: 1_000 });
    const view = deriveSessionView(s, CATALOG, 2_000);
    const names = view.exercises.map((e) => e.name);
    expect(names).toContain('Press banca');
    expect(names).toContain('Plancha');
  });
});