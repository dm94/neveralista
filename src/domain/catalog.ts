// ─── Local exercise catalog ──────────────────────────────────────────────────
// US-06: catálogo local de ejercicios frecuentes disponible sin red en la
// primera apertura. 12 ejercicios semilla (dentro del rango 10-15 acordado).
// Las IDs son estables ("catalog-…") para que la UI pueda referenciarlos.

import type { Exercise } from './types';

export const MUSCLE_GROUP_OPTIONS: readonly string[] = [
  'pecho',
  'espalda',
  'hombros',
  'bíceps',
  'tríceps',
  'piernas',
  'glúteos',
  'core',
  'pantorrillas',
  'antebrazos',
] as const;

const _default: readonly Exercise[] = [
  {
    id: 'catalog-press-banca',
    name: 'Press de banca',
    machineRef: 'M-1',
    muscleGroups: ['pecho', 'tríceps', 'hombros'],
  },
  {
    id: 'catalog-sentadilla',
    name: 'Sentadilla',
    machineRef: 'M-2',
    muscleGroups: ['piernas', 'glúteos', 'core'],
  },
  {
    id: 'catalog-peso-muerto',
    name: 'Peso muerto',
    machineRef: 'M-3',
    muscleGroups: ['espalda', 'piernas', 'glúteos'],
  },
  {
    id: 'catalog-remo',
    name: 'Remo con barra',
    machineRef: 'M-4',
    muscleGroups: ['espalda', 'bíceps'],
  },
  {
    id: 'catalog-curl-biceps',
    name: 'Curl de bíceps',
    machineRef: 'M-5',
    muscleGroups: ['bíceps', 'antebrazos'],
  },
  {
    id: 'catalog-extension-triceps',
    name: 'Extensión de tríceps',
    machineRef: 'M-6',
    muscleGroups: ['tríceps'],
  },
  {
    id: 'catalog-press-hombros',
    name: 'Press de hombros',
    machineRef: 'M-7',
    muscleGroups: ['hombros', 'tríceps'],
  },
  {
    id: 'catalog-dominadas',
    name: 'Dominadas',
    muscleGroups: ['espalda', 'bíceps'],
  },
  {
    id: 'catalog-plancha',
    name: 'Plancha',
    muscleGroups: ['core'],
  },
  {
    id: 'catalog-peso-muerto-rumano',
    name: 'Peso muerto rumano',
    machineRef: 'M-8',
    muscleGroups: ['piernas', 'glúteos', 'espalda'],
  },
  {
    id: 'catalog-zancadas',
    name: 'Zancadas',
    muscleGroups: ['piernas', 'glúteos'],
  },
  {
    id: 'catalog-elevaciones-laterales',
    name: 'Elevaciones laterales',
    machineRef: 'M-9',
    muscleGroups: ['hombros'],
  },
];

export const DEFAULT_EXERCISES: readonly Exercise[] = _default;

/**
 * Returns a defensive copy of the local catalog.
 * - Each call returns fresh Exercise objects, so mutating the result does not
 *   leak into subsequent calls or the seed.
 */
export function getLocalExerciseCatalog(): readonly Exercise[] {
  return _default.map((e) => ({
    id: e.id,
    name: e.name,
    ...(e.machineRef !== undefined ? { machineRef: e.machineRef } : {}),
    muscleGroups: [...e.muscleGroups],
  }));
}
