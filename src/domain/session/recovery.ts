// ─── Recovery: sessions interrupted by app close / crash ──────────────────────
// ADR-007: the active session is persisted after every transition. On app
// reopen, `findInterruptedSessions` returns every session with `endedAt == null`.
// The UI must let the user **resume or discard** each one individually;
// more than one interrupted session is never silently merged or overwritten.

import type { Session } from '../types';
import { resumeSession as engineResumeSession } from './sessionEngine';

export type RecoveryAction = 'resume' | 'discard';

export interface RecoveryDecision {
  readonly sessionId: string;
  readonly startedAt: number;
  readonly suggestedAction: RecoveryAction;
  readonly hasCompletedSets: boolean;
}

/**
 * Return every session in `sessions` that has not been finalised
 * (i.e. `endedAt` is `undefined`).
 *
 * Active sessions (in progress, recovered from a previous run) are returned
 * so the UI can prompt the user to resume or discard.
 */
export function findInterruptedSessions(sessions: readonly Session[]): readonly Session[] {
  return sessions.filter((s) => s.endedAt === undefined);
}

/**
 * Return recovery decisions with a suggested action per session.
 * - If the session already has at least one completed set → suggest "resume"
 *   (discarding would lose training data).
 * - If the session has no completed sets → suggest "discard"
 *   (the user probably opened the app and closed it before doing anything).
 *
 * The UI may still allow the user to override the suggestion. The point is
 * that no data is ever lost silently.
 */
export function getInterruptedSessionsToResolve(
  sessions: readonly Session[],
): readonly RecoveryDecision[] {
  return findInterruptedSessions(sessions).map((s) => {
    const hasCompletedSets = countCompletedSets(s) > 0;
    return {
      sessionId: s.id,
      startedAt: s.startedAt,
      suggestedAction: hasCompletedSets ? 'resume' : 'discard',
      hasCompletedSets,
    };
  });
}

/** True if the session has at least one completed set (i.e. resuming is meaningful). */
export function canResumeSession(session: Session): boolean {
  return session.endedAt === undefined && countCompletedSets(session) > 0;
}

/**
 * Remove the session with the given id from the list. This is used for
 * "discard" actions; the discarded session must not appear in the
 * history or in the active session.
 *
 * If the id is not present, returns the input unchanged.
 */
export function discardInterruptedSession(
  sessions: readonly Session[],
  sessionId: string,
  _now: number,
): readonly Session[] {
  return sessions.filter((s) => s.id !== sessionId);
}

export function markSessionResumed(
  sessions: readonly Session[],
  sessionId: string,
  _now: number,
): readonly Session[] {
  return sessions.map((s) => {
    if (s.id !== sessionId) return s;
    // Preserve the session as-is; marking it as "resumed" just means we
    // acknowledge it exists and will use it. The endedAt stays undefined.
    return { ...s };
  });
}

/**
 * Convenience that runs the engine's `resumeSession` validation on the given
 * interrupted session. The engine rejects if the session is finished or
 * has no completed sets; the UI should rely on those errors to drive the
 * recovery flow.
 */
export function resumeInterruptedSession(session: Session, now: number): Session {
  if (session.endedAt !== undefined) {
    throw new Error('resumeInterruptedSession: session is already finished');
  }
  if (!canResumeSession(session)) {
    throw new Error('resumeInterruptedSession: session has no completed sets to resume');
  }
  return engineResumeSession(session, { now });
}

// ─── Internals ───────────────────────────────────────────────────────────────

function countCompletedSets(session: Session): number {
  let count = 0;
  for (const r of session.results) {
    for (const set of r.sets) {
      if (set.completed) count++;
    }
  }
  return count;
}
