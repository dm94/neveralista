import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {Button} from './Button';
import {FridgeIcon} from './icons';
export interface EmptyStateProps {
  readonly icon?: React.ReactNode;
  readonly title: string;
  readonly message?: string;
  readonly ctaLabel?: string;
  readonly onCtaPress?: () => void;
  readonly testID?: string;
}
export function EmptyState({
  icon,
  title,
  message,
  ctaLabel,
  onCtaPress,
  testID,
}: EmptyStateProps): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.container} testID={testID} accessibilityRole="text">
      <View style={styles.iconTile}>
        {icon ?? <FridgeIcon size={30} color={theme.colors.primary} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message !== undefined && <Text style={styles.message}>{message}</Text>}
      {ctaLabel !== undefined && onCtaPress !== undefined && (
        <View style={styles.cta}>
          <Button variant="primary" label={ctaLabel} onPress={onCtaPress} />
        </View>
      )}
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing[7],
      paddingHorizontal: theme.spacing[5],
    },
    iconTile: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primarySoft,
      marginBottom: theme.spacing[4],
    },
    title: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
      textAlign: 'center',
      marginBottom: theme.spacing[2],
    },
    message: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
      maxWidth: 360,
    },
    cta: {
      marginTop: theme.spacing[5],
      width: '100%',
      maxWidth: 320,
    },
  });
