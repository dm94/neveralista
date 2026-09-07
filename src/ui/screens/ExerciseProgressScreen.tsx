// ─── Exercise progression screen — E-02 ───────────────────────────────────────
// Selector de ejercicio (catálogo + ejercicios usados) y, para el elegido,
// lista ASCENDENTE de sesiones con fecha, mejor peso y volumen. Las series no
// comparables (tiempo o sin peso) las descarta domain/progression.ts; si no
// queda nada, mostramos EmptyState accionable.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, EmptyState, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Exercise, Session } from '../../domain/types';
import { DEFAULT_EXERCISES } from '../../domain/catalog';
import {
  buildProgression,
  collectExerciseIds,
  formatSessionDate,
  pickBestSet,
} from '../stats/statsHelpers';

type Nav = StackNavigationProp<RootStackParamList, 'ExerciseProgress'>;
type Route = RouteProp<RootStackParamList, 'ExerciseProgress'>;

export function ExerciseProgressScreen(): React.JSX.Element {
  const { theme, preferences } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const initialExerciseId = route.params.exerciseId;
  const unit = preferences.weightUnit;

  const [sessions, setSessions] = useState<readonly Session[]>([]);
  const [catalog, setCatalog] = useState<ReadonlyMap<string, Exercise>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(initialExerciseId);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('error');

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [history, all] = await Promise.all([
        repositories.sessionRepository.getHistory(),
        repositories.exerciseRepository.getAll(),
      ]);
      setSessions(history);
      const map = new Map<string, Exercise>();
      for (const ex of all) map.set(ex.id, ex);
      setCatalog(map);
    } catch {
      setToastMsg('No se pudo cargar la progresión');
      setToastVariant('error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const catalogIds = useMemo(() => DEFAULT_EXERCISES.map((e) => e.id), []);
  const exerciseIds = useMemo(
    () => collectExerciseIds(sessions, catalogIds),
    [sessions, catalogIds],
  );

  const resolveName = (exerciseId: string): string => {
    const fromRepo = catalog.get(exerciseId);
    if (fromRepo) return fromRepo.name;
    const fromDefault = DEFAULT_EXERCISES.find((e) => e.id === exerciseId);
    return fromDefault?.name ?? exerciseId;
  };

  // Always order: selected first, then the rest in stable order.
  const orderedExerciseIds = useMemo(() => {
    if (selectedId === '' || !exerciseIds.includes(selectedId)) return exerciseIds;
    return [selectedId, ...exerciseIds.filter((id) => id !== selectedId)];
  }, [exerciseIds, selectedId]);

  // Build progression through the domain (handles sorting + filtering of
  // non-comparable sessions).
  const progression = useMemo(
    () => (selectedId !== '' ? buildProgression(sessions, selectedId) : null),
    [sessions, selectedId],
  );

  // Map sessionId → Session (for picking the "best set" per session).
  const sessionById = useMemo(() => {
    const m = new Map<string, Session>();
    for (const s of sessions) m.set(s.id, s);
    return m;
  }, [sessions]);

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Progresión" showBack onBack={handleBack} />
        <View style={styles.center}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container} testID="exercise-progress-screen">
      <Header
        title={selectedId !== '' ? resolveName(selectedId) : 'Progresión'}
        showBack
        onBack={handleBack}
        testID="exercise-progress-header"
      />

      {/* Exercise selector (scroll horizontal of chips) */}
      <View style={styles.selectorSection}>
        <Text style={styles.selectorLabel}>Ejercicio</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.selectorRow}
        >
          {orderedExerciseIds.map((id) => {
            const isSelected = id === selectedId;
            return (
              <Pressable
                key={id}
                onPress={() => setSelectedId(id)}
                accessibilityRole="button"
                accessibilityLabel={resolveName(id)}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.selectorChip,
                  {
                    backgroundColor: isSelected ? theme.colors.primarySoft : theme.colors.surface,
                    borderColor: isSelected ? theme.colors.primarySoft : theme.colors.outline,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                testID={`exercise-progress-chip-${id}`}
              >
                <Text
                  style={[
                    styles.selectorChipText,
                    { color: isSelected ? theme.colors.onPrimarySoft : theme.colors.onBg },
                  ]}
                  numberOfLines={1}
                >
                  {resolveName(id)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {progression === null || progression.entries.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyContainer}>
          <EmptyState
            icon="🧮"
            title="Sin registros comparables"
            message="Este ejercicio no tiene sesiones con peso y repeticiones. Empieza a registrarlo para ver tu progresión."
            testID="exercise-progress-empty"
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.entriesList}>
          <Text style={styles.entriesHeader}>
            {progression.entries.length} sesión{progression.entries.length === 1 ? '' : 'es'}
          </Text>
          {progression.entries.map((entry) => {
            const session = sessionById.get(entry.sessionId);
            const result = session?.results.find((r) => r.exerciseId === selectedId);
            const best = result ? pickBestSet(result.sets) : null;
            const bestWeight = best?.weight;
            const bestReps = best?.performedReps;
            return (
              <Card
                key={entry.sessionId}
                style={styles.entryCard}
                testID={`exercise-progress-entry-${entry.sessionId}`}
              >
                <View style={styles.entryHeader}>
                  <Text style={styles.entryDate}>{formatSessionDate(entry.date)}</Text>
                  <Text style={styles.entryVolume}>{entry.totalVolume} {unit}</Text>
                </View>
                {best !== null && bestWeight !== undefined ? (
                  <Text style={styles.entryBest}>
                    Mejor serie: {bestWeight} {unit} × {bestReps} reps
                  </Text>
                ) : (
                  <Text style={styles.entryBest}>Sin mejor serie</Text>
                )}
                <Text style={styles.entryMeta}>
                  {entry.setCount} serie{entry.setCount === 1 ? '' : 's'} calculable{entry.setCount === 1 ? '' : 's'}
                </Text>
              </Card>
            );
          })}
        </ScrollView>
      )}

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="exercise-progress-toast"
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
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    muted: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    selectorSection: {
      paddingVertical: theme.spacing[3],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outline,
    },
    selectorLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      paddingHorizontal: theme.spacing[4],
      marginBottom: theme.spacing[2],
    },
    selectorRow: {
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[2],
    },
    selectorChip: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[2],
      maxWidth: 200,
      minHeight: 36,
      justifyContent: 'center',
    },
    selectorChipText: {
      ...theme.typography.label,
    },
    emptyContainer: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    entriesList: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    entriesHeader: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    entryCard: {
      paddingVertical: theme.spacing[3],
      gap: theme.spacing[1],
    },
    entryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    entryDate: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    entryVolume: {
      ...theme.typography.bodyStrong,
      color: theme.colors.primary,
    },
    entryBest: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    entryMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
  });
