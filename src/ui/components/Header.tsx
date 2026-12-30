import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {t} from '../../i18n';
import {focusRing, useInteraction} from '../theme/interaction';
import {ChevronLeftIcon, PlusIcon, SlidersIcon} from './icons';
export interface HeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly showBack?: boolean;
  readonly onBack?: () => void;
  readonly actionLabel?: string;
  readonly actionIcon?: 'plus' | 'sliders';
  readonly actionPrimary?: boolean;
  readonly onActionPress?: () => void;
  readonly actionAccessibilityLabel?: string;
  readonly actionTestID?: string;
  readonly secondaryActionLabel?: string;
  readonly secondaryActionIcon?: 'plus' | 'sliders';
  readonly onSecondaryActionPress?: () => void;
  readonly secondaryActionAccessibilityLabel?: string;
  readonly secondaryActionTestID?: string;
  readonly maxWidth?: number;
  readonly testID?: string | undefined;
}
function HeaderIcon({
  icon,
  color,
}: {
  readonly icon: 'plus' | 'sliders';
  readonly color: string;
}): React.JSX.Element {
  return icon === 'plus' ? (
    <PlusIcon size={20} color={color} />
  ) : (
    <SlidersIcon size={20} color={color} />
  );
}
function HeaderButton({
  icon,
  label,
  onPress,
  accessibilityLabel,
  variant,
  testID,
}: {
  readonly icon?: 'plus' | 'sliders' | undefined;
  readonly label?: string | undefined;
  readonly onPress: () => void;
  readonly accessibilityLabel: string;
  readonly variant: 'primary' | 'secondary' | 'plain';
  readonly testID?: string | undefined;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';
  const iconColor = isPrimary ? theme.colors.onPrimary : theme.colors.onBg;
  const backgroundColor = isPrimary
    ? hovered
      ? theme.colors.primaryPressed
      : theme.colors.primary
    : isSecondary
    ? hovered
      ? theme.colors.surfaceMuted
      : theme.colors.surface
    : hovered
    ? theme.colors.surfaceMuted
    : 'transparent';
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      testID={testID}
      style={[
        styles.actionButton,
        {
          backgroundColor,
          borderWidth: isSecondary ? 1 : 0,
          borderColor: focused
            ? theme.colors.primary
            : hovered
            ? theme.colors.outlineStrong
            : theme.colors.outline,
        },
        focusRing(focused, theme.colors.primary),
      ]}>
      {icon !== undefined ? (
        <HeaderIcon icon={icon} color={iconColor} />
      ) : (
        <Text style={[styles.actionLabel, {color: theme.colors.primary}]}>{label}</Text>
      )}
    </Pressable>
  );
}
export function Header({
  title,
  subtitle,
  showBack = false,
  onBack,
  actionLabel,
  actionIcon,
  actionPrimary = false,
  onActionPress,
  actionAccessibilityLabel,
  actionTestID,
  secondaryActionLabel,
  secondaryActionIcon,
  onSecondaryActionPress,
  secondaryActionAccessibilityLabel,
  secondaryActionTestID,
  maxWidth,
  testID,
}: HeaderProps): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const hasPrimaryAction =
    (actionIcon !== undefined || actionLabel !== undefined) && onActionPress !== undefined;
  const hasSecondaryAction =
    (secondaryActionIcon !== undefined || secondaryActionLabel !== undefined) &&
    onSecondaryActionPress !== undefined;
  return (
    <View style={styles.container} testID={testID}>
      <View
        style={[
          styles.inner,
          {
            paddingHorizontal: theme.spacing[4],
            maxWidth: maxWidth ?? theme.layout.contentMaxWidth,
          },
        ]}>
        <View style={styles.left}>
          {showBack && onBack !== undefined && (
            <Pressable
              onPress={onBack}
              onHoverIn={hoverHandlers.onHoverIn}
              onHoverOut={hoverHandlers.onHoverOut}
              onFocus={focusHandlers.onFocus}
              onBlur={focusHandlers.onBlur}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={4}
              style={[
                styles.backButton,
                {
                  backgroundColor: hovered ? theme.colors.surfaceMuted : 'transparent',
                },
                focusRing(focused, theme.colors.primary),
              ]}>
              <ChevronLeftIcon size={24} color={theme.colors.onBg} />
            </Pressable>
          )}
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            {subtitle !== undefined && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.right}>
          {hasSecondaryAction && (
            <HeaderButton
              icon={secondaryActionIcon}
              label={secondaryActionLabel}
              onPress={onSecondaryActionPress}
              accessibilityLabel={secondaryActionAccessibilityLabel ?? secondaryActionLabel ?? ''}
              variant="secondary"
              testID={secondaryActionTestID}
            />
          )}
          {hasPrimaryAction && (
            <HeaderButton
              icon={actionIcon}
              label={actionLabel}
              onPress={onActionPress}
              accessibilityLabel={actionAccessibilityLabel ?? actionLabel ?? ''}
              variant={actionPrimary ? 'primary' : 'plain'}
              testID={actionTestID}
            />
          )}
        </View>
      </View>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.colors.bg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline,
    },
    inner: {
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 64,
      paddingVertical: theme.spacing[2],
      gap: theme.spacing[3],
    },
    left: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      minWidth: 0,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
    },
    titleWrap: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
    },
    subtitle: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      marginTop: 1,
    },
    right: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    actionButton: {
      minWidth: 40,
      minHeight: 40,
      paddingHorizontal: theme.spacing[2],
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
    },
    actionLabel: {
      ...theme.typography.label,
      fontWeight: '600',
      paddingHorizontal: theme.spacing[1],
    },
  });
