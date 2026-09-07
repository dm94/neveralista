// ─── Edit template screen — P-03 ───────────────────────────────────────────────
// Pre-poblado desde el repository. Cada ejercicio se hidrata desde su
// `sets: SetConfig[]` (único formato válido; otro formato es dato corrupto y
// se sustituye por una serie por defecto al hidratar).
// "Guardar cambios" → persiste. "Borrar plantilla" → P-05 (BottomSheet).
// Back → descarta cambios, vuelve.

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RouteProp } from '@react-navigation/native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import {
  BottomSheet,
  Button,
  Header,
  TextInput,
  Toast,
} from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { WorkoutTemplate, TemplateExercise } from '../../domain/types';
import { DEFAULT_EXERCISES } from '../../domain/catalog';
import {
  ExerciseRow,
  NoExercisesPlaceholder,
  DeleteTemplateSheet,
} from '../templates/TemplateForm';
import {
  duplicateNameExists,
  updateTemplate,
  deleteTemplate,
  toLocalSets,
  makeDefaultLocalSet,
} from '../templates/templateHelpers';
import type { LocalExercise } from '../templates/templateHelpers';
import {
  addLocalSeries,
  removeLocalSeriesAt,
  updateLocalSeriesTarget,
  updateLocalSeriesRest,
  updateLocalSeriesWeight,
} from '../templates/templateHelpers';

type Nav = StackNavigationProp<RootStackParamList, 'EditTemplate'>;
type Route = RouteProp<RootStackParamList, 'EditTemplate'>;

// Build LocalExercise from TemplateExercise + catalog name.
// `sets` is the only valid storage format: an empty array is treated as
// corrupted data and reset to a single default series (no legacy migration).
function toLocalExercise(te: TemplateExercise): LocalExercise {
  const catalog = DEFAULT_EXERCISES.find((e) => e.id === te.exerciseId);
  const name = catalog?.name ?? te.exerciseId;
  const sets = te.sets.length > 0 ? toLocalSets(te.sets) : [makeDefaultLocalSet()];
  return {
    exerciseId: te.exerciseId,
    exerciseName: name,
    sets,
  };
}

export function EditTemplateScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const templateId = route.params.templateId;

  const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [exercises, setExercises] = useState<LocalExercise[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('error');

  // Load template on mount
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const t = await repositories.workoutTemplateRepository.getById(templateId);
        if (!cancelled) {
          if (t) {
            setTemplate(t);
            setName(t.name);
            setExercises(t.exercises.map(toLocalExercise));
          } else {
            // Template not found — go back
            navigation.goBack();
          }
        }
      } catch {
        if (!cancelled) {
          setToastMsg('Error al cargar la plantilla');
          setToastVariant('error');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [templateId, navigation]);

  const handleAddExercise = () => {
    navigation.navigate('ExercisePicker');
  };

  const handleRemoveExercise = (exerciseId: string) => {
    setExercises((prev) => prev.filter((e) => e.exerciseId !== exerciseId));
  };

  const handleAddSeries = (exerciseId: string) => {
    setExercises((prev) =>
      prev.map((e) => (e.exerciseId === exerciseId ? addLocalSeries(e) : e)),
    );
  };

  const handleRemoveSeries = (exerciseId: string, seriesIndex: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exerciseId === exerciseId ? removeLocalSeriesAt(e, seriesIndex) : e,
      ),
    );
  };

  const handleRepsChange = (exerciseId: string, seriesIndex: number, reps: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exerciseId === exerciseId
          ? updateLocalSeriesTarget(e, seriesIndex, { targetReps: reps })
          : e,
      ),
    );
  };

  const handleTimeChange = (exerciseId: string, seriesIndex: number, time: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exerciseId === exerciseId
          ? updateLocalSeriesTarget(e, seriesIndex, { targetTime: time })
          : e,
      ),
    );
  };

  const handleWeightChange = (exerciseId: string, seriesIndex: number, weight: number | null) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exerciseId === exerciseId
          ? updateLocalSeriesWeight(e, seriesIndex, weight)
          : e,
      ),
    );
  };

  const handleRestChange = (exerciseId: string, seriesIndex: number, restSeconds: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exerciseId === exerciseId
          ? updateLocalSeriesRest(e, seriesIndex, restSeconds)
          : e,
      ),
    );
  };

  const handleSave = async () => {
    if (!template) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('El nombre es obligatorio');
      return;
    }
    setNameError('');

    setIsSaving(true);
    try {
      const all = await repositories.workoutTemplateRepository.getAll();
      if (duplicateNameExists(trimmed, all, template.id)) {
        setNameError('Ya existe una plantilla con ese nombre');
        setIsSaving(false);
        return;
      }

      const edited = updateTemplate(template, {
        name: trimmed,
        exercises: exercises.map((e) => ({
          exerciseId: e.exerciseId,
          sets: e.sets,
        })),
      });

      await repositories.workoutTemplateRepository.update(edited);
      navigation.goBack();
    } catch {
      setToastMsg('Error al guardar los cambios');
      setToastVariant('error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!template) return;
    setShowDeleteSheet(false);
    try {
      await deleteTemplate(repositories.workoutTemplateRepository, template.id);
      navigation.navigate('Tabs');
    } catch {
      setToastMsg('Error al borrar la plantilla');
      setToastVariant('error');
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Editar plantilla" showBack onBack={handleBack} />
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Cargando…</Text>
        </View>
      </View>
    );
  }

  if (!template) {
    return (
      <View style={styles.container}>
        <Header title="Editar plantilla" showBack onBack={handleBack} />
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Plantilla no encontrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        title="Editar plantilla"
        showBack
        onBack={handleBack}
        testID="edit-template-header"
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TextInput
          label="Nombre de la plantilla"
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (nameError) setNameError('');
          }}
          error={nameError}
          testID="edit-template-name-input"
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
                  testID={`edit-exercise-${ex.exerciseId}`}
                />
              ))}

              <Button
                variant="ghost"
                label="+ Añadir ejercicio"
                onPress={handleAddExercise}
                testID="edit-add-exercise-btn"
              />
            </>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <View style={styles.footerBtnWrap}>
            <Button
              variant="destructive"
              label="Borrar plantilla"
              onPress={() => setShowDeleteSheet(true)}
              testID="delete-template-btn"
            />
          </View>
          <View style={styles.footerBtnWrap}>
            <Button
              variant="primary"
              label="Guardar cambios"
              onPress={handleSave}
              loading={isSaving}
              disabled={isSaving}
              testID="save-changes-btn"
            />
          </View>
        </View>
      </View>

      <BottomSheet
        visible={showDeleteSheet}
        onClose={() => setShowDeleteSheet(false)}
        title="¿Borrar plantilla?"
        testID="delete-template-sheet"
      >
        <DeleteTemplateSheet
          visible={showDeleteSheet}
          onClose={() => setShowDeleteSheet(false)}
          onConfirm={handleDeleteConfirm}
          templateName={name}
        />
      </BottomSheet>

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="edit-template-toast"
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
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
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
    footerRow: {
      flexDirection: 'row',
      gap: theme.spacing[3],
    },
    footerBtnWrap: {
      flex: 1,
    },
  });
