import React, {useEffect} from 'react';
import {Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {t} from '../../i18n';
import {IconButton} from './IconButton';
import {CloseIcon} from './icons';
export interface BottomSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly title?: string;
  readonly children: React.ReactNode;
  readonly testID?: string;
}
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  testID,
}: BottomSheetProps): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  const translateY = React.useRef(new Animated.Value(400)).current;
  useEffect(() => {
    Animated.timing(translateY, {
      toValue: visible ? 0 : 400,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, translateY]);
  return (
    <Modal visible={visible} transparent={true} animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t('common.close')}
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              transform: [
                {
                  translateY,
                },
              ],
            },
          ]}
          testID={testID}>
          <View style={styles.handle} aria-hidden={true} />
          <View style={styles.header}>
            {title !== undefined ? (
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
            ) : (
              <View style={styles.titleSpacer} />
            )}
            <IconButton
              label={t('common.close')}
              icon={<CloseIcon size={16} color={theme.colors.onBgMuted} />}
              onPress={onClose}
              size="sm"
              testID={testID !== undefined ? `${testID}-close` : undefined}
            />
          </View>
          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
      backgroundColor: theme.colors.overlay,
    },
    sheet: {
      width: '100%',
      maxWidth: 560,
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      paddingBottom: theme.spacing[6],
      maxHeight: '88%',
      shadowColor: '#000000',
      shadowOffset: {
        width: 0,
        height: -4,
      },
      shadowOpacity: 0.18,
      shadowRadius: 24,
      elevation: 12,
    },
    body: {flexGrow: 0, flexShrink: 1, minHeight: 0},
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.outlineStrong,
      marginTop: theme.spacing[2],
      marginBottom: theme.spacing[1],
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingLeft: theme.spacing[5],
      paddingRight: theme.spacing[3],
      paddingTop: theme.spacing[1],
      paddingBottom: theme.spacing[3],
      gap: theme.spacing[3],
    },
    title: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
      flex: 1,
    },
    titleSpacer: {
      flex: 1,
    },
  });
