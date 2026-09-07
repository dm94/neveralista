// ─── Create / Edit template form (shared form state + per-series editor) ──────
// Used by both CreateTemplateScreen (P-02) and EditTemplateScreen (P-03).
// Extracted to a separate file to avoid duplication while keeping each screen
// a simple export function as required.
//
// Per-series model: each exercise row renders its series with per-series
// steppers (reps / time, weight, rest) and add/remove series actions.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button, Card, Stepper } from '../components';
import type { LocalExercise, LocalSet } from './templateHelpers';

export type { LocalExercise, LocalSet };

// ─── Row for one series inside an exercise card ───────────────────────────────

export function SeriesRow({
  exerciseId,
  set,
  index,
  isOnlySeries,
  onRepsChange,
  onTimeChange,
  onWeightChange,
  onRestChange,
  onRemove,
  testID,
}: {
  exerciseId: string;
  set: LocalSet;
  index: number;
  isOnlySeries: boolean;
  onRepsChange: (v: number) => void;
  onTimeChange: (v: number) => void;
  onWeightChange: (w: number | null) => void;
  onRestChange: (v: number) => void;
  onRemove: () => void;
  testID?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const isTimeBased = set.time !== null;

  return (
    <View style={styles.seriesRow}>
      <View style={styles.seriesHeader}>
        <Text style={styles.seriesIndex}>Serie {index + 1}</Text>
        <Pressable
          onPress={onRemove}
          disabled={isOnlySeries}
          accessibilityRole="button"
          accessibilityLabel={`Quitar serie ${index + 1} de ${exerciseId}`}
          accessibilityState={{ disabled: isOnlySeries }}
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed || isOnlySeries ? 0.4 : 1 }]}
        >
          <Text style={styles.removeSeriesBtn}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.seriesSteppers}>
        {isTimeBased ? (
          <View style={styles.stepperGroup}>
            <Text style={styles.stepperLabel}>Duración</Text>
            <Stepper
              value={set.time ?? 30}
              onChange={(v) => onTimeChange(Math.max(5, v))}
              min={5}
              max={600}
              step={5}
              unit="s"
              label="Duración objetivo"
              {...(testID !== undefined ? { testID: `${testID}-time` } : {})}
            />
          </View>
        ) : (
          <View style={styles.stepperGroup}>
            <Text style={styles.stepperLabel}>Reps</Text>
            <Stepper
              value={set.reps ?? 10}
              onChange={(v) => onRepsChange(Math.max(1, v))}
              min={1}
              max={30}
              step={1}
              label="Repeticiones"
              {...(testID !== undefined ? { testID: `${testID}-reps` } : {})}
            />
          </View>
        )}
        <View style={styles.stepperGroup}>
          <Text style={styles.stepperLabel}>Peso</Text>
          <View style={styles.weightControls}>
            <Pressable
              onPress={() => onWeightChange(set.weight === null ? 20 : null)}
              accessibilityRole="button"
              accessibilityLabel={`Peso objetivo serie ${index + 1}: ${set.weight === null ? 'desactivar' : 'activar'}`}
              style={styles.weightToggle}
            >
              <Text style={styles.weightToggleText}>{set.weight === null ? 'Sin peso' : 'Con peso'}</Text>
            </Pressable>
            {set.weight !== null ? (
              <Stepper
                value={set.weight}
                onChange={(v) => onWeightChange(Math.max(0, v))}
                min={0}
                max={500}
                step={2.5}
                unit="kg"
                label="Peso objetivo"
                {...(testID !== undefined ? { testID: `${testID}-weight` } : {})}
              />
            ) : null}
          </View>
        </View>
        <View style={styles.stepperGroup}>
          <Text style={styles.stepperLabel}>Descanso</Text>
          <Stepper
            value={set.restSeconds}
            onChange={onRestChange}
            min={0}
            max={600}
            step={15}
            unit="s"
            label="Descanso"
            {...(testID !== undefined ? { testID: `${testID}-rest` } : {})}
          />
        </View>
      </View>
    </View>
  );
}

// ─── Row for one exercise in the editor (card with its series) ────────────────

