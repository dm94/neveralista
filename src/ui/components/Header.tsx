// ─── Header ──────────────────────────────────────────────────────────────────
// Design system §5.9: cabecera de pantalla con título, acción atrás opcional,
// acción primaria a la derecha (icono-texto) y acción overflow.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { ChevronLeftIcon, PlusIcon, SlidersIcon } from './icons';

export interface HeaderProps {
  /** Screen title. */
  readonly title: string;
  /** Show a back chevron; calls onBack. */
  readonly showBack?: boolean;
  /** Back handler; required when showBack is true. */
  readonly onBack?: () => void;
  /** Right-side action label (text), e.g. "···". Mutuamente excluyente con actionIcon. */
  readonly actionLabel?: string;
  /** Right-side action icon (vectorial, preferible a label). */
  readonly actionIcon?: 'plus' | 'sliders';
  /** Right-side action handler. */
  readonly onActionPress?: () => void;
  /** accessibilityLabel for the action button. */
  readonly actionAccessibilityLabel?: string;
  /** Optional testID for the action button. */
  readonly actionTestID?: string;
  /** Second right-side action (a la derecha de la primaria). */
  readonly secondaryActionLabel?: string;
  /** Second right-side action icon (vectorial). */
  readonly secondaryActionIcon?: 'plus' | 'sliders';
  /** Second right-side action handler. */
  readonly onSecondaryActionPress?: () => void;
  /** accessibilityLabel for the secondary action button. */
  readonly secondaryActionAccessibilityLabel?: string;
  /** Optional testID for the secondary action button. */
  readonly secondaryActionTestID?: string;
  readonly testID?: string;
}

/** Iconos disponibles en las acciones del header. */
function HeaderIcon({
  icon,
  color,
}: {
  readonly icon: 'plus' | 'sliders';
  readonly color: string;
}): React.JSX.Element {
  return icon === 'plus' ? (
    <PlusIcon size={22} color={color} />
  ) : (
    <SlidersIcon size={22} color={color} />
  );
}

export function Header({
  title,
  showBack = false,
  onBack,
  actionLabel,
  actionIcon,
  onActionPress,
  actionAccessibilityLabel,
  actionTestID,
  secondaryActionLabel,
  secondaryActionIcon,
  onSecondaryActionPress,
  secondaryActionAccessibilityLabel,
  secondaryActionTestID,
  testID,
}: HeaderProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const hasPrimaryAction =
    (actionIcon !== undefined || actionLabel !== undefined) &&
    onActionPress !== undefined;
  const hasSecondaryAction =
    (secondaryActionIcon !== undefined || secondaryActionLabel !== undefined) &&
    onSecondaryActionPress !== undefined;
  const iconColor = theme.colors.primary;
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
            <View style={styles.backBox}>
              <ChevronLeftIcon size={26} color={iconColor} />
            </View>
          </Pressable>
        )}
      </View>
      <View pointerEvents="none" style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={[styles.side, styles.right]}>
        {hasSecondaryAction && (
          <Pressable
            onPress={onSecondaryActionPress}
            accessibilityRole="button"
            accessibilityLabel={
              secondaryActionAccessibilityLabel ?? secondaryActionLabel ?? ''
            }
            hitSlop={8}
            testID={secondaryActionTestID}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <View style={styles.actionBox}>
              {secondaryActionIcon !== undefined ? (
                <HeaderIcon icon={secondaryActionIcon} color={iconColor} />
              ) : (
                <Text style={styles.action}>{secondaryActionLabel}</Text>
              )}
            </View>
          </Pressable>
        )}
        {hasPrimaryAction && (
          <Pressable
            onPress={onActionPress}
            accessibilityRole="button"
            accessibilityLabel={actionAccessibilityLabel ?? actionLabel ?? ''}
            hitSlop={8}
            testID={actionTestID}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <View style={styles.actionBox}>
              {actionIcon !== undefined ? (
                <HeaderIcon icon={actionIcon} color={iconColor} />
              ) : (
                <Text style={styles.action}>{actionLabel}</Text>
              )}
            </View>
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
      flex: 1,
      minWidth: 44,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    right: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: theme.spacing[1],
    },
    back: {
      color: theme.colors.primary,
      fontSize: 32,
      lineHeight: 40,
      paddingHorizontal: theme.spacing[2],
    },
    backBox: {
      minWidth: 40,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleWrap: {
      // Centrado absoluto: insensible a que los lados tengan anchos distintos
      // (atrás solo a la izquierda; 1-2 iconos a la derecha). Reserva 96 px
      // por lado para no pisar las acciones en pantallas estrechas.
      position: 'absolute',
      left: 96,
      right: 96,
      top: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      textAlign: 'center',
    },
    action: {
      color: theme.colors.primary,
      fontSize: 24,
      lineHeight: 32,
    },
    actionBox: {
      minWidth: 40,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
