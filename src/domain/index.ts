// ─── Public API of the domain layer ──────────────────────────────────────────
// Domain is pure: zero React, zero AsyncStorage, zero platform code.
// Safe to import from UI, data, or any test environment (Jest + Node).

export * from './types';
export { newId, resetIdGenerator, setCustomIdGenerator, UUID_V4_REGEX } from './ids';
export {
  calculateExerciseVolume,
  calculateSessionVolume,
  calculateSetVolume,
  isVolumeCalculable,
  roundToTwoDecimals,
} from './volume';
export {
  MAX_WEIGHT_KG,
  validateExerciseForm,
  validatePerformedSet,
  validateSetConfig,
  validateSetName,
  validateTemplateName,
} from './validation';
export { buildSessionSnapshot } from './snapshot';
export { getProgressionByExercise } from './progression';
export { DEFAULT_EXERCISES, MUSCLE_GROUP_OPTIONS, getLocalExerciseCatalog } from './catalog';
export {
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
} from './session/sessionEngine';
export {
  canResumeSession,
  discardInterruptedSession,
  findInterruptedSessions,
  getInterruptedSessionsToResolve,
  markSessionResumed,
  resumeInterruptedSession,
} from './session/recovery';
export type { RecoveryAction, RecoveryDecision } from './session/recovery';
export type { SessionSnapshot, TemplateExerciseSnapshot } from './snapshot';