export function ExerciseRow({
  exercise,
  onRemove,
  onAddSeries,
  onRemoveSeries,
  onRepsChange,
  onTimeChange,
  onWeightChange,
  onRestChange,
  testID,
}: {
  exercise: LocalExercise;
  onRemove: () => void;
  onAddSeries: () => void;
  onRemoveSeries: (seriesIndex: number) => void;
  onRepsChange: (seriesIndex: number, v: number) => void;
  onTimeChange: (seriesIndex: number, v: number) => void;
  onWeightChange: (seriesIndex: number, w: number | null) => void;
  onRestChange: (seriesIndex: number, v: number) => void;
  testID?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <Card style={styles.exerciseRow}>
      <View style={styles.exerciseHeader}>
        <Text style={styles.exerciseName} numberOfLines={1}>
          {exercise.exerciseName}
        </Text>
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${exercise.exerciseName}`}
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={styles.removeBtn}>✕</Text>
        </Pressable>
      </View>

      {exercise.sets.map((set, idx) => (
        <SeriesRow
          key={idx}
          exerciseId={exercise.exerciseId}
          set={set}
          index={idx}
          isOnlySeries={exercise.sets.length === 1}
          onRepsChange={(v) => onRepsChange(idx, v)}
          onTimeChange={(v) => onTimeChange(idx, v)}
          onWeightChange={(w) => onWeightChange(idx, w)}
          onRestChange={(v) => onRestChange(idx, v)}
          onRemove={() => onRemoveSeries(idx)}
          {...(testID !== undefined ? { testID: `${testID}-set-${idx}` } : {})}
        />
      ))}

      <View style={styles.addSeriesWrap}>
        <Button
          variant="ghost"
          label="+ Añadir serie"
          onPress={onAddSeries}
          {...(testID !== undefined ? { testID: `${testID}-add-series` } : {})}
          accessibilityLabel={`Añadir serie a ${exercise.exerciseName}`}
        />
      </View>
    </Card>
  );
}

// ─── Stepper presets for quick rest selection ──────────────────────────────────

const REST_PRESETS = [30, 60, 90, 120, 180] as const;

export function RestPresets({
  value,
  onSelect,
}: {
  value: number;
  onSelect: (v: number) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.presets}>
      {REST_PRESETS.map((preset) => (
        <Pressable
          key={preset}
          onPress={() => onSelect(preset)}
          accessibilityRole="button"
          accessibilityLabel={`Descanso ${preset} segundos`}
          accessibilityState={{ selected: value === preset }}
          style={({ pressed }) => [
            styles.presetBtn,
            {
              backgroundColor:
                value === preset ? theme.colors.primarySoft : 'transparent',
              borderColor:
                value === preset ? theme.colors.primarySoft : theme.colors.outline,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.presetText,
              {
                color:
                  value === preset
                    ? theme.colors.onPrimarySoft
                    : theme.colors.onBg,
              },
            ]}
          >
            {preset}s
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ─── Empty exercises placeholder ────────────────────────────────────────────────

export function NoExercisesPlaceholder({
  onAddPress,
}: {
  onAddPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.noExercises}>
      <Text style={styles.noExercisesText}>Añade tu primer ejercicio</Text>
      <Button
        variant="ghost"
        label="+ Añadir ejercicio"
        onPress={onAddPress}
        testID="add-first-exercise"
      />
    </View>
  );
}

// ─── Delete confirmation bottom sheet (P-05) ──────────────────────────────────

export function DeleteTemplateSheet({
  visible: _visible,
  onClose,
  onConfirm,
  templateName,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  templateName: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.deleteSheet}>
      <Text style={styles.deleteTitle}>¿Borrar "{templateName}"?</Text>
      <Text style={styles.deleteBody}>
        Esta acción no se puede deshacer. La plantilla y su historial se perderán.
      </Text>
      <View style={styles.deleteActions}>
        <View style={styles.deleteActionWrap}>
          <Button variant="secondary" label="Cancelar" onPress={onClose} testID="delete-cancel" />
        </View>
        <View style={styles.deleteActionWrap}>
          <Button
            variant="destructive"
            label="Borrar"
            onPress={onConfirm}
            testID="delete-confirm"
          />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    exerciseRow: {
      paddingVertical: theme.spacing[3],
      paddingHorizontal: theme.spacing[3],
    },
    exerciseHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing[2],
    },
    exerciseName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
      flex: 1,
    },
    removeBtn: {
      fontSize: 18,
      color: theme.colors.danger,
      paddingHorizontal: theme.spacing[2],
      minWidth: 44,
      minHeight: 44,
      textAlign: 'center',
      lineHeight: 44,
    },
    seriesRow: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outline,
      paddingTop: theme.spacing[2],
      marginTop: theme.spacing[1],
      gap: theme.spacing[2],
    },
    seriesHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    seriesIndex: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    removeSeriesBtn: {
      fontSize: 16,
      color: theme.colors.danger,
      minWidth: 44,
      minHeight: 44,
      textAlign: 'center',
      lineHeight: 44,
    },
    seriesSteppers: {
      gap: theme.spacing[3],
    },
    stepperGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    stepperLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      minWidth: 64,
    },
    weightControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    weightToggle: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      paddingHorizontal: theme.spacing[2],
      minHeight: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weightToggleText: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    addSeriesWrap: {
      marginTop: theme.spacing[2],
      alignItems: 'center',
    },
    presets: {
      flexDirection: 'row',
      gap: theme.spacing[2],
      flexWrap: 'wrap',
    },
    presetBtn: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[1],
      minHeight: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetText: {
      ...theme.typography.label,
    },
    noExercises: {
      alignItems: 'center',
      paddingVertical: theme.spacing[8],
      gap: theme.spacing[4],
    },
    noExercisesText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    deleteSheet: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    deleteTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    deleteBody: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    deleteActions: {
      flexDirection: 'row',
      gap: theme.spacing[3],
      marginTop: theme.spacing[2],
    },
    deleteActionWrap: {
      flex: 1,
    },
  });
