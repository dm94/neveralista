// ─── Header ──────────────────────────────────────────────────────────────────
// Design system §5.9: cabecera de pantalla con título, acción atrás opcional,
// acción primaria a la derecha (icono-texto) y acción overflow.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';

export interface HeaderProps {
  /** Screen title. */
  readonly title: string;
  /** Show a back chevron; calls onBack. */
  readonly showBack?: boolean;
  /** Back handler; required when showBack is true. */
  readonly onBack?: () => void;
  /** Right-side action label, e.g. "+" or "···". */
  readonly actionLabel?: string;
  /** Right-side action handler. */
  readonly onActionPress?: () => void;
  /** accessibilityLabel for the action button. */
  readonly actionAccessibilityLabel?: string;
  /** Optional testID for the action button. */
  readonly actionTestID?: string;
  /** Second right-side action label (e.g. "⚙"), to the right of the primary. */
  readonly secondaryActionLabel?: string;
  /** Second right-side action handler. */
  readonly onSecondaryActionPress?: () => void;
  /** accessibilityLabel for the secondary action button. */
  readonly secondaryActionAccessibilityLabel?: string;
  /** Optional testID for the secondary action button. */
  readonly secondaryActionTestID?: string;
  readonly testID?: string;
}

export function Header({
  title,
  showBack = false,
  onBack,
  actionLabel,
  onActionPress,
  actionAccessibilityLabel,
  actionTestID,
  secondaryActionLabel,
  onSecondaryActionPress,
  secondaryActionAccessibilityLabel,
  secondaryActionTestID,
  testID,
}: HeaderProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.side}>
        {showBack && onBack !== undefined && (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={styles.back}>‹</Text>
          </Pressable>
        )}
      </View>
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>
        {actionLabel !== undefined && onActionPress !== undefined && (
          <Pressable
            onPress={onActionPress}
            accessibilityRole="button"
            accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
            hitSlop={8}
            testID={actionTestID}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={styles.action}>{actionLabel}</Text>
          </Pressable>
        )}
        {secondaryActionLabel !== undefined &&
          onSecondaryActionPress !== undefined && (
            <Pressable
              onPress={onSecondaryActionPress}
              accessibilityRole="button"
              accessibilityLabel={
                secondaryActionAccessibilityLabel ?? secondaryActionLabel
              }
              hitSlop={8}
              testID={secondaryActionTestID}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={styles.action}>{secondaryActionLabel}</Text>
            </Pressable>
          )}
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 56,
      paddingHorizontal: theme.spacing[3],
      backgroundColor: theme.colors.bg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outline,
    },
    side: {
      minWidth: 44,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    right: {
      alignItems: 'flex-end',
    },
    back: {
      color: theme.colors.primary,
      fontSize: 32,
      lineHeight: 40,
      paddingHorizontal: theme.spacing[2],
    },
    title: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      flex: 1,
      textAlign: 'center',
    },
    action: {
      color: theme.colors.primary,
      fontSize: 24,
      lineHeight: 32,
      paddingHorizontal: theme.spacing[2],
    },
  });
