// ─── Stats screen — E-01 ─────────────────────────────────────────────────────
// Resumen global: volumen semanal (últimas 4 semanas, barras de View proporcionales),
// total sesiones, total volumen. Selector de ejercicio → E-02 (progresión).
// EmptyState accionable si no hay volumen.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, EmptyState, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Session } from '../../domain/types';
import { DEFAULT_EXERCISES } from '../../domain/catalog';
import {
  aggregateWeeklyVolume,
  collectExerciseIds,
  countCompletedSessions,
  hasVolumeData,
  pickBestSet,
  totalVolume,
} from '../stats/statsHelpers';

type Nav = StackNavigationProp<RootStackParamList, 'Tabs'>;

/** Bar heights are proportional to the max volume in the window. */
const BAR_HEIGHT_PX = 80;

function VolumeBar({
  volume,
  maxVolume,
  label,
  unit: _unit,
}: {
  volume: number;
  maxVolume: number;
  label: string;
  unit: 'kg' | 'lb';
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const fillHeight = maxVolume > 0 ? Math.max(4, (volume / maxVolume) * BAR_HEIGHT_PX) : 0;

  return (
    <View style={styles.barContainer}>
      <Text style={styles.barValue}>{volume > 0 ? volume.toFixed(0) : ''}</Text>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            { height: fillHeight },
          ]}
        />
      </View>
      <Text style={styles.barLabel}>{label}</Text>
    </View>
  );
}

