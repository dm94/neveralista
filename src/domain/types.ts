// ─── Domain types ────────────────────────────────────────────────────────────
// Synced with: docs/architecture/00-architecture.md
// ADR-002: strict TypeScript, no `any`, exactOptionalPropertyTypes enforced.

// ─── Exercise ────────────────────────────────────────────────────────────────

export interface Exercise {
  readonly id: string;
  readonly name: string;
  /** Reference to the gym machine; absent = bodyweight / free-weight exercise */
  readonly machineRef?: string;
  readonly muscleGroups: readonly string[];
  readonly notes?: string;
}

// ─── Set configuration (template / plan) ─────────────────────────────────────

/**
 * targetReps and targetTime are **mutually exclusive**.
 * Exactly one of them must be present.
 */
export interface SetConfig {
  readonly targetReps?: number;
  readonly targetTime?: number;
  readonly targetWeight?: number;
  /** Rest between sets in seconds. Must be >= 0. */
  readonly restSeconds: number;
}

// ─── Workout template ─────────────────────────────────────────────────────────

export interface TemplateExercise {
  readonly exerciseId: string;
  readonly order: number;
  /** Configuration per set; at least one set required. */
  readonly sets: readonly SetConfig[];
}

export interface WorkoutTemplate {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly exercises: readonly TemplateExercise[];
}

// ─── Performed set (recorded after a set is done) ────────────────────────────

export interface PerformedSet {
  readonly targetReps?: number;
  readonly performedReps: number;
  readonly weight?: number;
  /** Duration in seconds — present when the exercise is time-based */
  readonly duration?: number;
  readonly completed: boolean;
  /** True when the user explicitly marked this series as failed. */
  readonly failed?: boolean;
}

// ─── Session result (aggregated per exercise) ─────────────────────────────────

export interface ExerciseResult {
  readonly exerciseId: string;
  readonly order: number;
  /** Snapshot of the per-series set configs; one entry per planned series. */
  readonly setConfigs: readonly SetConfig[];
  /** Performed sets, one per series configured in the template. */
  readonly sets: readonly PerformedSet[];
}

// ─── Session ──────────────────────────────────────────────────────────────────

/**
 * Estado de descanso en curso (TRABAJO → DESCANSO → LISTO).
 * Deriva SIEMPRE de timestamps (ADR-007), nunca de ticks.
 */
export interface RestState {
  readonly startedAt: number;
  /** Timestamp (ms) en el que el descanso termina sin pausas */
  readonly endsAt: number;
  readonly durationSeconds: number;
  /** Presente mientras la sesión está pausada: segundos restantes congelados */
  readonly pausedRemainingSeconds?: number;
}

export interface Session {
  readonly id: string;
  /** null when the session was started without a template (free training) */
  readonly templateId?: string;
  /** Snapshot of the template name at session-start; never mutated */
  readonly templateName?: string;
  readonly startedAt: number;
  /** null = session in progress / interrupted */
  readonly endedAt?: number;
  readonly results: readonly ExerciseResult[];
  /** Estado de descanso en curso; null = sin descanso activo */
  readonly restState?: RestState | null;
  /** Marca de tiempo de la pausa; ausente = sesión no pausada */
  readonly pausedAt?: number | null;
}

// ─── Volume ───────────────────────────────────────────────────────────────────

/** Summary of volume calculations for a single exercise within a session */
export interface VolumeSummary {
  /** Σ(weight × performedReps) for calculable sets only; 0 if none */
  readonly total: number;
  readonly calculableSets: number;
  readonly nonCalculableSets: number;
  /** True when every set in the exercise is calculable (no time-based sets, no missing weights) */
  readonly isFullyCalculable: boolean;
}

/** Volume breakdown grouped by exercise within a session */
export interface SessionVolume {
  readonly total: number;
  /** True when at least one exercise in the session has non-calculable sets */
  readonly hasNonCalculableSets: boolean;
  readonly byExercise: readonly ExerciseVolumeEntry[];
}

export interface ExerciseVolumeEntry {
  readonly exerciseId: string;
  readonly order: number;
  readonly summary: VolumeSummary;
}

// ─── Progression ──────────────────────────────────────────────────────────────

export interface ProgressionEntry {
  readonly sessionId: string;
  readonly date: number;
  readonly totalVolume: number;
  /** Number of sets with calculable volume in that session */
  readonly setCount: number;
}

export interface ExerciseProgression {
  readonly exerciseId: string;
  readonly entries: readonly ProgressionEntry[];
}

// ─── Validation ───────────────────────────────────────────────────────────────

export type ValidationIssueCode =
  | 'TEMPLATE_NAME_REQUIRED'
  | 'TEMPLATE_EXERCISES_EMPTY'
  | 'SET_CONFIG_MODE_EXCLUSIVE'
  | 'SET_CONFIG_MODE_MISSING'
  | 'SET_CONFIG_TARGET_REPS_INVALID'
  | 'SET_CONFIG_TARGET_TIME_INVALID'
  | 'SET_CONFIG_TARGET_WEIGHT_INVALID'
  | 'SET_CONFIG_REST_SECONDS_INVALID'
  | 'PERFORMED_REPS_INVALID'
  | 'PERFORMED_WEIGHT_INVALID'
  | 'PERFORMED_DURATION_INVALID'
  | 'PERFORMED_SET_EMPTY'
  | 'EXERCISE_NAME_REQUIRED'
  | 'MUSCLE_GROUPS_REQUIRED'
  | 'MUSCLE_GROUP_INVALID'
  | 'SET_NAME_REQUIRED';

export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly message: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}

// ─── Repository interfaces (implemented in data layer) ─────────────────────────

export interface WorkoutTemplateRepository {
  getAll(): Promise<readonly WorkoutTemplate[]>;
  getById(id: string): Promise<WorkoutTemplate | null>;
  save(template: WorkoutTemplate): Promise<void>;
  update(template: WorkoutTemplate): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SessionRepository {
  /**
   * Persist the active (in-progress) session after each transition.
   * Pass `null` to clear the active session (e.g. when discarding an
   * interrupted session without finalising it).
   */
  saveActive(session: Session | null): Promise<void>;
  /** Load the session that was active at last transition; null if none */
  getActive(): Promise<Session | null>;
  /** Finalise a session with its endedAt timestamp */
  saveCompleted(session: Session): Promise<void>;
  getHistory(): Promise<readonly Session[]>;
  getById(id: string): Promise<Session | null>;
  delete(id: string): Promise<void>;
}

export interface ExerciseRepository {
  getAll(): Promise<readonly Exercise[]>;
  getById(id: string): Promise<Exercise | null>;
  save(exercise: Exercise): Promise<void>;
  update(exercise: Exercise): Promise<void>;
  delete(id: string): Promise<void>;
  /** Seed the local catalog if no exercises exist */
  seedCatalog?(): Promise<void>;
}
