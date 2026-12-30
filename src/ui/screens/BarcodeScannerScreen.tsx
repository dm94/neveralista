import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import {Header} from '../components/Header';
import {BarcodeIcon} from '../components/icons';
import type {RootStackScreenProps} from '../../app/navigation/types';
import {useI18n} from '../i18n/useI18n';
export function BarcodeScannerScreen({
  navigation,
}: RootStackScreenProps<'Scan'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  return (
    <View style={styles.screen} testID="scan-screen">
      <Header
        title={t('scan.title')}
        showBack={true}
        onBack={() => navigation.goBack()}
        testID="scan-header"
      />
      <View style={styles.center}>
        <View style={styles.iconTile}>
          <BarcodeIcon size={30} color={theme.colors.primary} />
        </View>
        <Text style={styles.title}>{t('scan.webTitle')}</Text>
        <Text style={styles.hint}>{t('scan.webHint')}</Text>
      </View>
    </View>
  );
}
const makeStyles = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      width: '100%',
      backgroundColor: theme.colors.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing[3],
      padding: theme.spacing[5],
      width: '100%',
      maxWidth: 520,
      alignSelf: 'center',
    },
    iconTile: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing[1],
    },
    title: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
      textAlign: 'center',
    },
    hint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
      maxWidth: 420,
    },
  });
