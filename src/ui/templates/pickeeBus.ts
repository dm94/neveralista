// ─── PickeeBus (intermediate storage for ExercisePicker results) ──────────────
// Tiny pub-sub that lets the ExercisePicker pass the chosen exercise back to
// whichever screen opened it (CreateTemplate or EditTemplate), without forcing
// us to extend the navigation type map for a transient param. The receiver
// subscribes on focus and consumes the payload exactly once.

import type { LocalExercise } from './templateHelpers';

type Listener = (exercise: LocalExercise) => void;

let pending: LocalExercise | null = null;
const listeners = new Set<Listener>();

export function publishPickedExercise(exercise: LocalExercise): void {
  pending = exercise;
  listeners.forEach((l) => {
    l(exercise);
  });
  pending = null;
}

export function subscribePickedExercise(listener: Listener): () => void {
  listeners.add(listener);
  // If something was published between mount and subscribe (rare), drain it
  if (pending !== null) {
    const ex = pending;
    pending = null;
    // Defer to avoid synchronous setState during render
    setTimeout(() => listener(ex), 0);
  }
  return () => {
    listeners.delete(listener);
  };
}
