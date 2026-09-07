import type { Session } from '../../../src/domain/types';
import {
  findInterruptedSessions,
  resumeSession as engineResumeSession,
} from '../../../src/domain/session/sessionEngine';
import {
  canResumeSession,
  discardInterruptedSession,
  getInterruptedSessionsToResolve,
  markSessionResumed,
} from '../../../src/domain/session/recovery';

/**
 * Casos de referencia: docs/qa/01-test-cases.md
 * - TC-S01: detectar sesión huérfana (endedAt === null) al arrancar
 * - TC-S02: reanudar conserva series persistidas
 * - TC-S03: descartar no deja rastro
 * - Más de una sesión huérfana → resolución explícita por cada una
 */

function aSession(id: string, startedAt: number, endedAt?: number, withSets = 0): Session {
  const sets = withSets > 0
    ? [{ targetReps: 8, performedReps: 8, weight: 60, completed: true }]
    : [];
  return {
    id,
    templateId: 'tpl-1',
    templateName: 'T',
    startedAt,
    results: [{ exerciseId: 'ex-1', order: 0, setConfigs: [{ restSeconds: 60 }], sets }],
    ...(endedAt !== undefined ? { endedAt } : {}),
  };
}

describe('findInterruptedSessions', () => {
  it('TC-S01: devuelve las sesiones con endedAt == null', () => {
    const all = [
      aSession('a', 1_000, 5_000),
      aSession('b', 2_000), // interrupted
      aSession('c', 3_000, 4_000),
      aSession('d', 4_000), // interrupted
    ];
    expect(findInterruptedSessions(all).map((s) => s.id).sort()).toEqual(['b', 'd']);
  });

  it('devuelve lista vacía si no hay sesiones interrumpidas', () => {
    expect(findInterruptedSessions([aSession('a', 1_000, 2_000)])).toEqual([]);
    expect(findInterruptedSessions([])).toEqual([]);
  });
});

describe('canResumeSession / getInterruptedSessionsToResolve', () => {
  it('canResumeSession es true para sesiones con al menos una serie completada', () => {
    expect(canResumeSession(aSession('a', 1_000, undefined, 1))).toBe(true);
  });

  it('canResumeSession es false para sesiones sin series (descartar o terminar la única serie)', () => {
    expect(canResumeSession(aSession('a', 1_000))).toBe(false);
  });

  it('getInterruptedSessionsToResolve marca cada huérfana con la acción recomendada', () => {
    const a = aSession('a', 1_000, undefined, 1);
    const b = aSession('b', 2_000); // no sets → suggest discard
    const decisions = getInterruptedSessionsToResolve([a, b]);

    expect(decisions).toHaveLength(2);
    expect(decisions[0]).toMatchObject({ sessionId: 'a', suggestedAction: 'resume' });
    expect(decisions[1]).toMatchObject({ sessionId: 'b', suggestedAction: 'discard' });
  });
});

describe('discardInterruptedSession', () => {
  it('TC-S03: descarta la sesión: la marca con discardAt y no altera las demás', () => {
    const target = aSession('a', 1_000, undefined, 1);
    const others = [aSession('b', 2_000, 3_000)];
    const result = discardInterruptedSession([target, ...others], 'a', 5_000);

    // El resultado ya no incluye 'a'
    expect(result.map((s) => s.id)).toEqual(['b']);
    // y por seguridad, 'a' no aparece ni siquiera con endedAt aplicado
    expect(result.find((s) => s.id === 'a')).toBeUndefined();
  });

  it('descartar la última sesión huérfana deja la lista vacía', () => {
    const result = discardInterruptedSession([aSession('a', 1_000)], 'a', 2_000);
    expect(result).toEqual([]);
  });

  it('intentar descartar una sesión que no existe es no-op (devuelve el resto)', () => {
    const all = [aSession('a', 1_000), aSession('b', 2_000)];
    const result = discardInterruptedSession(all, 'fantasma', 5_000);
    expect(result.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('descartar una sesión finalizada (endedAt presente) está permitido y solo la elimina', () => {
    const all = [aSession('a', 1_000, 2_000), aSession('b', 3_000, 4_000)];
    const result = discardInterruptedSession(all, 'a', 5_000);
    expect(result.map((s) => s.id)).toEqual(['b']);
  });
});

describe('markSessionResumed + resumeSession', () => {
  it('TC-S02: reanudar una sesión con series persistidas las conserva y limpia el flag de interrupción', () => {
    const target = aSession('a', 1_000, undefined, 1);
    const result = markSessionResumed([target], 'a', 5_000);

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('a');
    expect(result[0]?.endedAt).toBeUndefined();
    expect(result[0]?.results[0]?.sets).toHaveLength(1);
  });

  it('resumeSession del engine requiere que la sesión tenga endedAt undefined y series', () => {
    const session = aSession('a', 1_000, undefined, 1);
    const resumed = engineResumeSession(session, { now: 5_000 });
    expect(resumed.id).toBe('a');
    expect(resumed.startedAt).toBe(1_000);
  });

  it('resumeSession rechaza una sesión sin series', () => {
    const session = aSession('a', 1_000);
    expect(() => engineResumeSession(session, { now: 5_000 })).toThrow();
  });

  it('resumeSession rechaza una sesión ya finalizada', () => {
    const session = aSession('a', 1_000, 2_000, 1);
    expect(() => engineResumeSession(session, { now: 3_000 })).toThrow();
  });

  it('múltiples sesiones huérfanas: la app debe resolver cada una explícitamente', () => {
    const sessions = [aSession('a', 1_000, undefined, 1), aSession('b', 2_000, undefined, 2)];
    const interrupted = findInterruptedSessions(sessions);
    expect(interrupted).toHaveLength(2);

    // El usuario descarta la primera y reanuda la segunda
    const afterDiscard = discardInterruptedSession(sessions, 'a', 5_000);
    const afterResume = markSessionResumed(afterDiscard, 'b', 5_000);

    expect(afterResume.map((s) => s.id)).toEqual(['b']);
    expect(findInterruptedSessions(afterResume).map((s) => s.id)).toEqual(['b']);
  });
});
