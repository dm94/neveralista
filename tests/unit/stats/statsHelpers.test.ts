// ─── Stats helpers — unit tests (node) ────────────────────────────────────────
// All the pure functions used by E-01 (StatsScreen) and E-02 (ExerciseProgress).
// These tests run in the standard jest "node" env (no React, no RN), matching
// the jest preset configured at the project root.

import type { ExerciseResult, PerformedSet, Session } from '../../../src/domain/types';
import {
  aggregateWeeklyVolume,
  buildProgression,
  collectExerciseIds,
  countCompletedSessions,
  formatSessionDate,
  hasVolumeData,
  pickBestSet,
  totalVolume,
} from '../../../src/ui/stats/statsHelpers';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function aSet(partial: Partial<PerformedSet> & { performedReps: number }): PerformedSet {
  return { completed: true, ...partial };
}

function aResult(
  exerciseId: string,
  order: number,
  sets: PerformedSet[],
): ExerciseResult {
  return { exerciseId, order, setConfigs: [{ restSeconds: 90 }], sets };
}

function aSession(
  id: string,
  startedAt: number,
  endedAt: number,
  results: ExerciseResult[],
): Session {
  return { id, templateName: 'T', startedAt, endedAt, results };
}

// ─── aggregateWeeklyVolume ────────────────────────────────────────────────────

describe('aggregateWeeklyVolume', () => {
  // Monday 2026-09-07 00:00 local (Thursday → year 2026, week 37).
  const WEEK_LABEL_37 = '2026-W37';
  const MONDAY_37 = new Date(2026, 8, 7).getTime(); // September = 8 (zero-based)

  it('devuelve 4 buckets en orden ascendente (semana actual la última)', () => {
    const buckets = aggregateWeeklyVolume([], MONDAY_37 + 3 * 24 * 60 * 60 * 1000, 4);
    expect(buckets).toHaveLength(4);
    // weekStart values must be 7 days apart
    for (let i = 1; i < buckets.length; i++) {
      const prev = buckets[i - 1]?.weekStart;
      const cur = buckets[i]?.weekStart;
      expect(cur).toBeDefined();
      expect(prev).toBeDefined();
      if (prev !== undefined && cur !== undefined) {
        expect(cur - prev).toBe(7 * 24 * 60 * 60 * 1000);
      }
    }
  });

  it('historial vacío → todos los buckets con volume 0 (forma estable del chart)', () => {
    const buckets = aggregateWeeklyVolume([], MONDAY_37, 4);
    expect(buckets.every((b) => b.volume === 0)).toBe(true);
  });

  it('agrupa sesiones por semana ISO y suma sus volúmenes', () => {
    const sessions: Session[] = [
      aSession('s-old', MONDAY_37 + 1_000, MONDAY_37 + 3600_000, [
        aResult('ex-1', 0, [aSet({ performedReps: 10, weight: 60 })]), // 600
      ]),
      aSession('s-old-2', MONDAY_37 + 7200_000, MONDAY_37 + 10800_000, [
        aResult('ex-1', 0, [aSet({ performedReps: 5, weight: 100 })]), // 500
      ]),
      aSession('s-recent', MONDAY_37 + 7 * 24 * 60 * 60 * 1000, MONDAY_37 + 7 * 24 * 60 * 60 * 1000 + 1000, [
        aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 80 })]), // 640
      ]),
    ];
    // "now" = martes de la semana siguiente (W38), así la ventana de 4 semanas
    // incluye tanto W37 (1100) como W38 (640).
    const now = MONDAY_37 + 8 * 24 * 60 * 60 * 1000;
    const buckets = aggregateWeeklyVolume(sessions, now, 4);
    // Las dos primeras en semana 37, la tercera en semana 38.
    const week37 = buckets.find((b) => b.label === WEEK_LABEL_37);
    const week38 = buckets.find((b) => b.label === '2026-W38');
    expect(week37?.volume).toBe(1100);
    expect(week38?.volume).toBe(640);
  });

  it('ignora sesiones sin endedAt (defensive)', () => {
    const sessions: Session[] = [
      { id: 's-active', startedAt: MONDAY_37 + 1000, results: [aResult('ex-1', 0, [aSet({ performedReps: 10, weight: 60 })])] },
    ];
    const buckets = aggregateWeeklyVolume(sessions, MONDAY_37, 4);
    expect(buckets.every((b) => b.volume === 0)).toBe(true);
  });

  it('ignora sesiones con volumen 0 (todo por tiempo o sin peso)', () => {
    const sessions: Session[] = [
      aSession('s-zero', MONDAY_37 + 1000, MONDAY_37 + 2000, [
        aResult('ex-1', 0, [aSet({ performedReps: 0, duration: 60 })]), // time-based
      ]),
    ];
    const buckets = aggregateWeeklyVolume(sessions, MONDAY_37, 4);
    expect(buckets.find((b) => b.label === WEEK_LABEL_37)?.volume).toBe(0);
  });
});

