// ─── Template detail screen — P-01 tap ────────────────────────────────────────
// Muestra nombre + ejercicios de la plantilla con botón "Empezar entrenamiento".
// Back → vuelve a la lista. "Editar" → P-03 (EditTemplateScreen).

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RouteProp } from '@react-navigation/native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button, Card, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { WorkoutTemplate } from '../../domain/types';
import { DEFAULT_EXERCISES } from '../../domain/catalog';

type Nav = StackNavigationProp<RootStackParamList, 'TemplateDetail'>;
type Route = RouteProp<RootStackParamList, 'TemplateDetail'>;

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function TemplateDetailScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { templateId } = route.params;

  const [template, setTemplate] = useState<WorkoutTemplate | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('error');

  useEffect(() => {
    void (async () => {
      try {
        const t = await repositories.workoutTemplateRepository.getById(templateId);
        setTemplate(t ?? null);
      } catch {
        setToastMsg('No se pudo cargar la plantilla');
        setToastVariant('error');
      } finally {
        setIsLoading(false);
      }
    })();
  }, [templateId]);

  const handleStart = async () => {
    // Descartar sesión activa anterior para que la nueva inicie limpia
    await repositories.sessionRepository.saveActive(null);
    navigation.navigate('SessionActive', { templateId });
  };

  const handleEdit = () => {
    navigation.navigate('EditTemplate', { templateId });
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Cargando…" showBack />
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Cargando…</Text>
        </View>
      </View>
    );
  }

  if (!template) {
    return (
      <View style={styles.container}>
        <Header title="Error" showBack />
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Plantilla no encontrada</Text>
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

  return (
    <View style={styles.container}>
      <Header
        title={template.name}
        showBack
        actionLabel="Editar"
        onActionPress={handleEdit}
        actionAccessibilityLabel="Editar plantilla"
        testID="template-detail-header"
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Meta */}
        <Text style={styles.meta}>
          {template.exercises.length}{' '}
          {template.exercises.length === 1 ? 'ejercicio' : 'ejercicios'} · Creada el{' '}
          {formatDate(template.createdAt)}
          {template.updatedAt !== template.createdAt
            ? ` · Actualizada el ${formatDate(template.updatedAt)}`
            : ''}
        </Text>

        {/* Ejercicios */}
        <Text style={styles.sectionTitle}>Ejercicios</Text>
        {template.exercises.map((te, index) => {
          const catalog = DEFAULT_EXERCISES.find((e) => e.id === te.exerciseId);
          const name = catalog?.name ?? te.exerciseId;
          const sets = te.sets;
          const uniformReps =
            sets.length > 0 && sets.every((s) => s.targetReps === sets[0]!.targetReps);
          const uniformWeight =
            sets.length > 0 && sets.every((s) => s.targetWeight === sets[0]!.targetWeight);
          const first = sets[0];
          const target =
            first === undefined
              ? '—'
              : first.targetReps !== undefined
                ? `${first.targetReps} reps${uniformReps ? '' : '…'}`
                : `${first.targetTime ?? 0}s${sets.every((s) => s.targetTime === first.targetTime) ? '' : '…'}`;
          return (
            <Card key={`${te.exerciseId}-${index}`} style={styles.exerciseCard}>
              <View style={styles.exerciseRow}>
                <Text style={styles.exerciseIndex}>{index + 1}</Text>
                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName}>{name}</Text>
                  {catalog?.muscleGroups ? (
                    <Text style={styles.exerciseMuscles}>
                      {catalog.muscleGroups.join(', ')}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.exerciseTarget}>
                  <Text style={styles.targetValue}>{target}</Text>
                  <Text style={styles.targetLabel}>
                    {sets.length} {sets.length === 1 ? 'serie' : 'series'}
                  </Text>
                  {uniformWeight && first?.targetWeight !== undefined ? (
                    <Text style={styles.targetWeight}>{first.targetWeight} kg</Text>
                  ) : !uniformWeight ? (
                    <Text style={styles.targetWeight}>peso variable</Text>
                  ) : null}
                </View>
              </View>
            </Card>
          );
        })}
      </ScrollView>

      {/* Botón iniciar — fijo en la parte inferior */}
      <View style={styles.footer}>
        <Button
          label="Empezar entrenamiento"
          onPress={handleStart}
          variant="primary"
          testID="start-workout-button"
        />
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

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    content: {
      padding: theme.spacing[4],
      paddingBottom: theme.spacing[6],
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
    meta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      marginBottom: theme.spacing[4],
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginBottom: theme.spacing[3],
    },
    exerciseCard: {
      marginBottom: theme.spacing[2],
      padding: theme.spacing[3],
    },
    exerciseRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    exerciseIndex: {
      ...theme.typography.bodyStrong,
      color: theme.colors.primary,
      width: 28,
      textAlign: 'center',
    },
    exerciseInfo: {
      flex: 1,
      marginLeft: theme.spacing[2],
    },
    exerciseName: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    exerciseMuscles: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      marginTop: 2,
    },
    exerciseTarget: {
      alignItems: 'flex-end',
    },
    targetValue: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    targetLabel: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    targetWeight: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    footer: {
      padding: theme.spacing[4],
      paddingBottom: theme.spacing[5],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outline,
      backgroundColor: theme.colors.bg,
    },
  });
