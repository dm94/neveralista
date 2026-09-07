// ─── Session active screen (S-01 / S-02) ─────────────────────────────────────
// Fullscreen workout screen: exercises list with target vs performed sets,
// per-set "Completar / Marcar fallida" actions, session + rest chronometers,
// pause / finish controls. All state transitions go through the pure session
// engine (`src/domain/session/sessionEngine.ts`) and are persisted through
// the `sessionRepository` after every change so an app crash never loses
// progress (ADR-007).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Header } from '../components/Header';
import { Stepper } from '../components/Stepper';
import { Toast } from '../components/Toast';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Exercise, Session } from '../../domain/types';
import { SessionEngine } from '../../domain/session/sessionEngine';
import { deriveSessionView } from './sessionView';

type Nav = StackNavigationProp<RootStackParamList, 'SessionActive'>;
type Route = RouteProp<RootStackParamList, 'SessionActive'>;

// ─── Tick helpers ────────────────────────────────────────────────────────────

const TICK_MS = 1_000;

/** Format a duration in ms as `H:MM:SS` or `MM:SS`. */
function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number): string => n.toString().padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

/** Format remaining rest seconds as integer string with "s" suffix. */
function formatRest(seconds: number): string {
  return `${Math.max(0, Math.ceil(seconds))}s`;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function SessionActiveScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();

  // ─── State ─────────────────────────────────────────────────────────────────
  const [sessionState, setSessionState] = useState<Session | null>(null);
  const [exercisesById, setExercisesById] = useState<ReadonlyMap<string, Exercise>>(
    new Map(),
  );
  const [now, setNow] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<{ visible: boolean; message: string; variant: 'info' | 'success' | 'error' }>(
    { visible: false, message: '', variant: 'info' },
  );
  const [isReady, setIsReady] = useState(false);

  // Refs we need to read inside the tick without re-running its effect.
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = sessionState;

  // ─── Tick (1s) — derive elapsed / rest remaining, NEVER store them ─────────
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  // ─── Boot: recover or create ──────────────────────────────────────────────
  useEffect(() => {
    const bootstrap = async (): Promise<void> => {
      try {
        // 1. Look for a persisted active session (recovery path)
        const persisted = await repositories.sessionRepository.getActive();
        if (persisted && persisted.endedAt === undefined) {
          setSessionState(persisted);
          await loadExerciseIndex(persisted, setExercisesById);
          setIsReady(true);
          return;
        }

        // 2. Otherwise, build one from the route templateId
        const { templateId } = route.params;
        const template = await repositories.workoutTemplateRepository.getById(templateId);
        if (!template) {
          setToast({
            visible: true,
            message: 'Plantilla no encontrada',
            variant: 'error',
          });
          setIsReady(true);
          return;
        }
        const start = Date.now();
        const fresh = SessionEngine.createSession({ template, now: start });
        await repositories.sessionRepository.saveActive(fresh);
        setSessionState(fresh);
        await loadExerciseIndex(fresh, setExercisesById);
        setIsReady(true);
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'Error al iniciar la sesión',
          variant: 'error',
        });
        setIsReady(true);
      }
    };
    void bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Persistence helper — every transition calls this ─────────────────────
  const persist = useCallback(async (next: Session): Promise<void> => {
    await repositories.sessionRepository.saveActive(next);
  }, []);

  // ─── Transition handlers (each: engine → state → persist) ─────────────────
  const handleCompleteSet = useCallback(
    async (
      exerciseIndex: number,
      setIndex: number,
      values: {
        performedReps: number;
        weight?: number;
        duration?: number;
      },
    ): Promise<void> => {
      const current = sessionRef.current;
      if (!current) return;
      try {
        const updated = SessionEngine.completeSet(current, {
          exerciseIndex,
          setIndex,
          now: Date.now(),
          ...values,
        });
        // Per-series rest: with setIndex, startRest reads the restSeconds of
        // the exact series just completed from its setConfigs entry.
        const rested = SessionEngine.startRest(updated, {
          exerciseIndex,
          setIndex,
          now: Date.now(),
          restSeconds: 0,
        });
        setSessionState(rested);
        await persist(rested);
        // Rest sheet at the bottom is the visual cue — no toast needed.
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'No se pudo registrar la serie',
          variant: 'error',
        });
      }
    },
    [persist],
  );

  const handleFailSet = useCallback(
    async (exerciseIndex: number, setIndex: number): Promise<void> => {
      const current = sessionRef.current;
      if (!current) return;
      try {
        const updated = SessionEngine.markFailedSet(current, {
          exerciseIndex,
          setIndex,
          now: Date.now(),
        });
        setSessionState(updated);
        await persist(updated);
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'No se pudo marcar la serie',
          variant: 'error',
        });
      }
    },
    [persist],
  );

  const handleEditSetConfig = useCallback(
    async (
      exerciseIndex: number,
      setIndex: number,
      patch: {
        targetReps?: number;
        targetTime?: number;
        targetWeight?: number;
        clearTargetWeight?: boolean;
        restSeconds?: number;
      },
    ): Promise<void> => {
      const current = sessionRef.current;
      if (!current) return;
      try {
        const updated = SessionEngine.updateSetConfig(current, {
          exerciseIndex,
          setIndex,
          ...patch,
        });
        setSessionState(updated);
        await persist(updated);
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'No se pudo actualizar la serie',
          variant: 'error',
        });
      }
    },
    [persist],
  );

  const handleAddSet = useCallback(
    async (exerciseIndex: number): Promise<void> => {
      const current = sessionRef.current;
      if (!current) return;
      try {
        const updated = SessionEngine.addSeries(current, exerciseIndex, Date.now());
        setSessionState(updated);
        await persist(updated);
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'No se pudo añadir la serie',
          variant: 'error',
        });
      }
    },
    [persist],
  );

  const handleRemoveSet = useCallback(
    async (exerciseIndex: number, setIndex: number): Promise<void> => {
      const current = sessionRef.current;
      if (!current) return;
      try {
        const updated = SessionEngine.removeSeries(current, exerciseIndex, setIndex, Date.now());
        setSessionState(updated);
        await persist(updated);
      } catch (err) {
        setToast({
          visible: true,
          message: err instanceof Error ? err.message : 'No se pudo quitar la serie',
          variant: 'error',
        });
      }
    },
    [persist],
  );

  const handleSkipRest = useCallback(async (): Promise<void> => {
    const current = sessionRef.current;
    if (!current) return;
    const updated = SessionEngine.skipRest(current, Date.now());
    setSessionState(updated);
    await persist(updated);
  }, [persist]);

  const handleAddRest = useCallback(
    async (seconds: number): Promise<void> => {
      const current = sessionRef.current;
      if (!current || !current.restState) return;
      // Extend the rest by N seconds by appending a fresh rest window that
      // ends `seconds` further into the future. We rebuild the restState.
      const remainingMs = current.restState.endsAt - Date.now();
      const baseMs = remainingMs > 0 ? remainingMs : 0;
      const extendedEndsAt = Date.now() + baseMs + seconds * 1000;
      const extended: Session = {
        ...current,
        restState: {
          startedAt: current.restState.startedAt,
          endsAt: extendedEndsAt,
          durationSeconds: current.restState.durationSeconds + seconds,
        },
      };
      setSessionState(extended);
      await persist(extended);
    },
    [persist],
  );

  const handlePauseToggle = useCallback(async (): Promise<void> => {
    const current = sessionRef.current;
    if (!current) return;
    const isPaused = current.pausedAt !== undefined && current.pausedAt !== null;
    try {
      const updated = isPaused
        ? SessionEngine.resumeSession(current, { now: Date.now() })
        : SessionEngine.pauseSession(current, { now: Date.now() });
      setSessionState(updated);
      await persist(updated);
    } catch (err) {
      setToast({
        visible: true,
        message: err instanceof Error ? err.message : 'No se pudo cambiar el estado de pausa',
        variant: 'error',
      });
    }
  }, [persist]);

  const handleFinish = useCallback(async (): Promise<void> => {
    const current = sessionRef.current;
    if (!current) return;
    try {
      const finished = SessionEngine.finishSession(current, { now: Date.now() });
      // saveCompleted() already removes the active entry in both backends;
      // no separate clear step is needed (the interface has no clearActive).
      await repositories.sessionRepository.saveCompleted(finished);
      setSessionState(null);
      triggerVibration(200);
      navigation.navigate('Tabs');
    } catch (err) {
      setToast({
        visible: true,
        message: err instanceof Error ? err.message : 'No se pudo terminar la sesión',
        variant: 'error',
      });
    }
  }, [navigation]);

  const handleFinishWithConfirm = useCallback((): void => {
    const current = sessionRef.current;
    if (!current) return;
    const totalSets = countSets(current);
    const remaining = countRemainingSets(current);
    if (totalSets === 0 || remaining === totalSets) {
      // finishSession will reject; surface the error directly without prompt.
      void handleFinish();
      return;
    }
    const message =
      remaining > 0
        ? `Quedan ${remaining} series pendientes. ¿Terminas igualmente?`
        : '¿Terminar la sesión?';
    Alert.alert('Terminar sesión', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Terminar', style: 'destructive', onPress: () => void handleFinish() },
    ]);
  }, [handleFinish]);

  // ─── Vibration on rest end ─────────────────────────────────────────────────
  const previousRestRef = useRef<boolean>(false);
  useEffect(() => {
    const resting = sessionState?.restState != null;
    if (previousRestRef.current && !resting) {
      triggerVibration(250);
    }
    previousRestRef.current = resting;
  }, [sessionState?.restState]);

  // ─── Derived view ─────────────────────────────────────────────────────────
  const derived = useMemo(() => deriveSessionView(sessionState, exercisesById, now), [
    sessionState,
    exercisesById,
    now,
  ]);

  // ─── Render ────────────────────────────────────────────────────────────────
  if (!isReady) {
    return (
      <View style={styles.container} testID="session-active-screen">
        <Header title="Sesión activa" />
        <View style={styles.center}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </View>
    );
  }

  if (!sessionState) {
    return (
      <View style={styles.container} testID="session-active-screen">
        <Header title="Sesión activa" />
        <View style={styles.center}>
          <Text style={styles.muted}>No se pudo iniciar la sesión.</Text>
        </View>
        <Toast
          visible={toast.visible}
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
        />
      </View>
    );
  }

  const isPaused = sessionState.pausedAt !== undefined && sessionState.pausedAt !== null;
  const hasPendingSets = derived.totalRemaining > 0;

  return (
    <View style={styles.container} testID="session-active-screen">
      <Header
        title={sessionState.templateName ?? 'Sesión activa'}
        showBack
        onBack={() => {
          Alert.alert(
            'Salir de la sesión',
            'Tu progreso se guarda automáticamente. Puedes reanudar más tarde.',
            [
              { text: 'Quedarme', style: 'cancel' },
              { text: 'Salir', onPress: () => navigation.navigate('Tabs') },
            ],
          );
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Compact session chronometer */}
        <View style={styles.timerCard} testID="session-timer">
          <View style={styles.timerCompactRow}>
            <Text style={styles.timerLabel}>Tiempo total</Text>
            <Text
              style={[styles.timerValue, isPaused && styles.timerPaused]}
              testID="session-elapsed"
            >
              {formatElapsed(derived.elapsedMs)}
            </Text>
          </View>
          <Text style={styles.timerSub}>
            {isPaused ? '⏸ Pausada' : '▶ En curso'}
          </Text>
        </View>

        {/* Exercises list */}
        <Text style={styles.sectionTitle}>Ejercicios</Text>
        {derived.exercises.map((row) => (
          <ExerciseCard
            key={`${row.exerciseId}-${row.order}`}
            exerciseName={row.name}
            exerciseIndex={row.order}
            sets={row.sets}
            onCompleteSet={(setIndex, values) =>
              void handleCompleteSet(row.order, setIndex, values)
            }
            onFailSet={(setIndex) => void handleFailSet(row.order, setIndex)}
            onEditSetConfig={(setIndex, patch) =>
              void handleEditSetConfig(row.order, setIndex, patch)
            }
            onAddSet={() => void handleAddSet(row.order)}
            onRemoveSet={(setIndex) => void handleRemoveSet(row.order, setIndex)}
            disabled={isPaused || derived.restRemaining > 0}
            styles={styles}
          />
        ))}

        <View style={styles.footer}>
          <Button
            variant="secondary"
            label={isPaused ? 'Reanudar' : 'Pausar'}
            onPress={() => void handlePauseToggle()}
            testID="session-pause"
          />
          <View style={styles.gap} />
          <Button
            variant="destructive"
            label={hasPendingSets ? 'Terminar (con pendientes)' : 'Terminar sesión'}
            onPress={handleFinishWithConfirm}
            testID="session-finish"
          />
        </View>
      </ScrollView>

      {/* Non-blocking rest bottom sheet: deliberately outside ScrollView and
          not a native Modal, so exercise cards remain interactive while resting. */}
      {derived.restRemaining > 0 ? (
        <View
          style={styles.restBottomSheet}
          testID="rest-overlay"
          accessibilityLiveRegion="polite"
        >
          <View style={styles.restSheetHeader}>
            <Text style={styles.restLabel}>Descanso</Text>
            <Text style={styles.restValue} testID="rest-remaining">
              {formatRest(derived.restRemaining)}
            </Text>
          </View>
          <View style={styles.restActions}>
            <Button
              variant="secondary"
              label="+15s"
              onPress={() => void handleAddRest(15)}
              testID="rest-add-15"
            />
            <View style={styles.gap} />
            <Button
              variant="primary"
              label="Saltar descanso"
              onPress={() => void handleSkipRest()}
              testID="rest-skip"
            />
          </View>
        </View>
      ) : null}

      <Toast
        visible={toast.visible}
        message={toast.message}
        variant={toast.variant}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
        testID="session-toast"
      />
    </View>
  );
}