// ─── pickBestSet ──────────────────────────────────────────────────────────────

describe('pickBestSet', () => {
  it('devuelve la serie con mayor peso × reps', () => {
    const sets: PerformedSet[] = [
      aSet({ performedReps: 8, weight: 60 }), // 480
      aSet({ performedReps: 5, weight: 100 }), // 500 ← winner
      aSet({ performedReps: 12, weight: 40 }), // 480
    ];
    const best = pickBestSet(sets);
    expect(best?.weight).toBe(100);
    expect(best?.performedReps).toBe(5);
  });

  it('en empate, devuelve la primera ocurrencia', () => {
    const sets: PerformedSet[] = [
      aSet({ performedReps: 10, weight: 50 }), // 500 (primera)
      aSet({ performedReps: 5, weight: 100 }), // 500
    ];
    const best = pickBestSet(sets);
    expect(best?.weight).toBe(50);
    expect(best?.performedReps).toBe(10);
  });

  it('devuelve null cuando ninguna serie tiene peso', () => {
    const sets: PerformedSet[] = [
      aSet({ performedReps: 10 }), // sin peso
      aSet({ performedReps: 0, duration: 30 }), // por tiempo
    ];
    expect(pickBestSet(sets)).toBeNull();
  });

  it('lista vacía → null', () => {
    expect(pickBestSet([])).toBeNull();
  });
});

// ─── buildProgression ─────────────────────────────────────────────────────────

describe('buildProgression', () => {
  it('rechaza sesiones no comparables (solo tiempo)', () => {
    const sessions: Session[] = [
      aSession('s-t', 1_000, 2_000, [aResult('ex-1', 0, [aSet({ performedReps: 0, duration: 60 })])]),
      aSession('s-w', 3_000, 4_000, [aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 60 })])]),
    ];
    const p = buildProgression(sessions, 'ex-1');
    expect(p.entries).toHaveLength(1);
    expect(p.entries[0]?.sessionId).toBe('s-w');
  });

  it('ordena ascendente aunque el input venga desordenado', () => {
    const sessions: Session[] = [
      aSession('s2', 2_000, 2_500, [aResult('ex-1', 0, [aSet({ performedReps: 10, weight: 80 })])]),
      aSession('s1', 1_000, 1_500, [aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 60 })])]),
    ];
    const p = buildProgression(sessions, 'ex-1');
    expect(p.entries.map((e) => e.sessionId)).toEqual(['s1', 's2']);
  });

  it('excluye sesiones que no contienen el ejercicio', () => {
    const sessions: Session[] = [
      aSession('s-otro', 1_000, 1_500, [aResult('ex-2', 0, [aSet({ performedReps: 8, weight: 60 })])]),
    ];
    const p = buildProgression(sessions, 'ex-1');
    expect(p.entries).toEqual([]);
  });

  it('ejercicio sin datos comparables → entries vacío (accionable)', () => {
    const sessions: Session[] = [
      aSession('s-t', 1_000, 2_000, [aResult('ex-1', 0, [aSet({ performedReps: 0, duration: 60 })])]),
    ];
    expect(buildProgression(sessions, 'ex-1').entries).toEqual([]);
  });
});

