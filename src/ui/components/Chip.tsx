// ─── Chip ────────────────────────────────────────────────────────────────────
// Design system §5.5: píldora con label, radio pill, alto 32 px + táctil
// extendido a 44 px. Estados: default (borde outline), selected
// (primarySoft + onPrimarySoft), filter (con ✕ para quitar).
// Usos: grupos musculares, filtros del catálogo, "con máquina"/"libre".

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';

export type ChipVariant = 'default' | 'selected' | 'filter';

export interface ChipProps {
  /** Chip text. */
  readonly label: string;
  /** Visual state. */
  readonly variant?: ChipVariant;
  /** Called on tap (select / remove for filter). */
  readonly onPress?: () => void;
  /** Disabled state. */
  readonly disabled?: boolean;
  /** accessibilityLabel override. */
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

export function Chip({
  label,
  variant = 'default',
  onPress,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  const isSelected = variant === 'selected';
  const isFilter = variant === 'filter';

  const backgroundColor = isSelected ? theme.colors.primarySoft : 'transparent';
  const borderColor = isSelected ? theme.colors.primarySoft : theme.colors.outline;
  const textColor = isSelected ? theme.colors.onPrimarySoft : theme.colors.onBg;

  const a11yLabel =
    accessibilityLabel ?? (isFilter ? `Quitar filtro ${label}` : label);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ disabled, selected: isSelected }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor, borderColor, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
      ]}
      hitSlop={6}
      testID={testID}
    >
      <View style={styles.row}>
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
        {isFilter && (
          <Text style={[styles.clear, { color: textColor }]} accessibilityLabel={a11yLabel}>
            ✕
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      minHeight: 32,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[1],
      justifyContent: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
    },
    label: {
      ...theme.typography.label,
    },
    clear: {
      fontSize: 12,
      fontWeight: '600',
    },
  });