// ─── Sub-components & helpers ─────────────────────────────────────────────────

interface ExerciseCardProps {
  readonly exerciseName: string;
  /** 0-based exercise position (row.order) — used in engine calls. */
  readonly exerciseIndex: number;
  readonly sets: ReadonlyArray<{
    readonly index: number;
    readonly slot: number;
    readonly targetReps: number | null;
    readonly targetTime: number | null;
    readonly targetWeight: number | undefined;
    readonly restSeconds: number;
    readonly performedReps: number;
    readonly weight: number | undefined;
    readonly duration: number | undefined;
    readonly performed: 'done' | 'failed' | 'pending';
  }>;
  /** Complete one specific series (slot) with the given performed values. */
  readonly onCompleteSet: (
    setIndex: number,
    values: {
      performedReps: number;
      weight?: number;
      duration?: number;
    },
  ) => void;
  /** Mark one specific series (slot) as failed. */
  readonly onFailSet: (setIndex: number) => void;
  /** Persist a config change (reps/time/weight/rest) for one series. */
  readonly onEditSetConfig: (
    setIndex: number,
    patch: {
      targetReps?: number;
      targetTime?: number;
      targetWeight?: number;
      clearTargetWeight?: boolean;
      restSeconds?: number;
    },
  ) => void;
  readonly onAddSet: () => void;
  readonly onRemoveSet: (setIndex: number) => void;
  readonly disabled: boolean;
  readonly styles: ReturnType<typeof makeStyles>;
}

