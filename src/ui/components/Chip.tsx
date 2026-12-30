import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
import {t} from '../../i18n';
import {CloseIcon} from './icons';
export type ChipVariant = 'default' | 'selected' | 'filter';
export interface ChipProps {
  readonly label: string;
  readonly variant?: ChipVariant;
  readonly count?: number;
  readonly dotColor?: string | undefined;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}
export function Chip({
  label,
  variant = 'default',
  count,
  dotColor,
  onPress,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const isSelected = variant === 'selected';
  const isFilter = variant === 'filter';
  const backgroundColor = isSelected
    ? hovered && !disabled
      ? theme.colors.primaryPressed
      : theme.colors.primary
    : hovered && !disabled
    ? theme.colors.surfaceMuted
    : theme.colors.surface;
  const borderColor = isSelected
    ? theme.colors.primary
    : hovered && !disabled
    ? theme.colors.outlineStrong
    : theme.colors.outline;
  const textColor = isSelected ? theme.colors.onPrimary : theme.colors.onBg;
  const resolvedDot =
    dotColor === undefined ? undefined : isSelected ? theme.colors.onPrimary : dotColor;
  const a11yLabel =
    accessibilityLabel ??
    (isFilter
      ? t('common.removeFilter', {
          label,
        })
      : label);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{
        disabled,
        selected: isSelected,
      }}
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.42 : 1,
        },
        focusRing(focused, theme.colors.primary),
      ]}
      hitSlop={4}
      testID={testID}>
      <View style={styles.row}>
        {resolvedDot !== undefined && (
          <View
            style={[
              styles.dot,
              {
                backgroundColor: resolvedDot,
              },
            ]}
          />
        )}
        <Text
          style={[
            styles.label,
            {
              color: textColor,
            },
          ]}>
          {label}
        </Text>
        {count !== undefined && (
          <View
            style={[
              styles.countBubble,
              {
                backgroundColor: isSelected ? theme.colors.onPrimary : theme.colors.surfaceMuted,
              },
            ]}>
            <Text
              style={[
                styles.count,
                {
                  color: isSelected ? theme.colors.primary : theme.colors.onBgMuted,
                },
              ]}>
              {count}
            </Text>
          </View>
        )}
        {isFilter && <CloseIcon size={12} color={textColor} />}
      </View>
    </Pressable>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      minHeight: 36,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[1],
      justifyContent: 'center',
      cursor: 'pointer',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    label: {
      ...theme.typography.label,
      fontWeight: '600',
    },
    countBubble: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    count: {
      ...theme.typography.caption,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
  });