// ─── collectExerciseIds ───────────────────────────────────────────────────────

describe('collectExerciseIds', () => {
  it('catalogo primero, ejercicios usados no catalogados después, sin duplicados', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [
        aResult('cat-A', 0, [aSet({ performedReps: 8, weight: 60 })]),
        aResult('cat-C', 1, [aSet({ performedReps: 8, weight: 60 })]),
        aResult('cat-A', 2, [aSet({ performedReps: 8, weight: 70 })]), // dup
      ]),
    ];
    const ids = collectExerciseIds(sessions, ['cat-A', 'cat-B']);
    expect(ids).toEqual(['cat-A', 'cat-B', 'cat-C']);
  });

  it('sin sesiones → solo catálogo', () => {
    expect(collectExerciseIds([], ['a', 'b'])).toEqual(['a', 'b']);
  });

  it('catálogo vacío + sesiones → solo ids de sesiones (en orden de aparición)', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [
        aResult('z', 0, [aSet({ performedReps: 8, weight: 60 })]),
        aResult('a', 1, [aSet({ performedReps: 8, weight: 60 })]),
      ]),
    ];
    expect(collectExerciseIds(sessions, [])).toEqual(['z', 'a']);
  });
});

// ─── formatSessionDate ────────────────────────────────────────────────────────

describe('formatSessionDate', () => {
  it('formato dd/mm/yyyy HH:mm en es-ES', () => {
    // 2026-09-04 18:42 local time (uses the test runner's TZ; we only check
    // the structural shape so the test is TZ-agnostic).
    const ts = new Date(2026, 8, 4, 18, 42, 0).getTime();
    const out = formatSessionDate(ts);
    expect(out).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    expect(out).toContain('04/09/2026');
    expect(out).toContain('18:42');
  });

  it('es determinista para el mismo timestamp', () => {
    const ts = 1_700_000_000_000;
    expect(formatSessionDate(ts)).toBe(formatSessionDate(ts));
  });
});

// ─── hasVolumeData / countCompletedSessions / totalVolume ────────────────────

describe('hasVolumeData / countCompletedSessions / totalVolume', () => {
  it('hasVolumeData false para historial solo con sesiones sin peso', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [aResult('ex-1', 0, [aSet({ performedReps: 0, duration: 60 })])]),
    ];
    expect(hasVolumeData(sessions)).toBe(false);
  });

  it('hasVolumeData true con al menos una sesión con peso', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [aResult('ex-1', 0, [aSet({ performedReps: 8, weight: 60 })])]),
    ];
    expect(hasVolumeData(sessions)).toBe(true);
  });

  it('countCompletedSessions ignora sesiones sin endedAt', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, []),
      aSession('s2', 3_000, 4_000, []),
      { id: 's-active', startedAt: 5_000, results: [] },
    ];
    expect(countCompletedSessions(sessions)).toBe(2);
  });

  it('totalVolume suma solo el total de cada sesión completada', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [
        aResult('ex-1', 0, [aSet({ performedReps: 10, weight: 60 })]), // 600
      ]),
      aSession('s2', 3_000, 4_000, [
        aResult('ex-2', 0, [aSet({ performedReps: 5, weight: 100 })]), // 500
      ]),
    ];
    expect(totalVolume(sessions)).toBe(1100);
  });

  it('totalVolume ignora sesiones sin peso (volumen 0)', () => {
    const sessions: Session[] = [
      aSession('s1', 1_000, 2_000, [
        aResult('ex-1', 0, [aSet({ performedReps: 0, duration: 60 })]),
      ]),
    ];
    expect(totalVolume(sessions)).toBe(0);
  });
});
