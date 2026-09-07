// ─── Create template screen — P-02 ───────────────────────────────────────────
// Alta de nueva plantilla: nombre + lista de ejercicios con per-series editor.
// "+ Añadir ejercicio" → ExercisePicker. "Guardar" → persiste y vuelve.
//
// El ejercicio elegido en P-04 se recibe a través del bus (pickeeBus) en
// lugar de como navigation param, para no contaminar el RootStackParamList con
// un tipo de UI efímero.

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button, Header, TextInput, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import { createTemplate, duplicateNameExists } from '../templates/templateHelpers';
import type { LocalExercise } from '../templates/templateHelpers';
import {
  addLocalSeries,
  removeLocalSeriesAt,
  updateLocalSeriesTarget,
  updateLocalSeriesRest,
  updateLocalSeriesWeight,
} from '../templates/templateHelpers';
import {
  ExerciseRow,
  NoExercisesPlaceholder,
} from '../templates/TemplateForm';
import { subscribePickedExercise } from '../templates/pickeeBus';

type Nav = StackNavigationProp<RootStackParamList, 'CreateTemplate'>;

export function CreateTemplateScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [exercises, setExercises] = useState<ReadonlyArray<LocalExercise>>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Listen for picked exercises from ExercisePicker
  useEffect(() => {
    return subscribePickedExercise((ex) => {
      setExercises((prev) =>
        prev.some((e) => e.exerciseId === ex.exerciseId) ? prev : [...prev, ex],
      );
    });
  }, []);

  const handleAddExercise = () => {
    navigation.navigate('ExercisePicker');
  };

  const handleRemoveExercise = (exerciseId: string) => {
    setExercises((prev) => prev.filter((e) => e.exerciseId !== exerciseId));
  };

  const handleAddSeries = (exerciseId: string) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return addLocalSeries(e);
      }),
    );
  };

  const handleRemoveSeries = (exerciseId: string, seriesIndex: number) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return removeLocalSeriesAt(e, seriesIndex);
      }),
    );
  };

  const handleRepsChange = (exerciseId: string, seriesIndex: number, reps: number) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return updateLocalSeriesTarget(e, seriesIndex, { targetReps: reps });
      }),
    );
  };

  const handleTimeChange = (exerciseId: string, seriesIndex: number, time: number) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return updateLocalSeriesTarget(e, seriesIndex, { targetTime: time });
      }),
    );
  };

  const handleWeightChange = (exerciseId: string, seriesIndex: number, weight: number | null) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return updateLocalSeriesWeight(e, seriesIndex, weight);
      }),
    );
  };

  const handleRestChange = (exerciseId: string, seriesIndex: number, restSeconds: number) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.exerciseId !== exerciseId) return e;
        return updateLocalSeriesRest(e, seriesIndex, restSeconds);
      }),
    );
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('El nombre es obligatorio');
      return;
    }
    setNameError('');
    setIsSaving(true);
    try {
      const all = await repositories.workoutTemplateRepository.getAll();
      if (duplicateNameExists(trimmed, all)) {
        setNameError('Ya existe una plantilla con ese nombre');
        setIsSaving(false);
        return;
      }
      const template = createTemplate({
        name: trimmed,
        exercises: exercises.map((e) => ({
          exerciseId: e.exerciseId,
          sets: e.sets,
        })),
      });
      await repositories.workoutTemplateRepository.save(template);
      navigation.goBack();
    } catch {
      setToastMsg('Error al guardar la plantilla');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Header
        title="Nueva plantilla"
        showBack
        onBack={handleBack}
        testID="create-template-header"
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextInput
          label="Nombre de la plantilla"
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (nameError) setNameError('');
          }}
          placeholder="Ej. Empuje, Pierna, Full body…"
          error={nameError}
          testID="template-name-input"
        />

        <View style={styles.exercisesSection}>
          <Text style={styles.sectionLabel}>Ejercicios</Text>

          {exercises.length === 0 ? (
            <NoExercisesPlaceholder onAddPress={handleAddExercise} />
          ) : (
            <>
              {exercises.map((ex) => (
                <ExerciseRow
                  key={ex.exerciseId}
                  exercise={ex}
                  onRemove={() => handleRemoveExercise(ex.exerciseId)}
                  onAddSeries={() => handleAddSeries(ex.exerciseId)}
                  onRemoveSeries={(idx) => handleRemoveSeries(ex.exerciseId, idx)}
                  onRepsChange={(idx, v) => handleRepsChange(ex.exerciseId, idx, v)}
                  onTimeChange={(idx, v) => handleTimeChange(ex.exerciseId, idx, v)}
                  onWeightChange={(idx, w) => handleWeightChange(ex.exerciseId, idx, w)}
                  onRestChange={(idx, v) => handleRestChange(ex.exerciseId, idx, v)}
                  testID={`exercise-${ex.exerciseId}`}
                />
              ))}
              <Button
                variant="ghost"
                label="+ Añadir ejercicio"
                onPress={handleAddExercise}
                testID="add-exercise-btn"
              />
            </>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          variant="primary"
          label="Guardar plantilla"
          onPress={() => void handleSave()}
          loading={isSaving}
          disabled={isSaving}
          testID="save-template-btn"
        />
      </View>

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant="error"
        onDismiss={() => setToastMsg('')}
        testID="create-template-toast"
      />
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    content: {
      padding: theme.spacing[4],
      gap: theme.spacing[4],
    },
    exercisesSection: {
      gap: theme.spacing[3],
    },
    sectionLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    footer: {
      padding: theme.spacing[4],
      paddingBottom: theme.spacing[6],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outline,
    },
  });
