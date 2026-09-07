// ─── Session detail screen — H-02 ─────────────────────────────────────────────
// Detalle completo de una sesión del historial. Lista de ejercicios con sus
// series (objetivo vs realizado, peso, ✓/✗), volumen por ejercicio, volumen
// total y duración. Botón de borrar sesión en footer (BottomSheet confirma).

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Exercise, ExerciseResult, PerformedSet, Session } from '../../domain/types';
import { calculateSessionVolume } from '../../domain/volume';
import { formatSessionDate } from '../stats/statsHelpers';

type Nav = StackNavigationProp<RootStackParamList, 'SessionDetail'>;
type Route = RouteProp<RootStackParamList, 'SessionDetail'>;

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number): string => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** One line per set: "1  60.0 kg × 8 reps ✓" / "2  … × 0 reps ✕ fallada". */
function formatSetLine(set: PerformedSet, index: number, unit: 'kg' | 'lb'): string {
  if (set.duration !== undefined) {
    return `${index}  ${set.duration}s ${set.completed ? '✓' : '✕'}`;
  }
  const weight = set.weight !== undefined ? `${set.weight} ${unit}` : 'peso —';
  const reps = `${set.performedReps} reps`;
  const marker = !set.completed ? ' ✕ fallada' : ' ✓';
  return `${index}  ${weight} × ${reps}${marker}`;
}

