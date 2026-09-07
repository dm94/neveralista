// ─── Snapshot of a template at session-start ──────────────────────────────────
// ADR-003 + docs/architecture/00-architecture.md: al iniciar sesión se copian
// nombre, orden y `SetConfig` de la plantilla; la sesión NO se ve afectada por
// ediciones/borrados de la plantilla posterior.

import type { SetConfig, WorkoutTemplate } from './types';

export interface SessionSnapshot {
  readonly templateId?: string;
  readonly templateName?: string;
  readonly exercises: readonly TemplateExerciseSnapshot[];
}

export interface TemplateExerciseSnapshot {
  readonly exerciseId: string;
  readonly order: number;
  readonly sets: readonly SetConfig[];
}

/**
 * Build an autonomous snapshot of a template at session-start.
 * The returned structure is fully decoupled from the input template:
 * mutating the template after this call MUST NOT affect the snapshot.
 *
 * - Passing `null` produces an empty free-training snapshot.
 */
export function buildSessionSnapshot(template: WorkoutTemplate | null): SessionSnapshot {
  if (template === null) {
    return { exercises: [] };
  }
  return {
    templateId: template.id,
    templateName: template.name,
    exercises: template.exercises.map((te) => ({
      exerciseId: te.exerciseId,
      order: te.order,
      sets: te.sets.map(cloneSetConfig),
    })),
  };
}

function cloneSetConfig(config: SetConfig): SetConfig {
  // SetConfig is a flat object; shallow copy suffices because nested values
  // are primitive numbers. Returning a new object prevents shared references
  // with the source template.
  return { ...config };
}
