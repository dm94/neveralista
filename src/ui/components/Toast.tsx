import React, {useEffect} from 'react';
import {Animated, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {t} from '../../i18n';
import {AlertIcon, CalendarIcon, CheckIcon, CloseIcon} from './icons';
export type ToastVariant = 'info' | 'success' | 'error';
export type ToastPlacement = 'top' | 'bottom';
export interface ToastProps {
  readonly visible: boolean;
  readonly message: string;
  readonly variant?: ToastVariant;
  readonly placement?: ToastPlacement;
  readonly duration?: number;
  readonly onDismiss?: () => void;
  readonly testID?: string;
}
export function Toast({
  visible,
  message,
  variant = 'info',
  placement = 'bottom',
  duration = 2_500,
  onDismiss,
  testID,
}: ToastProps): React.JSX.Element | null {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  const opacity = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
      if (duration > 0 && onDismiss !== undefined) {
        const timer = setTimeout(onDismiss, duration);
        return () => clearTimeout(timer);
      }
    } else {
      opacity.setValue(0);
    }
    return undefined;
  }, [visible, duration, onDismiss, opacity]);
  if (!visible) {
    return null;
  }
  const backgroundColor =
    variant === 'error'
      ? theme.colors.danger
      : variant === 'success'
      ? theme.colors.primary
      : theme.colors.onBg;
  const foreground =
    variant === 'error'
      ? theme.colors.onDanger
      : variant === 'success'
      ? theme.colors.onPrimary
      : theme.colors.bg;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, placement === 'top' ? styles.wrapperTop : styles.wrapperBottom]}>
      <Animated.View
        style={[
          styles.container,
          {
            backgroundColor,
            opacity,
          },
        ]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        testID={testID}>
        <View style={styles.icon}>
          {variant === 'error' ? (
            <AlertIcon size={18} color={foreground} />
          ) : variant === 'success' ? (
            <CheckIcon size={18} color={foreground} />
          ) : (
            <CalendarIcon size={18} color={foreground} />
          )}
        </View>
        <Text
          style={[
            styles.message,
            {
              color: foreground,
            },
          ]}>
          {message}
        </Text>
        {onDismiss !== undefined && (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            style={styles.closeButton}>
            <CloseIcon size={12} color={foreground} />
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
      paddingHorizontal: theme.spacing[4],
      zIndex: 20,
    },
    wrapperTop: {
      top: 76,
    },
    wrapperBottom: {
      bottom: 88,
    },
    container: {
      width: '100%',
      maxWidth: 520,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing[3],
      paddingLeft: theme.spacing[4],
      paddingRight: theme.spacing[3],
      shadowColor: '#000000',
      shadowOffset: {
        width: 0,
        height: 4,
      },
      shadowOpacity: 0.22,
      shadowRadius: 12,
      elevation: 6,
    },
    icon: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    message: {
      ...theme.typography.label,
      fontWeight: '600',
      flex: 1,
    },
    closeButton: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      cursor: 'pointer',
    },
  });
