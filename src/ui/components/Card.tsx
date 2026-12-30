import React, {useState} from 'react';
import {Pressable, StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
export type CardVariant = 'default' | 'interactive';
export type CardTone = 'surface' | 'primary' | 'muted';
export interface CardProps {
  readonly variant?: CardVariant;
  readonly tone?: CardTone;
  readonly onPress?: () => void;
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}
export function Card({
  variant = 'default',
  tone = 'surface',
  onPress,
  children,
  style,
  accessibilityLabel,
  testID,
}: CardProps): React.JSX.Element {
  const {theme} = useTheme();
  const [pressed, setPressed] = useState(false);
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const isInteractive = variant === 'interactive' && onPress !== undefined;
  const backgroundColor =
    tone === 'primary'
      ? theme.colors.primarySoft
      : tone === 'muted'
      ? theme.colors.surfaceMuted
      : theme.colors.surface;
  const borderColor =
    tone === 'primary'
      ? theme.colors.primarySoft
      : isInteractive && (hovered || focused)
      ? theme.colors.primary
      : theme.colors.outline;
  const shadow = isInteractive && hovered && !pressed ? theme.shadows[2] : theme.shadows[1];
  const body = (
    <View
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor,
          shadowColor: shadow.shadowColor,
          shadowOpacity: tone === 'primary' ? 0 : shadow.shadowOpacity,
          shadowRadius: pressed ? 0 : shadow.shadowRadius,
          shadowOffset: shadow.shadowOffset,
          elevation: tone === 'primary' ? 0 : pressed ? 0 : shadow.elevation,
          transform: [
            {
              scale: pressed && isInteractive ? 0.995 : 1,
            },
          ],
          opacity: pressed && isInteractive ? 0.92 : 1,
        },
        style,
      ]}>
      {children}
    </View>
  );
  if (isInteractive) {
    return (
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={hoverHandlers.onHoverIn}
        onHoverOut={hoverHandlers.onHoverOut}
        onFocus={focusHandlers.onFocus}
        onBlur={focusHandlers.onBlur}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={[styles.stretch, focusRing(focused, theme.colors.primary)]}>
        {body}
      </Pressable>
    );
  }
  return body;
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      padding: theme.spacing[4],
      minHeight: 48,
    },
    stretch: {
      alignSelf: 'stretch',
      borderRadius: theme.radius.lg,
      cursor: 'pointer',
    },
  });
