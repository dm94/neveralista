// ─── Exercise picker screen — P-04 ────────────────────────────────────────────
// Catálogo de ejercicios con búsqueda y filtro por grupo muscular.
// Tap ejercicio → publica en el bus y vuelve.

import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, Chip, Header, TextInput, Toast } from '../components';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { RootStackParamList } from '../../app/navigation/types';
import type { Exercise } from '../../domain/types';
import { MUSCLE_GROUP_OPTIONS } from '../../domain/catalog';
import { computeDefaultSetConfig } from '../templates/templateHelpers';
import { publishPickedExercise } from '../templates/pickeeBus';

type Nav = StackNavigationProp<RootStackParamList, 'ExercisePicker'>;

function ExerciseListItem({
  exercise,
  onPress,
}: {
  exercise: Exercise;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Añadir ${exercise.name}`}
      style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}
    >
      <Card style={styles.itemCard}>
        <View style={styles.itemRow}>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>{exercise.name}</Text>
            <View style={styles.chips}>
              {exercise.muscleGroups.map((g) => (
                <Chip
                  key={g}
                  label={g}
                  variant="default"
                  disabled
                  testID={`muscle-chip-${g}`}
                />
              ))}
              {exercise.machineRef !== undefined && (
                <Chip label="máq." variant="default" disabled testID="machine-chip" />
              )}
            </View>
          </View>
          <Text style={styles.plusIcon}>+</Text>
        </View>
      </Card>
    </Pressable>
  );
}

export function ExercisePickerScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const navigation = useNavigation<Nav>();

  const [catalog, setCatalog] = useState<readonly Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const repo = repositories.exerciseRepository;
        if (repo.seedCatalog) await repo.seedCatalog();
        const all = await repo.getAll();
        if (!cancelled) setCatalog(all);
      } catch {
        if (!cancelled) setToastMsg('No se pudo cargar el catálogo');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = catalog.filter((ex) => {
    const matchesSearch =
      !searchQuery ||
      ex.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      !selectedFilter || ex.muscleGroups.includes(selectedFilter);
    return matchesSearch && matchesFilter;
  });

  const handleToggleFilter = (group: string) => {
    setSelectedFilter((prev) => (prev === group ? null : group));
  };

  const handleSelectExercise = (exercise: Exercise) => {
    publishPickedExercise({
      ...computeDefaultSetConfig(),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
    });
    navigation.goBack();
  };

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Header
        title="Añadir ejercicio"
        showBack
        onBack={handleBack}
        testID="exercise-picker-header"
      />

      <View style={styles.searchSection}>
        <TextInput
          label=""
          value={searchQuery}
          onChangeText={setSearchQuery}
          type="search"
          placeholder="Buscar ejercicio…"
          testID="exercise-search-input"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {MUSCLE_GROUP_OPTIONS.map((group) => (
          <Chip
            key={group}
            label={group}
            variant={selectedFilter === group ? 'selected' : 'default'}
            onPress={() => handleToggleFilter(group)}
            testID={`filter-${group}`}
          />
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Cargando…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            Ningún ejercicio coincide con «{searchQuery}»
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ExerciseListItem
              exercise={item}
              onPress={() => handleSelectExercise(item)}
            />
          )}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          testID="exercise-catalog-list"
        />
      )}

      <Toast
        visible={toastMsg !== ''}
        message={toastMsg}
        variant="error"
        onDismiss={() => setToastMsg('')}
        testID="exercise-picker-toast"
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
    searchSection: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[3],
    },
    filters: {
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[3],
      gap: theme.spacing[2],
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
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing[6],
    },
    emptyText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
    },
    list: {
      padding: theme.spacing[4],
      paddingTop: 0,
    },
    separator: {
      height: theme.spacing[2],
    },
    itemCard: {
      paddingVertical: theme.spacing[3],
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    itemInfo: {
      flex: 1,
      gap: theme.spacing[1],
    },
    itemName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[1],
      marginTop: 2,
    },
    plusIcon: {
      fontSize: 22,
      color: theme.colors.primary,
      fontWeight: '600',
      marginLeft: theme.spacing[2],
      minWidth: 44,
      textAlign: 'center',
    },
  });
