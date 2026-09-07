// ─── Unit tests: templates module (Sprint 4 — P-01…P-05) ──────────────────────
// Pure-logic helpers used by the template CRUD screens, tested against the
// real InMemoryRepository (docs/qa/00-test-strategy.md — Capa 1, node env).
//
// Covered scenarios (docs/product/02-acceptance-criteria.md):
//   - computeDefaultSetConfig → 3 series · 10 reps · 90 s descanso
//   - createTemplate → round-trip with InMemoryRepository
//   - deleteTemplate → disappears from getAll/getById
//   - updateTemplate → replaces the stored entry, timestamps bumped
//   - validateTemplateName → empty / duplicate rejects
//   - addLocalSeries / removeLocalSeriesAt / updateLocalSeries*

import {
  computeDefaultSetConfig,
  createTemplate,
  duplicateNameExists,
  updateTemplate,
  addLocalSeries,
  removeLocalSeriesAt,
  updateLocalSeriesTarget,
  updateLocalSeriesRest,
  updateLocalSeriesWeight,
  makeDefaultLocalSet,
  toSetConfigs,
  toLocalSets,
} from '../../../src/ui/templates/templateHelpers';
import type { LocalExercise, LocalSet } from '../../../src/ui/templates/templateHelpers';
import {
  createInMemoryStore,
  createWorkoutTemplateRepository,
} from '../../../src/data/repositories/InMemoryRepository';
import { validateTemplateName } from '../../../src/domain';
import type { WorkoutTemplate } from '../../../src/domain/types';
import type { WorkoutTemplateRepository } from '../../../src/data/repositories/types';

const DEFAULT_SERIES = 3;
const DEFAULT_REPS = 10;
const DEFAULT_REST_SECONDS = 90;

function makeLocalExercise(sets: LocalSet[]): LocalExercise {
  return { exerciseId: 'ex-1', exerciseName: 'Press banca', sets };
}

function repSet(reps: number, restSeconds = DEFAULT_REST_SECONDS, weight: number | null = null): LocalSet {
  return { reps, time: null, weight, restSeconds };
}

describe('computeDefaultSetConfig', () => {
  it('returns the default config: 3 series, 10 reps, 90 s descanso', () => {
    const cfg = computeDefaultSetConfig();
    expect(cfg.sets).toHaveLength(DEFAULT_SERIES);
    for (const s of cfg.sets) {
      expect(s.reps).toBe(DEFAULT_REPS);
      expect(s.restSeconds).toBe(DEFAULT_REST_SECONDS);
      expect(s.weight).toBeNull();
      expect(s.time).toBeNull();
    }
  });

  it('every default series converts to a valid domain SetConfig', () => {
    const cfg = computeDefaultSetConfig();
    const domain = toSetConfigs(cfg.sets);
    expect(domain).toEqual([
      { targetReps: DEFAULT_REPS, restSeconds: DEFAULT_REST_SECONDS },
      { targetReps: DEFAULT_REPS, restSeconds: DEFAULT_REST_SECONDS },
      { targetReps: DEFAULT_REPS, restSeconds: DEFAULT_REST_SECONDS },
    ]);
  });

  it('toLocalSets ∘ toSetConfigs is an identity round-trip', () => {
    const sets: LocalSet[] = [
      { reps: 8, time: null, weight: 60, restSeconds: 90 },
      { reps: null, time: 30, weight: null, restSeconds: 60 },
    ];
    expect(toLocalSets(toSetConfigs(sets))).toEqual(sets);
  });
});

describe('validateTemplateName (domain, exercised via UI flow)', () => {
  it('rejects empty / whitespace-only names', () => {
    expect(validateTemplateName('').valid).toBe(false);
    expect(validateTemplateName('   ').valid).toBe(false);
  });

  it('accepts a non-empty name', () => {
    expect(validateTemplateName('Empuje').valid).toBe(true);
  });

  it('rejects duplicate names (case-insensitive, trimmed)', () => {
    expect(duplicateNameExists('Empuje', [{ id: 't1', name: 'empuje ' }] as unknown as readonly WorkoutTemplate[])).toBe(true);
    expect(duplicateNameExists('Pierna', [{ id: 't1', name: 'Empuje' }] as unknown as readonly WorkoutTemplate[])).toBe(false);
  });

  it('ignores the template itself when checking duplicates', () => {
    const existing = [{ id: 't1', name: 'Empuje' }] as unknown as readonly WorkoutTemplate[];
    expect(duplicateNameExists('EMPUJE', existing, 't1')).toBe(false);
    expect(duplicateNameExists('EMPUJE', existing, 't2')).toBe(true);
  });
});

