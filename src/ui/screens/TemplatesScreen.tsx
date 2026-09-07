// ─── Templates screen — P-01 · Home ──────────────────────────────────────────
// Lista de plantillas guardadas.
// Tap → P-03 (editar). FAB "+" → P-02 (crear).
// EmptyState si no hay. Lectura → isLoading. Errores → Toast error.

import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, EmptyState, Header, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { WorkoutTemplate } from '../../domain/types';

type Nav = StackNavigationProp<RootStackParamList, 'Tabs'>;

function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffDays = Math.floor(diffMs / (1_000 * 60 * 60 * 24));
  if (diffDays === 0) return 'hoy';
  if (diffDays === 1) return 'ayer';
  if (diffDays < 7) return `hace ${diffDays}d`;
  if (diffDays < 30) return `hace ${Math.floor(diffDays / 7)}sem`;
  return `hace ${Math.floor(diffDays / 30)}mes`;
}

function TemplateCard({
  template,
  onPress,
}: {
  template: WorkoutTemplate;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const exerciseCount = template.exercises.length;

  return (
    <Card
      variant="interactive"
      onPress={onPress}
      style={styles.card}
      accessibilityLabel={`Plantilla ${template.name}, ${exerciseCount} ejercicios`}
    >
      <View style={styles.cardRow}>
        <View style={styles.cardLeft}>
          <Text style={styles.cardName}>{template.name}</Text>
          <Text style={styles.cardMeta}>
            {exerciseCount} ejer.{' '}
            <Text style={styles.cardDate}>· {formatRelativeDate(template.updatedAt)}</Text>
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </View>
    </Card>
  );
}

export function TemplatesScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();

  const [templates, setTemplates] = useState<readonly WorkoutTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastVariant, setToastVariant] = useState<'error' | 'success'>('error');

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await repositories.workoutTemplateRepository.getAll();
      // Sort by updatedAt descending (most recent first)
      setTemplates([...all].sort((a, b) => b.updatedAt - a.updatedAt));
    } catch {
      setToastMsg('No se pudieron cargar las plantillas');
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

  const handleCreate = () => {
    navigation.navigate('CreateTemplate');
  };

  const handleOpen = (templateId: string) => {
    navigation.navigate('TemplateDetail', { templateId });
  };

  return (
    <View style={styles.container}>
      <Header
        title="Plantillas"
        actionLabel="+"
        onActionPress={handleCreate}
        actionAccessibilityLabel="Nueva plantilla"
        testID="templates-header"
      />
      {isLoading ? (
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Cargando…</Text>
        </View>
      ) : templates.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyContainer}>
          <EmptyState
            icon="📋"
            title="Aún no tienes plantillas"
            message="Crea tu primera rutina para empezar a registrar entrenamientos."
            ctaLabel="Nueva plantilla"
            onCtaPress={handleCreate}
            testID="templates-empty"
          />
        </ScrollView>
      ) : (
        <FlatList
          data={templates}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TemplateCard template={item} onPress={() => handleOpen(item.id)} />
          )}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          testID="templates-list"
        />
      )}
      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant={toastVariant}
        onDismiss={() => setToastMsg('')}
        testID="templates-toast"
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
    emptyContainer: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    list: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    separator: {
      height: theme.spacing[2],
    },
    card: {
      paddingVertical: theme.spacing[3],
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardLeft: {
      flex: 1,
    },
    cardName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    cardMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      marginTop: 2,
    },
    cardDate: {
      color: theme.colors.onBgFaint,
    },
    chevron: {
      fontSize: 24,
      color: theme.colors.onBgFaint,
      marginLeft: theme.spacing[2],
    },
  });