function ExerciseCard({
  exerciseName,
  exerciseIndex,
  sets,
  onCompleteSet,
  onFailSet,
  onEditSetConfig,
  onAddSet,
  onRemoveSet,
  disabled,
  styles,
}: ExerciseCardProps): React.JSX.Element {
  const { theme } = useTheme();
  // Per-series editor: identical structure to the template editor — one
  // editable row per series (reps/time · weight · rest), each persisted to
  // the engine immediately (no local state; the 1s clock tick re-renders and
  // would otherwise wipe user edits).
  const isTimeBasedExercise = sets.some((s) => s.targetTime !== null);

  return (
    <Card style={styles.exerciseCard} testID={`exercise-${exerciseIndex}`}>
      <View style={styles.exerciseCardHeader}>
        <Text style={styles.exerciseName}>{exerciseName}</Text>
        <Pressable
          onPress={onAddSet}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Añadir serie a ${exerciseName}`}
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={styles.addSetBtn}>+ Serie</Text>
        </Pressable>
      </View>

      <View style={styles.setList}>
        {sets.map((set) => {
          const slot = set.slot;
          const isPending = set.performed === 'pending';

          // ── Completed / failed rows: static summary like the editor ──
          if (!isPending) {
            const done = set.performed === 'done';
            const label =
              set.duration !== undefined
                ? `${set.duration}s`
                : `${set.performedReps} reps${set.weight !== undefined ? ` · ${set.weight}kg` : ''}`;
            return (
              <View key={slot} style={styles.setRow} testID={`set-${slot}-summary`}>
                <Text style={styles.setIndex}>Serie {set.index}</Text>
                <Text style={styles.setTarget}>{label}</Text>
                <Text style={[styles.setStatus, { color: done ? theme.colors.primary : theme.colors.danger }]}>
                  {done ? '✓' : '✗'}
                </Text>
              </View>
            );
          }

          // ── Pending series: editable row with steppers + actions ──
          const isTimeBased = set.targetTime !== null;
          return (
            <View key={slot} style={styles.seriesRow} testID={`set-${slot}-editor`}>
              <View style={styles.seriesHeader}>
                <Text style={styles.seriesIndex}>Serie {set.index}</Text>
                <Pressable
                  onPress={() => onRemoveSet(slot)}
                  disabled={disabled || sets.length === 1}
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar serie ${set.index}`}
                  hitSlop={8}
                  style={({ pressed }) => [
                    { opacity: pressed || sets.length === 1 ? 0.4 : 1 },
                  ]}
                >
                  <Text style={styles.removeSeriesBtn}>✕</Text>
                </Pressable>
              </View>

              <View style={styles.seriesSteppers}>
                {isTimeBased ? (
                  <View style={styles.editorRow}>
                    <Text style={styles.editorLabel}>Duración</Text>
                    <Stepper
                      value={set.targetTime ?? 30}
                      onChange={(v) => onEditSetConfig(slot, { targetTime: Math.max(5, v) })}
                      min={5}
                      max={600}
                      step={5}
                      unit="s"
                      label="Duración objetivo"
                      testID={`set-${slot}-time`}
                    />
                  </View>
                ) : (
                  <View style={styles.editorRow}>
                    <Text style={styles.editorLabel}>Reps</Text>
                    <Stepper
                      value={set.targetReps ?? 10}
                      onChange={(v) => onEditSetConfig(slot, { targetReps: Math.max(1, v) })}
                      min={1}
                      max={30}
                      step={1}
                      label="Repeticiones"
                      testID={`set-${slot}-reps`}
                    />
                  </View>
                )}

                {!isTimeBasedExercise && (
                  <View style={styles.editorRow}>
                    <Text style={styles.editorLabel}>Peso</Text>
                    <View style={styles.weightControls}>
                      <Pressable
                        onPress={() =>
                          onEditSetConfig(
                            slot,
                            set.targetWeight === undefined
                              ? { targetWeight: 20 }
                              : { clearTargetWeight: true },
                          )
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Peso objetivo serie ${set.index}`}
                        style={styles.weightToggle}
                      >
                        <Text style={styles.weightToggleText}>
                          {set.targetWeight === undefined ? 'Sin peso' : 'Con peso'}
                        </Text>
                      </Pressable>
                      {set.targetWeight !== undefined && (
                        <Stepper
                          value={set.targetWeight}
                          onChange={(v) => onEditSetConfig(slot, { targetWeight: Math.max(0, v) })}
                          min={0}
                          max={500}
                          step={2.5}
                          unit="kg"
                          label="Peso objetivo"
                          testID={`set-${slot}-weight`}
                        />
                      )}
                    </View>
                  </View>
                )}

                <View style={styles.editorRow}>
                  <Text style={styles.editorLabel}>Descanso</Text>
                  <Stepper
                    value={set.restSeconds}
                    onChange={(v) => onEditSetConfig(slot, { restSeconds: Math.max(0, v) })}
                    min={0}
                    max={600}
                    step={15}
                    unit="s"
                    label="Descanso"
                    testID={`set-${slot}-rest`}
                  />
                </View>
              </View>

              <View style={styles.setActions}>
                <View style={styles.actionBtnWrap}>
                  <Button
                    variant="primary"
                    label={
                      isTimeBased
                        ? `Completar (${set.targetTime ?? 0}s)`
                        : `Completar (${set.targetReps ?? 0} reps)`
                    }
                    onPress={() =>
                      onCompleteSet(
                        slot,
                        isTimeBased
                          ? {
                              performedReps: 0,
                              duration: set.targetTime ?? 30,
                            }
                          : {
                              performedReps: set.targetReps ?? 0,
                              ...(set.targetWeight !== undefined
                                ? { weight: set.targetWeight }
                                : {}),
                            },
                      )
                    }
                    disabled={disabled}
                    testID={`set-${slot}-complete`}
                  />
                </View>
                {!isTimeBased && (
                  <View style={styles.actionBtnWrap}>
                    <Button
                      variant="ghost"
                      label="Fallida"
                      onPress={() => onFailSet(slot)}
                      disabled={disabled}
                      testID={`set-${slot}-fail`}
                    />
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

// ─── Module-private helpers ─────────────────────────────────────────────────

async function loadExerciseIndex(
  session: Session,
  setExercisesById: (m: ReadonlyMap<string, Exercise>) => void,
): Promise<void> {
  try {
    const all = await repositories.exerciseRepository.getAll();
    const map = new Map<string, Exercise>();
    for (const e of all) map.set(e.id, e);
    setExercisesById(map);
  } catch {
    setExercisesById(new Map());
  }
}

function countSets(session: Session): number {
  return session.results.reduce((acc, r) => acc + r.sets.length, 0);
}

function countRemainingSets(session: Session): number {
  return session.results.reduce(
    (acc, r) => acc + r.sets.filter((s) => !s.completed).length,
    0,
  );
}

function triggerVibration(durationMs: number): void {
  if (Platform.OS === 'web') return;
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Some platforms refuse; no-op.
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing[6],
    },
    muted: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    scroll: {
      padding: theme.spacing[4],
      paddingBottom: theme.spacing[8],
      gap: theme.spacing[4],
    },
    timerCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[3],
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    timerCompactRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    timerLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      textTransform: 'uppercase',
      letterSpacing: 1.2,
    },
    timerValue: {
      ...theme.typography.numeric,
      color: theme.colors.onBg,
      fontSize: 24,
      lineHeight: 30,
      fontVariant: ['tabular-nums'],
    },
    timerPaused: {
      color: theme.colors.onBgFaint,
    },
    timerSub: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    restCard: {
      backgroundColor: theme.colors.accent,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[5],
      alignItems: 'center',
    },
    restBottomSheet: {
      position: 'absolute',
      left: theme.spacing[3],
      right: theme.spacing[3],
      bottom: theme.spacing[3],
      backgroundColor: theme.colors.accent,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[3],
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    restSheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing[2],
    },
    restLabel: {
      ...theme.typography.label,
      color: theme.colors.onAccent,
      textTransform: 'uppercase',
      letterSpacing: 1.2,
    },
    restValue: {
      ...theme.typography.display,
      color: theme.colors.onAccent,
      fontVariant: ['tabular-nums'],
      marginVertical: theme.spacing[2],
    },
    restActions: {
      flexDirection: 'row',
      alignSelf: 'stretch',
      marginTop: theme.spacing[3],
    },
    gap: {
      width: theme.spacing[3],
      height: theme.spacing[3],
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginTop: theme.spacing[2],
    },
    exerciseCard: {
      gap: theme.spacing[3],
    },
    exerciseCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    addSetBtn: {
      ...theme.typography.label,
      color: theme.colors.primary,
    },
    seriesRow: {
      gap: theme.spacing[2],
      paddingVertical: theme.spacing[2],
      borderTopWidth: 1,
      borderTopColor: theme.colors.outline,
    },
    seriesHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    seriesIndex: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    removeSeriesBtn: {
      ...theme.typography.h3,
      color: theme.colors.danger,
      lineHeight: 24,
    },
    seriesSteppers: {
      gap: theme.spacing[2],
    },
    editorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    editorLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      minWidth: 90,
    },
    weightControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    weightToggle: {
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    weightToggleText: {
      ...theme.typography.label,
      color: theme.colors.onBg,
    },
    actionBtnWrap: {
      flex: 1,
    },
    exerciseName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    setList: {
      gap: theme.spacing[2],
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    setIndex: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      minWidth: 60,
    },
    setTarget: {
      ...theme.typography.body,
      color: theme.colors.onBg,
      flex: 1,
    },
    setStatus: {
      ...theme.typography.numeric,
      fontSize: 20,
      minWidth: 24,
      textAlign: 'center',
    },
    inputs: {
      gap: theme.spacing[2],
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    inputLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      minWidth: 90,
    },
    inputValue: {
      ...theme.typography.numeric,
      color: theme.colors.onBg,
      minWidth: 56,
      textAlign: 'center',
    },
    miniBtn: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniBtnText: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      lineHeight: 28,
    },
    setActions: {
      flexDirection: 'row',
      gap: theme.spacing[2],
      marginTop: theme.spacing[2],
    },
    footer: {
      marginTop: theme.spacing[4],
      gap: theme.spacing[3],
    },
  });