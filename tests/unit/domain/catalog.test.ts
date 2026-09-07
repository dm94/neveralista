import type { Exercise } from '../../../src/domain/types';
import { DEFAULT_EXERCISES, MUSCLE_GROUP_OPTIONS, getLocalExerciseCatalog } from '../../../src/domain/catalog';
import { validateExerciseForm } from '../../../src/domain/validation';

/**
 * US-06 / US-17 / TC-F01: catálogo local de ejercicios frecuentes, disponible
 * sin red en la primera apertura. Seed mínimo de 10-15 ejercicios.
 */

describe('MUSCLE_GROUP_OPTIONS', () => {
  it('expone los grupos musculares básicos sin duplicados', () => {
    expect(MUSCLE_GROUP_OPTIONS.length).toBeGreaterThan(4);
    expect(new Set(MUSCLE_GROUP_OPTIONS).size).toBe(MUSCLE_GROUP_OPTIONS.length);
    expect(MUSCLE_GROUP_OPTIONS).toContain('pecho');
    expect(MUSCLE_GROUP_OPTIONS).toContain('espalda');
    expect(MUSCLE_GROUP_OPTIONS).toContain('piernas');
  });
});

describe('getLocalExerciseCatalog / DEFAULT_EXERCISES', () => {
  it('incluye entre 10 y 15 ejercicios frecuentes', () => {
    const catalog = getLocalExerciseCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(10);
    expect(catalog.length).toBeLessThanOrEqual(15);
  });

  it('contiene los ejercicios básicos exigidos por el PO', () => {
    const names = getLocalExerciseCatalog().map((e) => e.name);
    expect(names).toContain('Press de banca');
    expect(names).toContain('Sentadilla');
    expect(names).toContain('Peso muerto');
    expect(names).toContain('Remo con barra');
    expect(names).toContain('Curl de bíceps');
  });

  it('DEFAULT_EXERCISES y getLocalExerciseCatalog son consistentes', () => {
    expect(DEFAULT_EXERCISES).toHaveLength(getLocalExerciseCatalog().length);
  });

  it('todos los ejercicios pasan la validación de formulario (nombre + grupos)', () => {
    for (const exercise of getLocalExerciseCatalog()) {
      expect(validateExerciseForm({ name: exercise.name, muscleGroups: exercise.muscleGroups }).valid).toBe(true);
    }
  });

  it('cada ejercicio tiene id estable y grupos musculares conocidos', () => {
    const options = new Set<string>(MUSCLE_GROUP_OPTIONS);
    for (const exercise of getLocalExerciseCatalog()) {
      expect(exercise.id).toMatch(/^catalog-/);
      expect(exercise.muscleGroups.length).toBeGreaterThan(0);
      for (const group of exercise.muscleGroups) {
        expect(options.has(group)).toBe(true);
      }
    }
  });

  it('sin duplicados por id ni por nombre', () => {
    const catalog = getLocalExerciseCatalog();
    expect(new Set(catalog.map((e) => e.id)).size).toBe(catalog.length);
    expect(new Set(catalog.map((e) => e.name)).size).toBe(catalog.length);
  });

  it('incluye ejercicios de máquina (machineRef) y libres (sin machineRef)', () => {
    const catalog = getLocalExerciseCatalog();
    const withMachine = catalog.filter((e: Exercise) => e.machineRef !== undefined);
    const free = catalog.filter((e: Exercise) => e.machineRef === undefined);
    expect(withMachine.length).toBeGreaterThan(0);
    expect(free.length).toBeGreaterThan(0);
  });

  it('cubre varios grupos musculares (empuje, tirón, piernas, core)', () => {
    const groups = new Set(getLocalExerciseCatalog().flatMap((e) => [...e.muscleGroups]));
    for (const expected of ['pecho', 'espalda', 'piernas', 'core']) {
      expect(groups.has(expected)).toBe(true);
    }
  });

  it('cada llamada devuelve copias independientes (sin estado compartido mutable)', () => {
    const a = getLocalExerciseCatalog();
    const b = getLocalExerciseCatalog();
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
    (a[0] as { name: string }).name = 'MUTADO';
    expect(b[0]?.name).not.toBe('MUTADO');
  });
});
