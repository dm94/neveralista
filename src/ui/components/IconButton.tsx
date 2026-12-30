import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
export type IconButtonVariant = 'ghost' | 'secondary' | 'danger';
export interface IconButtonProps {
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly onPress?: () => void;
  readonly variant?: IconButtonVariant;
  readonly disabled?: boolean;
  readonly testID?: string | undefined;
  readonly size?: 'sm' | 'md';
}
export function IconButton({
  label,
  icon,
  onPress,
  variant = 'ghost',
  disabled = false,
  testID,
  size = 'md',
}: IconButtonProps): React.JSX.Element {
  const {theme} = useTheme();
  const [pressed, setPressed] = useState(false);
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const dimension = size === 'sm' ? 36 : 44;
  const background =
    variant === 'secondary'
      ? hovered
        ? theme.colors.surfaceMuted
        : theme.colors.surface
      : variant === 'danger'
      ? hovered
        ? theme.colors.dangerSoft
        : 'transparent'
      : hovered
      ? theme.colors.surfaceMuted
      : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled,
      }}
      style={[
        styles.base,
        {
          width: dimension,
          height: dimension,
          backgroundColor: background,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: focused
            ? theme.colors.primary
            : hovered
            ? theme.colors.outlineStrong
            : theme.colors.outline,
          opacity: disabled ? 0.42 : pressed ? 0.72 : 1,
          transform: [
            {
              scale: pressed ? 0.95 : 1,
            },
          ],
        },
        focusRing(focused, theme.colors.primary),
      ]}
      testID={testID}>
      <View style={styles.icon}>{icon}</View>
    </Pressable>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.sm,
      cursor: 'pointer',
    },
    icon: {
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
