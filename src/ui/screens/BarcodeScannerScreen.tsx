// ─── Escáner de códigos de barras — implementación WEB (NeveraLista) ────────
// Este archivo es el módulo base `./BarcodeScannerScreen`. Metro resuelve la
// importación por plataforma: en web cae aquí; en Android/iOS resuelve
// `BarcodeScannerScreen.native.tsx` (preferNativePlatform + sufijo .native,
// con el ajuste del resolver web de metro.config.js que evita arrastrar
// módulos nativos al bundle web).
//
// En web no hay cámara del sistema accesible sin permisos especiales y el
// MVP es Android-first: la pantalla solo explica cómo se hace en el móvil.

import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import {Header} from '../components/Header';
import type {RootStackScreenProps} from '../../app/navigation/types';
import {useI18n} from '../i18n/useI18n';

/** Pantalla de escaneo — sustituta informativa en web. */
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
        <Text style={styles.title}>{t('scan.webTitle')}</Text>
        <Text style={styles.hint}>{t('scan.webHint')}</Text>
      </View>
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    screen: {flex: 1, backgroundColor: theme.colors.bg},
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing[3],
      padding: theme.spacing[5],
    },
    title: {...theme.typography.h3, color: theme.colors.onBg, textAlign: 'center'},
    hint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
    },
  });