describe('template CRUD round-trip with InMemoryRepository', () => {
  let store: ReturnType<typeof createInMemoryStore>;
  let repo: WorkoutTemplateRepository;

  beforeEach(() => {
    store = createInMemoryStore();
    repo = createWorkoutTemplateRepository(store);
  });

  it('createTemplate → round-trip: saved then read back identical', async () => {
    const tpl = createTemplate({ name: 'Empuje' });
    await repo.save(tpl);
    const loaded = await repo.getById(tpl.id);
    expect(loaded).toEqual(tpl);
    expect(loaded?.name).toBe('Empuje');
    expect(loaded?.exercises).toHaveLength(0);
  });

  it('createTemplate seeds the exercise list from the picker state (per-series)', () => {
    const tpl = createTemplate({
      name: 'Empuje',
      exercises: [
        {
          exerciseId: 'catalog-press-banca',
          sets: [repSet(8), repSet(8), repSet(8)],
        },
        {
          exerciseId: 'catalog-curl-biceps',
          sets: [repSet(12, 60), repSet(12, 60)],
        },
      ],
    });
    expect(tpl.exercises[0]?.exerciseId).toBe('catalog-press-banca');
    expect(tpl.exercises[0]?.sets).toEqual([
      { targetReps: 8, restSeconds: DEFAULT_REST_SECONDS },
      { targetReps: 8, restSeconds: DEFAULT_REST_SECONDS },
      { targetReps: 8, restSeconds: DEFAULT_REST_SECONDS },
    ]);
    expect(tpl.exercises[1]?.order).toBe(1);
    expect(tpl.exercises[1]?.sets).toEqual([
      { targetReps: 12, restSeconds: 60 },
      { targetReps: 12, restSeconds: 60 },
    ]);
  });

  it('updateTemplate → replaces the entry and bumps updatedAt', async () => {
    const original = createTemplate({ name: 'Empuje' });
    await repo.save(original);
    const edited = updateTemplate(original, {
      name: 'Empuje pesado',
      exercises: [
        {
          exerciseId: 'ex-1',
          sets: [
            repSet(5, 120),
            repSet(5, 120),
            repSet(5, 120),
            repSet(5, 120),
            repSet(5, 120),
          ],
        },
      ],
    });
    await repo.update(edited);
    const loaded = await repo.getById(original.id);
    expect(loaded?.name).toBe('Empuje pesado');
    expect(loaded?.exercises).toHaveLength(1);
    expect(loaded?.exercises[0]?.sets).toHaveLength(5);
    expect(loaded?.updatedAt).toBeGreaterThanOrEqual(original.updatedAt);
    const all = await repo.getAll();
    expect(all).toHaveLength(1);
  });

  it('deleteTemplate → disappears from getAll and getById returns null', async () => {
    const a = createTemplate({ name: 'A' });
    const b = createTemplate({ name: 'B' });
    await repo.save(a);
    await repo.save(b);
    await repo.delete(a.id);
    const all = await repo.getAll();
    expect(all.map((t) => t.id)).toEqual([b.id]);
    expect(await repo.getById(a.id)).toBeNull();
  });

  it('saveTemplate upserts: saving the same id twice keeps a single entry', async () => {
    const tpl = createTemplate({ name: 'Única' });
    await repo.save(tpl);
    await repo.save({ ...tpl, name: 'Única v2' });
    const all = await repo.getAll();
    expect(all).toHaveLength(1);
    expect(all[0]?.name).toBe('Única v2');
  });
});

describe('editor series mutations (add / remove / update per series)', () => {
  const base = (): LocalExercise =>
    makeLocalExercise([repSet(8), repSet(10), repSet(12)]);

  it('addLocalSeries appends a copy of the last series', () => {
    const updated = addLocalSeries(base());
    expect(updated.sets).toHaveLength(4);
    expect(updated.sets[3]).toEqual(repSet(12));
  });

  it('addLocalSeries on an exercise with no sets appends a default', () => {
    const updated = addLocalSeries(makeLocalExercise([]));
    expect(updated.sets).toEqual([makeDefaultLocalSet()]);
  });

  it('removeLocalSeriesAt removes the given index and keeps the rest', () => {
    const updated = removeLocalSeriesAt(base(), 1);
    expect(updated.sets.map((s) => s.reps)).toEqual([8, 12]);
  });

  it('removeLocalSeriesAt refuses to leave zero series', () => {
    expect(() => removeLocalSeriesAt(makeLocalExercise([repSet(8)]), 0)).toThrow();
  });

  it('updateLocalSeriesTarget changes only the target series reps', () => {
    const updated = updateLocalSeriesTarget(base(), 2, { targetReps: 15 });
    expect(updated.sets.map((s) => s.reps)).toEqual([8, 10, 15]);
  });

  it('updateLocalSeriesTarget switches a series to time-based', () => {
    const updated = updateLocalSeriesTarget(base(), 0, { targetTime: 45 });
    expect(updated.sets[0]).toEqual({ reps: null, time: 45, weight: null, restSeconds: DEFAULT_REST_SECONDS });
    expect(updated.sets[1]?.reps).toBe(10);
  });

  it('updateLocalSeriesRest changes only the rest of the given series', () => {
    const updated = updateLocalSeriesRest(base(), 1, 30);
    expect(updated.sets.map((s) => s.restSeconds)).toEqual([DEFAULT_REST_SECONDS, 30, DEFAULT_REST_SECONDS]);
  });

  it('updateLocalSeriesWeight sets and clears the weight of one series', () => {
    const withWeight = updateLocalSeriesWeight(base(), 0, 40);
    expect(withWeight.sets[0]?.weight).toBe(40);
    expect(withWeight.sets[1]?.weight).toBeNull();

    const cleared = updateLocalSeriesWeight(withWeight, 0, null);
    expect(cleared.sets[0]?.weight).toBeNull();
  });

  it('rejects invalid per-series updates (negative reps / out of range index)', () => {
    expect(() => updateLocalSeriesTarget(base(), 0, { targetReps: 0 })).toThrow();
    expect(() => updateLocalSeriesTarget(base(), 0, { targetReps: 5, targetTime: 30 })).toThrow();
    expect(() => updateLocalSeriesRest(base(), 9, 30)).toThrow();
  });
});
