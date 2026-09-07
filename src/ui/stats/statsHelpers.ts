// ─── Pure stats helpers (E-01 · E-02) ─────────────────────────────────────────
// Bridge between the repository data (completed sessions) and the stats
// screens. Everything here is PURE: no React, no RN, no storage — so it runs
// in node for the unit tests (tests/unit/stats/statsHelpers.test.ts).
//
// Volume math is delegated to the domain (calculateSessionVolume) and the
// per-exercise progression to domain/progression.ts (getProgressionByExercise),
// per the architecture rule ui → domain ← data.

import type { ExerciseProgression, PerformedSet, Session } from '../../domain/types';
import { calculateSessionVolume } from '../../domain/volume';
import { getProgressionByExercise } from '../../domain/progression';

// ─── Weekly volume (E-01) ─────────────────────────────────────────────────────

/** One bar of the weekly volume chart. */
export interface WeeklyVolumeBucket {
  /** ISO week label, e.g. "2026-W36". */
  readonly label: string;
  /** Σ volume of completed sessions that started during this ISO week. */
  readonly volume: number;
  /** First day (Monday) of the week as timestamp — handy for a11y labels. */
  readonly weekStart: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Monday 00:00 of the ISO week containing `ts` (local time).
 * getDay(): 0 = Sunday … 6 = Saturday → normalize so Monday = 1 → offset 0.
 */
function startOfIsoWeek(ts: number): number {
  const d = new Date(ts);
  const day = d.getDay(); // 0…6, Sunday = 0
  const daysSinceMonday = (day + 6) % 7; // Monday = 0 … Sunday = 6
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday);
  return monday.getTime();
}

/** Format a Date as an ISO week label "YYYY-Www" from local calendar parts. */
function isoWeekLabel(weekStartTs: number): string {
  // Walk to the Thursday of this week: ISO week-year follows Thursday.
  const thursday = new Date(weekStartTs + 3 * DAY_MS);
  const year = thursday.getFullYear();
  // First Thursday of `year`: Jan 1 + (Thu - Jan1 weekday) mod 7 days.
  const jan1 = new Date(year, 0, 1);
  const daysToThursday = (4 - jan1.getDay() + 7) % 7;
  const firstThursday = new Date(year, 0, 1 + daysToThursday);
  // ISO week 1 STARTS on its Monday, which can fall in the previous year
  // (e.g. week 1 of 2026 = Mon 29 Dec 2025 → Sun 4 Jan 2026).
  const week1Monday = firstThursday.getTime() - 3 * DAY_MS;
  // DST-safe day difference: local midnights can differ by ±1 h across the
  // DST boundary, so round to the nearest whole day before dividing.
  const diffDays = Math.round((weekStartTs - week1Monday) / DAY_MS);
  const weekNumber = Math.floor(diffDays / 7) + 1;
  const ww = weekNumber.toString().padStart(2, '0');
  return `${year}-W${ww}`;
}

/**
 * Aggregate the volume of completed sessions into the last `weeks` ISO weeks
 * (oldest → newest). Weeks with no sessions appear with volume 0 so the chart
 * keeps a stable 4-bar shape.
 *
 * Current week = the ISO week containing `now`. Week buckets are keyed by
 * their Monday, so sessions are grouped by calendar week regardless of the
 * hour they started.
 */
