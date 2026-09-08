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
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Header } from '../components/Header';
import type { RootStackScreenProps } from '../../app/navigation/types';

/** Pantalla de escaneo — sustituta informativa en web. */
export function BarcodeScannerScreen({
  navigation,
}: RootStackScreenProps<'Scan'>): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.screen} testID="scan-screen">
      <Header
        title="Escanear código"
        showBack={true}
        onBack={() => navigation.goBack()}
        testID="scan-header"
      />
      <View style={styles.center}>
        <Text style={styles.title}>📷 Escáner no disponible en web</Text>
        <Text style={styles.hint}>
          Abre la app en Android y usa «Escanear código» para leer el código de
          barras del producto con la cámara. En web puedes escribir el EAN a
          mano en el formulario.
        </Text>
      </View>
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.bg },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing[3],
      padding: theme.spacing[5],
    },
    title: { ...theme.typography.h3, color: theme.colors.onBg, textAlign: 'center' },
    hint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
    },
  });
