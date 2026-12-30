import React, {useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'destructive' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';
export interface ButtonProps {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly label: string;
  readonly icon?: React.ReactNode;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
}
const HEIGHTS: Record<ButtonSize, number> = {
  sm: 36,
  md: 44,
  lg: 48,
};
export function Button({
  variant = 'primary',
  size = 'md',
  label,
  icon,
  onPress,
  disabled = false,
  loading = false,
  accessibilityLabel,
  testID,
  style,
}: ButtonProps): React.JSX.Element {
  const {theme} = useTheme();
  const [pressed, setPressed] = useState(false);
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const isInactive = disabled || loading;
  const isGhost = variant === 'ghost';
  const background =
    variant === 'primary'
      ? hovered && !isInactive
        ? theme.colors.primaryPressed
        : theme.colors.primary
      : variant === 'destructive'
      ? theme.colors.danger
      : variant === 'secondary'
      ? hovered && !isInactive
        ? theme.colors.surfaceMuted
        : theme.colors.surface
      : variant === 'tonal'
      ? theme.colors.primarySoft
      : hovered && !isInactive
      ? theme.colors.primarySoft
      : 'transparent';
  const foreground =
    variant === 'primary'
      ? theme.colors.onPrimary
      : variant === 'destructive'
      ? theme.colors.onDanger
      : variant === 'secondary'
      ? theme.colors.onBg
      : variant === 'tonal'
      ? theme.colors.onPrimarySoft
      : theme.colors.primary;
  return (
    <View style={[isGhost ? styles.ghostWrapper : styles.fluidWrapper, style]}>
      <Pressable
        onPress={onPress}
        disabled={isInactive}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={hoverHandlers.onHoverIn}
        onHoverOut={hoverHandlers.onHoverOut}
        onFocus={focusHandlers.onFocus}
        onBlur={focusHandlers.onBlur}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{
          disabled: isInactive,
          busy: loading,
        }}
        style={[
          styles.base,
          styles[size],
          variant === 'secondary' && {
            borderWidth: 1,
            borderColor: focused
              ? theme.colors.primary
              : hovered
              ? theme.colors.outlineStrong
              : theme.colors.outline,
          },
          {
            backgroundColor: background,
            transform: [
              {
                scale: pressed ? 0.985 : 1,
              },
            ],
            opacity: isInactive ? 0.48 : pressed ? 0.86 : 1,
          },
          focusRing(focused, theme.colors.primary),
        ]}
        testID={testID}>
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <>
            {icon !== undefined && <View style={styles.icon}>{icon}</View>}
            <Text
              style={[
                size === 'sm' ? styles.labelSm : styles.label,
                {
                  color: foreground,
                },
              ]}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    fluidWrapper: {
      alignSelf: 'stretch',
    },
    ghostWrapper: {
      alignSelf: 'flex-start',
    },
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[2],
      cursor: 'pointer',
    },
    sm: {
      minHeight: HEIGHTS.sm,
      paddingHorizontal: theme.spacing[3],
      borderRadius: theme.radius.sm,
    },
    md: {
      minHeight: HEIGHTS.md,
    },
    lg: {
      minHeight: HEIGHTS.lg,
    },
    icon: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      ...theme.typography.bodyStrong,
    },
    labelSm: {
      ...theme.typography.label,
      fontWeight: '600',
    },
  });