export function aggregateWeeklyVolume(
  history: readonly Session[],
  now: number,
  weeks: number,
): readonly WeeklyVolumeBucket[] {
  const buckets: WeeklyVolumeBucket[] = [];
  // Oldest week first: now's week is the last bucket.
  const currentWeekStart = startOfIsoWeek(now);
  const firstWeekStart = currentWeekStart - (weeks - 1) * 7 * DAY_MS;

  const volumesByWeekStart = new Map<number, number>();
  for (const session of history) {
    if (session.endedAt === undefined || session.endedAt === null) continue; // defensive: only completed
    const volume = calculateSessionVolume(session).total;
    if (volume <= 0) continue;
    const key = startOfIsoWeek(session.startedAt);
    volumesByWeekStart.set(key, (volumesByWeekStart.get(key) ?? 0) + volume);
  }

  for (let i = 0; i < weeks; i++) {
    const weekStart = firstWeekStart + i * 7 * DAY_MS;
    buckets.push({
      label: isoWeekLabel(weekStart),
      volume: roundToTwo(volumesByWeekStart.get(weekStart) ?? 0),
      weekStart,
    });
  }
  return buckets;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * True when the history has at least one session that contributes volume
 * (needed for the actionable empty state of E-01).
 */
export function hasVolumeData(history: readonly Session[]): boolean {
  return history.some(
    (s) =>
      (s.endedAt !== undefined && s.endedAt !== null) &&
      calculateSessionVolume(s).total > 0,
  );
}

/** Total volume across all completed sessions (for the "total" card of E-01). */
export function totalVolume(history: readonly Session[]): number {
  let total = 0;
  for (const session of history) {
    if (session.endedAt === undefined || session.endedAt === null) continue;
    total = roundToTwo(total + calculateSessionVolume(session).total);
  }
  return total;
}

/** Total number of completed sessions (for the "sesiones" card of E-01). */
export function countCompletedSessions(history: readonly Session[]): number {
  return history.filter(
    (s) => s.endedAt !== undefined && s.endedAt !== null,
  ).length;
}

// ─── Best set (H-02 rows and E-02 "mejor peso") ──────────────────────────────

/**
 * The set with the highest weight × performedReps among the given sets.
 * Ties resolve to the FIRST occurrence (earliest set of the session).
 * Returns null when no set has a calculable weight (time-based / bodyweight).
 */
export function pickBestSet(sets: readonly PerformedSet[]): PerformedSet | null {
  let best: PerformedSet | null = null;
  let bestScore = -Infinity;
  for (const set of sets) {
    if (set.weight === undefined) continue;
    const score = set.weight * set.performedReps;
    if (score > bestScore) {
      best = set;
      bestScore = score;
    }
  }
  return best;
}

// ─── Progression per exercise (E-02) ──────────────────────────────────────────

/**
 * Ascending progression entries for one exercise, using the pure domain
 * function. Sessions without comparable data (time-based or weightless) are
 * filtered out by the domain itself; `entries` empty = actionable empty state.
 */
export function buildProgression(
  history: readonly Session[],
  exerciseId: string,
): ExerciseProgression {
  return getProgressionByExercise(exerciseId, history);
}

/** Alias type so screens don't import the domain type directly. */
export type ExerciseProgressionView = ExerciseProgression;

/**
 * Distinct exercise ids present in the history (first-seen order), merged with
 * the local catalog ids that exist in storage. Used by the E-02 selector:
 * "ejercicios del catálogo + ejercicios usados".
 */
export function collectExerciseIds(
  history: readonly Session[],
  catalogIds: readonly string[],
): readonly string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  // 1. Catalog first (stable, predictable order).
  for (const id of catalogIds) {
    if (!seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }
  // 2. Then exercises actually used but missing from the catalog.
  for (const session of history) {
    for (const result of session.results) {
      if (!seen.has(result.exerciseId)) {
        seen.add(result.exerciseId);
        ordered.push(result.exerciseId);
      }
    }
  }
  return ordered;
}

// ─── Date formatting (shared by H-01 / H-02 / E-02) ──────────────────────────

/**
 * Format a timestamp as `dd/mm/yyyy HH:mm` in es-ES.
 * Uses Intl.DateTimeFormat — available in RN (Hermes ships Intl in 0.75) and
 * in node for tests. Deterministic format (2-digit fields, no locale drift).
 */
export function formatSessionDate(ts: number): string {
  const date = new Date(ts);
  const datePart = new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${datePart} ${timePart}`;
}
