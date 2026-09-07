import type { SetConfig, PerformedSet, ValidationIssue, ValidationIssueCode, ValidationResult } from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

export const MAX_WEIGHT_KG = 500;
const MIN_POSITIVE = 1;

function msg(code: ValidationIssueCode, message: string): ValidationIssue {
  return { code, message };
}

// ─── Template name ────────────────────────────────────────────────────────────

export function validateTemplateName(name: string): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!name || name.trim().length === 0) {
    issues.push(msg('TEMPLATE_NAME_REQUIRED', 'El nombre es obligatorio'));
  }
  return { valid: issues.length === 0, issues };
}

// ─── SetConfig ────────────────────────────────────────────────────────────────

export function validateSetConfig(config: SetConfig): ValidationResult {
  const issues: ValidationIssue[] = [];

  // At least one mode must be defined; they are mutually exclusive
  const hasReps = config.targetReps !== undefined;
  const hasTime = config.targetTime !== undefined;

  if (hasReps && hasTime) {
    issues.push(msg('SET_CONFIG_MODE_EXCLUSIVE', 'No puedes usar reps y tiempo a la vez'));
  }
  if (!hasReps && !hasTime) {
    issues.push(msg('SET_CONFIG_MODE_MISSING', 'Define reps o tiempo para la serie'));
  }

  // targetReps must be a positive integer
  if (config.targetReps !== undefined) {
    if (!Number.isInteger(config.targetReps) || config.targetReps < MIN_POSITIVE) {
      issues.push(msg('SET_CONFIG_TARGET_REPS_INVALID', 'Las reps deben ser un número entero mayor que 0'));
    }
  }

  // targetTime must be positive
  if (config.targetTime !== undefined) {
    if (config.targetTime < MIN_POSITIVE) {
      issues.push(msg('SET_CONFIG_TARGET_TIME_INVALID', 'El tiempo debe ser mayor que 0'));
    }
  }

  // targetWeight, if defined, must be positive and ≤ MAX_WEIGHT_KG
  if (config.targetWeight !== undefined) {
    if (config.targetWeight <= 0) {
      issues.push(msg('SET_CONFIG_TARGET_WEIGHT_INVALID', 'El peso debe ser mayor que 0'));
    } else if (config.targetWeight > MAX_WEIGHT_KG) {
      issues.push(
        msg('SET_CONFIG_TARGET_WEIGHT_INVALID', `El peso no puede superar los ${MAX_WEIGHT_KG} kg`),
      );
    }
  }

  // restSeconds must be non-negative
  if (typeof config.restSeconds !== 'number' || config.restSeconds < 0) {
    issues.push(msg('SET_CONFIG_REST_SECONDS_INVALID', 'El descanso no puede ser negativo'));
  }

  return { valid: issues.length === 0, issues };
}

// ─── PerformedSet ────────────────────────────────────────────────────────────

export function validatePerformedSet(set: PerformedSet): ValidationResult {
  const issues: ValidationIssue[] = [];

  // performedReps must be a non-negative integer
  if (!Number.isInteger(set.performedReps) || set.performedReps < 0) {
    issues.push(msg('PERFORMED_REPS_INVALID', 'Las reps deben ser un número entero'));
  }

  // weight, if defined, must be positive and ≤ MAX_WEIGHT_KG
  if (set.weight !== undefined) {
    if (set.weight <= 0) {
      issues.push(msg('PERFORMED_WEIGHT_INVALID', 'El peso debe ser mayor que 0'));
    } else if (set.weight > MAX_WEIGHT_KG) {
      issues.push(msg('PERFORMED_WEIGHT_INVALID', `El peso no puede superar los ${MAX_WEIGHT_KG} kg`));
    }
  }

  // duration, if defined, must be positive
  if (set.duration !== undefined) {
    if (set.duration < MIN_POSITIVE) {
      issues.push(msg('PERFORMED_DURATION_INVALID', 'La duración debe ser mayor que 0'));
    }
  }

  // completed === true requires at least one content field (reps or duration)
  if (set.completed) {
    const hasReps = set.performedReps > 0;
    const hasDuration = set.duration !== undefined && set.duration > 0;
    if (!hasReps && !hasDuration) {
      issues.push(msg('PERFORMED_SET_EMPTY', 'Completa al menos reps o duración'));
    }
  }

  return { valid: issues.length === 0, issues };
}

// ─── Exercise form ────────────────────────────────────────────────────────────

export function validateExerciseForm(form: { name: string; muscleGroups: readonly string[] }): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!form.name || form.name.trim().length === 0) {
    issues.push(msg('EXERCISE_NAME_REQUIRED', 'El nombre del ejercicio es obligatorio'));
  }

  if (!form.muscleGroups || form.muscleGroups.length === 0) {
    issues.push(msg('MUSCLE_GROUPS_REQUIRED', 'Selecciona al menos un grupo muscular'));
  } else {
    for (const group of form.muscleGroups) {
      if (!group || group.trim().length === 0) {
        issues.push(msg('MUSCLE_GROUP_INVALID', 'Los grupos musculares no pueden estar vacíos'));
        break;
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

// ─── Set name (used for named set labels in templates) ───────────────────────

export function validateSetName(name: string): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!name || name.trim().length === 0) {
    issues.push(msg('SET_NAME_REQUIRED', 'El nombre de la serie es obligatorio'));
  }
  return { valid: issues.length === 0, issues };
}