export function SessionDetailScreen(): React.JSX.Element {
  const { theme, preferences } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const sessionId = route.params.sessionId;
  const unit = preferences.weightUnit;

  const [session, setSession] = useState<Session | null>(null);
  const [exercisesById, setExercisesById] = useState<ReadonlyMap<string, Exercise>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('success');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const s = await repositories.sessionRepository.getById(sessionId);
        if (cancelled) return;
        if (!s || s.endedAt === undefined || s.endedAt === null) {
          setToastMsg('Sesión no encontrada');
          setToastVariant('error');
          setIsLoading(false);
          return;
        }
        setSession(s);

        // Look up the catalog names for the exercises used in this session.
        const catalog = await repositories.exerciseRepository.getAll();
        if (cancelled) return;
        const map = new Map<string, Exercise>();
        for (const ex of catalog) map.set(ex.id, ex);
        setExercisesById(map);
        setIsLoading(false);
      } catch {
        if (!cancelled) {
          setToastMsg('Error al cargar la sesión');
          setToastVariant('error');
          setIsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!session) return;
    setIsDeleting(true);
    try {
      await repositories.sessionRepository.delete(session.id);
      setShowDeleteSheet(false);
      setToastMsg('Sesión borrada');
      setToastVariant('success');
      // Pop back to the list once the delete is durable.
      setTimeout(() => navigation.goBack(), 350);
    } catch {
      setToastMsg('Error al borrar la sesión');
      setToastVariant('error');
    } finally {
      setIsDeleting(false);
    }
  }, [session, navigation]);

  const resolveExerciseName = (result: ExerciseResult): string => {
    const found = exercisesById.get(result.exerciseId);
    if (found) return found.name;
    return result.exerciseId;
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Sesión" showBack onBack={handleBack} />
        <View style={styles.center}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.container}>
        <Header title="Sesión" showBack onBack={handleBack} />
        <View style={styles.center}>
          <Text style={styles.muted}>Sesión no encontrada</Text>
        </View>
        <Toast
          visible={toastMsg !== ''}
          message={toastMsg}
          variant={toastVariant}
          onDismiss={() => setToastMsg('')}
        />
      </View>
    );
  }

  const sessionVolume = calculateSessionVolume(session);
  const durationMs =
    session.endedAt !== undefined && session.endedAt !== null
      ? Math.max(0, session.endedAt - session.startedAt)
      : 0;
  // Render exercises in template order.
  const orderedResults = [...session.results].sort((a, b) => a.order - b.order);

  return (
    <View style={styles.container} testID="session-detail-screen">
      <Header
        title={`Sesión · ${formatSessionDate(session.startedAt)}`}
        showBack
        onBack={handleBack}
        testID="session-detail-header"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>{session.templateName ?? 'Sesión libre'}</Text>
          <Text style={styles.summaryMeta}>
            {formatDuration(durationMs)} · Vol: {sessionVolume.total} {unit}
            {sessionVolume.hasNonCalculableSets ? '  (parcial)' : ''}
          </Text>
        </View>

        {orderedResults.map((result) => {
          const entry = sessionVolume.byExercise.find((b) => b.exerciseId === result.exerciseId);
          const vol = entry?.summary.total ?? 0;
          return (
            <Card
              key={`${result.exerciseId}-${result.order}`}
              style={styles.exerciseCard}
              testID={`detail-exercise-${result.exerciseId}`}
            >
              <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseName} numberOfLines={1}>
                  {resolveExerciseName(result)}
                </Text>
                <Text style={styles.exerciseVol}>
                  {vol} {unit}
                </Text>
              </View>
              {result.sets.length === 0 ? (
                <Text style={styles.emptySets}>Sin series registradas</Text>
              ) : (
                result.sets.map((set, idx) => (
                  <Text key={idx} style={styles.setLine}>
                    {formatSetLine(set, idx + 1, unit)}
                  </Text>
                ))
              )}
            </Card>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.deleteLink, { opacity: pressed ? 0.6 : 1 }]}
          onPress={() => setShowDeleteSheet(true)}
          accessibilityRole="button"
          accessibilityLabel="Borrar sesión"
          testID="session-detail-delete"
        >
          <Text style={styles.deleteLinkText}>Eliminar sesión</Text>
        </Pressable>
      </View>

      <BottomSheet
        visible={showDeleteSheet}
        onClose={() => setShowDeleteSheet(false)}
        title="¿Borrar sesión?"
        testID="session-detail-delete-sheet"
      >
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>
            Se borrará la sesión "{session.templateName ?? 'libre'}" del {formatSessionDate(session.startedAt)}.
            Esta acción no se puede deshacer.
          </Text>
          <View style={styles.sheetActions}>
            <View style={styles.sheetActionWrap}>
              <Button
                variant="secondary"
                label="Cancelar"
                onPress={() => setShowDeleteSheet(false)}
                testID="session-detail-delete-cancel"
              />
            </View>
            <View style={styles.sheetActionWrap}>
              <Button
                variant="destructive"
                label="Borrar"
                onPress={() => void handleDeleteConfirm()}
                loading={isDeleting}
                disabled={isDeleting}
                testID="session-detail-delete-confirm"
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="session-detail-toast"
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
    content: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    summary: {
      gap: theme.spacing[1],
      marginBottom: theme.spacing[2],
    },
    summaryTitle: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
    },
    summaryMeta: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    exerciseCard: {
      paddingVertical: theme.spacing[3],
      gap: theme.spacing[2],
    },
    exerciseHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    exerciseName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
      flex: 1,
    },
    exerciseVol: {
      ...theme.typography.bodyStrong,
      color: theme.colors.primary,
      marginLeft: theme.spacing[2],
    },
    setLine: {
      ...theme.typography.body,
      color: theme.colors.onBg,
      fontVariant: ['tabular-nums'],
    },
    emptySets: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
    footer: {
      padding: theme.spacing[4],
      paddingBottom: theme.spacing[6],
      alignItems: 'center',
    },
    deleteLink: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing[4],
    },
    deleteLinkText: {
      ...theme.typography.bodyStrong,
      color: theme.colors.danger,
    },
    sheetBody: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    sheetText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    sheetActions: {
      flexDirection: 'row',
      gap: theme.spacing[3],
      marginTop: theme.spacing[2],
    },
    sheetActionWrap: {
      flex: 1,
    },
  });
