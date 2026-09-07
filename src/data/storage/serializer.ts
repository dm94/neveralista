// ─── JSON serializer with schema validation ──────────────────────────────────
// Thin wrapper over JSON.stringify/parse that:
//  - surfaces a typed result instead of throwing on parse failure
//  - runs a lightweight schema validation pass so we can degrade corrupted
//    blobs to an empty state without crashing the app (US-15)
//  - keeps the on-disk format human-readable for ad-hoc debugging
//
// We deliberately avoid pulling a heavy validator (zod, ajv…) for the MVP;
// the structural checks below are enough to catch the common corruption
// modes (truncated writes, wrong root type, missing required fields) while
// keeping the bundle small for the web build.

import type { Exercise, Session, WorkoutTemplate } from '../../domain/types';
import { isV1Key } from './keys';

// ─── Result type ─────────────────────────────────────────────────────────────

export type SerializedResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

// ─── Public API ──────────────────────────────────────────────────────────────

/** Encode a value as JSON. Throws only on circular references (programmer error). */
export function encode<T>(value: T): string {
  return JSON.stringify(value);
}

/**
 * Decode a JSON blob into a typed value, with basic shape validation.
 * Never throws: a corrupt or unexpected shape returns `{ ok: false, error }`
 * so the repository can degrade to an empty state.
 *
 * `validate` is a type guard; T is inferred from it. When calling with an
 * explicit type argument, make it match the guard's asserted type exactly
 * (e.g. `readonly WorkoutTemplate[]`, not `WorkoutTemplate[]`).
 */
export function decode<T>(
  raw: string | null,
  validate: (input: unknown) => input is T,
): SerializedResult<T> {
  if (raw === null || raw === undefined) {
    return { ok: false, error: 'empty' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return { ok: false, error: `parse:${(err as Error).message}` };
  }
  if (!validate(parsed)) {
    return { ok: false, error: 'schema' };
  }
  return { ok: true, value: parsed };
}

// ─── Schema validators ──────────────────────────────────────────────────────
// Each `is*` guard returns true when the parsed JSON is the expected shape.
// They are intentionally conservative: when in doubt we reject and let the
// repository fall back to the empty state.

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isNonNegativeInteger(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 0;
}

function isOptionalString(v: unknown): v is string | undefined {
  return v === undefined || typeof v === 'string';
}

function isStringArray(v: unknown): v is readonly string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function isRestState(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (
    !isFiniteNumber(v.startedAt) ||
    !isFiniteNumber(v.endsAt) ||
    !isFiniteNumber(v.durationSeconds)
  ) {
    return false;
  }
  if (v.pausedRemainingSeconds !== undefined && !isFiniteNumber(v.pausedRemainingSeconds)) {
    return false;
  }
  return true;
}

function isPerformedSet(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (!isNonNegativeInteger(v.performedReps)) return false;
  if (typeof v.completed !== 'boolean') return false;
  if (v.failed !== undefined && typeof v.failed !== 'boolean') return false;
  if (v.targetReps !== undefined && !isNonNegativeInteger(v.targetReps)) return false;
  if (v.weight !== undefined && !isFiniteNumber(v.weight)) return false;
  if (v.duration !== undefined && !isFiniteNumber(v.duration)) return false;
  return true;
}

function isSetConfig(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (!isNonNegativeInteger(v.restSeconds)) return false;
  if (v.targetReps !== undefined && !isNonNegativeInteger(v.targetReps)) return false;
  if (v.targetTime !== undefined && !isNonNegativeInteger(v.targetTime)) return false;
  if (v.targetWeight !== undefined && !isFiniteNumber(v.targetWeight)) return false;
  // Mutual exclusivity: at most one of targetReps/targetTime
  const hasReps = v.targetReps !== undefined;
  const hasTime = v.targetTime !== undefined;
  if (hasReps && hasTime) return false;
  return true;
}

function isTemplateExercise(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (typeof v.exerciseId !== 'string') return false;
  if (!isNonNegativeInteger(v.order)) return false;
  // Per-series model: `sets` is the only valid format. Legacy single-`setConfig`
  // payloads are rejected as corrupt data (no silent migration).
  if (!Array.isArray(v.sets) || v.sets.length === 0 || !v.sets.every(isSetConfig)) {
    return false;
  }
  return true;
}

function isExerciseResult(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (typeof v.exerciseId !== 'string') return false;
  if (!isNonNegativeInteger(v.order)) return false;
  if (!Array.isArray(v.setConfigs) || !v.setConfigs.every(isSetConfig)) return false;
  if (!Array.isArray(v.sets) || !v.sets.every(isPerformedSet)) return false;
  return true;
}

function isExercise(v: unknown): v is Exercise {
  if (!isObject(v)) return false;
  if (typeof v.id !== 'string') return false;
  if (typeof v.name !== 'string') return false;
  if (!isStringArray(v.muscleGroups)) return false;
  if (!isOptionalString(v.machineRef)) return false;
  if (v.notes !== undefined && typeof v.notes !== 'string') return false;
  return true;
}

function isWorkoutTemplate(v: unknown): v is WorkoutTemplate {
  if (!isObject(v)) return false;
  if (typeof v.id !== 'string') return false;
  if (typeof v.name !== 'string') return false;
  if (!isFiniteNumber(v.createdAt) || !isFiniteNumber(v.updatedAt)) return false;
  if (!Array.isArray(v.exercises) || !v.exercises.every(isTemplateExercise)) return false;
  return true;
}

// ─── Exposed validators ──────────────────────────────────────────────────────

/** Type guard for a single Session object (active session is stored as one blob). */
export function isSession(v: unknown): v is Session {
  if (!isObject(v)) return false;
  if (typeof v.id !== 'string') return false;
  if (!isFiniteNumber(v.startedAt)) return false;
  if (v.templateId !== undefined && typeof v.templateId !== 'string') return false;
  if (v.templateName !== undefined && typeof v.templateName !== 'string') return false;
  if (v.endedAt !== undefined && v.endedAt !== null && !isFiniteNumber(v.endedAt)) return false;
  if (!Array.isArray(v.results) || !v.results.every(isExerciseResult)) return false;
  if (v.restState !== undefined && v.restState !== null && !isRestState(v.restState)) return false;
  if (v.pausedAt !== undefined && v.pausedAt !== null && !isFiniteNumber(v.pausedAt)) return false;
  return true;
}

export function isWorkoutTemplateArray(v: unknown): v is readonly WorkoutTemplate[] {
  return Array.isArray(v) && v.every(isWorkoutTemplate);
}

export function isSessionArray(v: unknown): v is readonly Session[] {
  return Array.isArray(v) && v.every(isSession);
}

export function isExerciseArray(v: unknown): v is readonly Exercise[] {
  return Array.isArray(v) && v.every(isExercise);
}

// ─── Re-exported key check ───────────────────────────────────────────────────

export { isV1Key };