/** Summary card: one metric. */
function MetricCard({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  return (
    <Card style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>
        {value}
        {unit !== undefined ? <Text style={styles.metricUnit}> {unit}</Text> : null}
      </Text>
    </Card>
  );
}

export function StatsScreen(): React.JSX.Element {
  const { theme, preferences } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const unit = preferences.weightUnit;

  const [sessions, setSessions] = useState<readonly Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('error');

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const history = await repositories.sessionRepository.getHistory();
      setSessions(history);
    } catch {
      setToastMsg('No se pudieron cargar las estadísticas');
      setToastVariant('error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      void load();
    });
    return unsubscribe;
  }, [navigation, load]);

  const catalogIds = useMemo(() => DEFAULT_EXERCISES.map((e) => e.id), []);
  const exerciseIds = useMemo(
    () => collectExerciseIds(sessions, catalogIds),
    [sessions, catalogIds],
  );

  const weeklyBuckets = useMemo(
    () => aggregateWeeklyVolume(sessions, Date.now(), 4),
    [sessions],
  );

  const maxWeeklyVolume = useMemo(
    () => Math.max(0, ...weeklyBuckets.map((b) => b.volume)),
    [weeklyBuckets],
  );

  const totalVol = useMemo(() => totalVolume(sessions), [sessions]);
  const totalSessions = useMemo(() => countCompletedSessions(sessions), [sessions]);

  const hasVolume = useMemo(() => hasVolumeData(sessions), [sessions]);

  const handleGoToTemplates = useCallback(() => {
    navigation.navigate('Tabs');
  }, [navigation]);

  const handleOpenProgression = useCallback(
    (exerciseId: string) => {
      navigation.navigate('ExerciseProgress', { exerciseId });
    },
    [navigation],
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Estadísticas" testID="stats-header" />
        <View style={styles.center}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </View>
    );
  }

  if (!hasVolume) {
    return (
      <View style={styles.container}>
        <Header title="Estadísticas" testID="stats-header" />
        <ScrollView contentContainerStyle={styles.emptyContainer}>
          <EmptyState
            icon="📈"
            title="Sin datos todavía"
            message="Necesitas al menos una sesión con peso y repeticiones para ver tu volumen y progresión."
            ctaLabel="Empezar plantilla"
            onCtaPress={handleGoToTemplates}
            testID="stats-empty"
          />
        </ScrollView>
        <Toast
          visible={toastMsg !== ''}
          message={toastMsg}
          variant={toastVariant}
          onDismiss={() => setToastMsg('')}
          testID="stats-toast"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Estadísticas" testID="stats-header" />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Weekly volume chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Volumen semanal ({unit})</Text>
          <View style={styles.chartRow}>
            {weeklyBuckets.map((bucket) => (
              <VolumeBar
                key={bucket.label}
                volume={bucket.volume}
                maxVolume={maxWeeklyVolume}
                label={bucket.label}
                unit={unit}
              />
            ))}
          </View>
          <Text style={styles.chartNote}>
            Total 4 sem: {weeklyBuckets.reduce((sum, b) => sum + b.volume, 0).toFixed(0)} {unit}
          </Text>
        </View>

        {/* Totals */}
        <View style={styles.metricsRow}>
          <View style={styles.metricWrap}>
            <MetricCard
              label="Sesiones"
              value={totalSessions.toString()}
            />
          </View>
          <View style={styles.metricWrap}>
            <MetricCard
              label="Volumen total"
              value={totalVol.toFixed(0)}
              unit={unit}
            />
          </View>
        </View>

        {/* Progression selector */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Progresión por ejercicio</Text>
          <Text style={styles.sectionSub}>Toca un ejercicio para ver su evolución</Text>
          <FlatList
            data={exerciseIds}
            keyExtractor={(id) => id}
            horizontal={false}
            numColumns={2}
            columnWrapperStyle={styles.exerciseGrid}
            renderItem={({ item: exerciseId }) => {
              const ex = DEFAULT_EXERCISES.find((e) => e.id === exerciseId);
              const name = ex?.name ?? exerciseId;
              // Find best weight across all sessions for this exercise.
              let bestWeight = 0;
              for (const session of sessions) {
                for (const result of session.results) {
                  if (result.exerciseId !== exerciseId) continue;
                  const best = pickBestSet(result.sets);
                  if (best !== null && best.weight !== undefined && best.weight > bestWeight) {
                    bestWeight = best.weight;
                  }
                }
              }
              return (
                <Card
                  key={exerciseId}
                  variant="interactive"
                  onPress={() => handleOpenProgression(exerciseId)}
                  style={styles.exerciseCard}
                  testID={`stats-exercise-${exerciseId}`}
                >
                  <Text style={styles.exerciseCardName} numberOfLines={1}>
                    {name}
                  </Text>
                  {bestWeight > 0 ? (
                    <Text style={styles.exerciseCardWeight}>{bestWeight} {unit}</Text>
                  ) : (
                    <Text style={styles.exerciseCardNoData}>—</Text>
                  )}
                </Card>
              );
            }}
            ListFooterComponent={<View style={{ height: theme.spacing[4] }} />}
            testID="stats-exercise-list"
          />
        </View>
      </ScrollView>

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="stats-toast"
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
    emptyContainer: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    content: {
      padding: theme.spacing[4],
      gap: theme.spacing[5],
    },
    section: {
      gap: theme.spacing[3],
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    sectionSub: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
      marginTop: -theme.spacing[2],
    },
    chartRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-around',
      height: BAR_HEIGHT_PX + 60,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing[3],
    },
    barContainer: {
      alignItems: 'center',
      flex: 1,
      gap: 4,
    },
    barValue: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
      height: 16,
      textAlign: 'center',
    },
    barTrack: {
      width: 28,
      height: BAR_HEIGHT_PX,
      backgroundColor: theme.colors.skeleton,
      borderRadius: theme.radius.sm,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    barFill: {
      width: '100%',
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radius.sm,
    },
    barLabel: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
      textAlign: 'center',
    },
    chartNote: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      textAlign: 'right',
    },
    metricsRow: {
      flexDirection: 'row',
      gap: theme.spacing[3],
    },
    metricWrap: {
      flex: 1,
    },
    metricCard: {
      alignItems: 'center',
      paddingVertical: theme.spacing[4],
    },
    metricLabel: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
      marginBottom: theme.spacing[1],
    },
    metricValue: {
      ...theme.typography.display,
      color: theme.colors.onBg,
    },
    metricUnit: {
      ...theme.typography.h3,
      color: theme.colors.onBgMuted,
    },
    exerciseGrid: {
      gap: theme.spacing[3],
    },
    exerciseCard: {
      flex: 1,
      minWidth: 0,
      marginRight: theme.spacing[3],
      marginBottom: theme.spacing[3],
    },
    exerciseCardName: {
      ...theme.typography.label,
      color: theme.colors.onBg,
    },
    exerciseCardWeight: {
      ...theme.typography.numeric,
      color: theme.colors.primary,
      marginTop: 2,
    },
    exerciseCardNoData: {
      ...theme.typography.numeric,
      color: theme.colors.onBgFaint,
      marginTop: 2,
    },
  });
