import React, {useState} from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  View,
  type KeyboardTypeOptions,
  type TextStyle,
} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
import {t} from '../../i18n';
import {AlertIcon, CloseIcon} from './icons';
export type TextInputType = 'text' | 'numeric' | 'search';
export interface TextInputProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly type?: TextInputType;
  readonly placeholder?: string;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
  readonly onSubmitEditing?: () => void;
  readonly onBlur?: () => void;
  readonly returnKeyLabel?: string;
  readonly accessibilityLabel?: string;
  readonly secure?: boolean;
  readonly showLabel?: boolean;
  readonly leadingIcon?: React.ReactNode;
  readonly multiline?: boolean;
  readonly testID?: string;
}
export function TextInput({
  label,
  value,
  onChangeText,
  type = 'text',
  placeholder,
  error,
  disabled = false,
  onSubmitEditing,
  onBlur,
  returnKeyLabel,
  accessibilityLabel,
  secure = false,
  showLabel = true,
  leadingIcon,
  multiline = false,
  testID,
}: TextInputProps): React.JSX.Element {
  const {theme} = useTheme();
  const [focused, setFocused] = useState(false);
  const {hovered, hoverHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const keyboardType: KeyboardTypeOptions = type === 'numeric' ? 'numeric' : 'default';
  const hasClearButton = type === 'search' && value.length > 0;
  const borderColor = error
    ? theme.colors.danger
    : focused
    ? theme.colors.primary
    : hovered && !disabled
    ? theme.colors.outlineStrong
    : theme.colors.outline;
  return (
    <View style={styles.wrapper}>
      {showLabel && (
        <Text
          style={[
            styles.label,
            {
              color: error ? theme.colors.danger : theme.colors.onBg,
            },
          ]}>
          {label}
        </Text>
      )}
      <Pressable
        onHoverIn={hoverHandlers.onHoverIn}
        onHoverOut={hoverHandlers.onHoverOut}
        style={[
          styles.inputWrapper,
          multiline && styles.inputWrapperMultiline,
          {
            borderColor,
            backgroundColor: disabled ? theme.colors.surfaceMuted : theme.colors.surface,
          },
          focusRing(focused, theme.colors.primary),
        ]}>
        {leadingIcon !== undefined && <View style={styles.leading}>{leadingIcon}</View>}
        <RNTextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          onSubmitEditing={onSubmitEditing}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.onBgFaint}
          editable={!disabled}
          returnKeyLabel={returnKeyLabel}
          secureTextEntry={secure}
          multiline={multiline}
          numberOfLines={multiline ? 5 : 1}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            webInputReset,
            {
              color: disabled ? theme.colors.onBgFaint : theme.colors.onBg,
            },
          ]}
          accessibilityLabel={accessibilityLabel ?? label}
          testID={testID}
        />
        {hasClearButton && (
          <Pressable
            onPress={() => onChangeText('')}
            accessibilityRole="button"
            accessibilityLabel={t('common.clearSearch')}
            style={styles.clearButton}
            hitSlop={8}>
            <CloseIcon size={12} color={theme.colors.onBgMuted} />
          </Pressable>
        )}
      </Pressable>
      {error !== undefined && (
        <View style={styles.errorRow}>
          <AlertIcon size={14} color={theme.colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}
const webInputReset =
  Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
      } as unknown as TextStyle)
    : undefined;
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      gap: 6,
    },
    label: {
      ...theme.typography.label,
      fontWeight: '600',
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      minHeight: 46,
      paddingHorizontal: theme.spacing[3],
      gap: theme.spacing[2],
    },
    inputWrapperMultiline: {
      alignItems: 'flex-start',
      paddingVertical: theme.spacing[2],
      minHeight: 120,
    },
    leading: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    input: {
      flex: 1,
      ...theme.typography.body,
      paddingVertical: 0,
      minWidth: 0,
    },
    inputMultiline: {
      minHeight: 100,
      paddingVertical: theme.spacing[1],
    },
    clearButton: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -theme.spacing[2],
      borderRadius: theme.radius.pill,
      cursor: 'pointer',
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    errorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
      flex: 1,
    },
  });
