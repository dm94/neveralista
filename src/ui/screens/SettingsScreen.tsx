// ─── Settings screen (A-01) ──────────────────────────────────────────────────
// Tema claro/oscuro/sistema + selector de unidades. Persiste via PreferencesRepository.

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import type { ThemeMode } from '../theme/tokens';
import type { WeightUnit } from '../theme/preferences';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

const THEME_OPTIONS: ReadonlyArray<{ readonly value: ThemeMode; readonly label: string }> = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Sistema' },
];

const UNIT_OPTIONS: ReadonlyArray<{ readonly value: WeightUnit; readonly label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];

export function SettingsScreen(): React.JSX.Element {
  const { theme, preferences, setThemeMode, setWeightUnit } = useTheme();
  const styles = makeStyles(theme);

  return (
    <ScrollView contentContainerStyle={styles.container} testID="settings-screen">
      <Text style={styles.h1}>Ajustes</Text>

      <Card>
        <Text style={styles.sectionTitle}>Apariencia</Text>
        <View style={styles.row}>
          {THEME_OPTIONS.map((opt) => (
            <View key={opt.value} style={styles.rowItem}>
              <Button
                variant={preferences.themeMode === opt.value ? 'primary' : 'secondary'}
                label={opt.label}
                onPress={() => {
                  setThemeMode(opt.value);
                }}
                testID={`theme-${opt.value}`}
              />
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Unidad de peso</Text>
        <View style={styles.row}>
          {UNIT_OPTIONS.map((opt) => (
            <View key={opt.value} style={styles.rowItem}>
              <Button
                variant={preferences.weightUnit === opt.value ? 'primary' : 'secondary'}
                label={opt.label}
                onPress={() => {
                  setWeightUnit(opt.value);
                }}
                testID={`unit-${opt.value}`}
              />
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Datos</Text>
        <Text style={styles.body}>
          Tu información vive solo en este dispositivo. No hay sincronización ni cuenta.
        </Text>
      </Card>
    </ScrollView>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      backgroundColor: theme.colors.bg,
      padding: theme.spacing[4],
    },
    h1: {
      ...theme.typography.h1,
      color: theme.colors.onBg,
      marginBottom: theme.spacing[4],
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginBottom: theme.spacing[3],
    },
    body: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -theme.spacing[1],
    },
    rowItem: {
      marginHorizontal: theme.spacing[1],
      marginBottom: theme.spacing[2],
    },
  });
