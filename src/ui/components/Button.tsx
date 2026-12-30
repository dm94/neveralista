import React, {useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';
export interface ButtonProps {
  readonly variant?: ButtonVariant;
  readonly label: string;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}
const HEIGHTS: Record<ButtonVariant, number> = {
  primary: 52,
  secondary: 48,
  destructive: 48,
  ghost: 44,
};
export function Button({
  variant = 'primary',
  label,
  onPress,
  disabled = false,
  loading = false,
  accessibilityLabel,
  testID,
}: ButtonProps): React.JSX.Element {
  const {theme} = useTheme();
  const [pressed, setPressed] = useState(false);
  const styles = makeStyles(theme);
  const isInactive = disabled || loading;
  const background =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'destructive'
      ? theme.colors.danger
      : variant === 'secondary'
      ? theme.colors.surface
      : 'transparent';
  const foreground =
    variant === 'primary'
      ? theme.colors.onPrimary
      : variant === 'destructive'
      ? theme.colors.onDanger
      : variant === 'secondary'
      ? theme.colors.onBg
      : theme.colors.primary;
  return (
    <View style={variant === 'ghost' ? undefined : styles.fluidWrapper}>
      <Pressable
        onPress={onPress}
        disabled={isInactive}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{
          disabled: isInactive,
          busy: loading,
        }}
        style={() => [
          styles.base,
          styles[variant],
          {
            backgroundColor: background,
            transform: pressed
              ? [
                  {
                    scale: 0.98,
                  },
                ]
              : [
                  {
                    scale: 1,
                  },
                ],
            opacity: isInactive ? 0.45 : pressed ? 0.8 : 1,
          },
        ]}
        testID={testID}>
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <Text
            style={[
              styles.label,
              {
                color: foreground,
              },
            ]}>
            {label}
          </Text>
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
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[4],
    },
    primary: {
      minHeight: HEIGHTS.primary,
    },
    secondary: {
      minHeight: HEIGHTS.secondary,
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    destructive: {
      minHeight: HEIGHTS.destructive,
    },
    ghost: {
      minHeight: HEIGHTS.ghost,
      alignSelf: 'flex-start',
    },
    label: {
      ...theme.typography.bodyStrong,
    },
  });
