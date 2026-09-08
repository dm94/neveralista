// ─── Escáner de códigos de barras — implementación NATIVA (NeveraLista) ──────
// Este archivo solo se resuelve en Android/iOS (sufijo .native.tsx). Usa
// react-native-camera-kit: lector de códigos NATIVO del sistema, sin IA ni
// red — la cámara entrega el número y el dominio valida el EAN-13.
//
// Permisos: Android declara android.permission.CAMERA en el manifest y el
// propio Camera del paquete dispara el prompt del sistema al montar (API 23+
//: permisos en tiempo de ejecución). Si el usuario lo deniega, la cámara
// queda en negro: se muestra un aviso con la salida alternativa.
//
// Anti-doble-lectura: ML Kit puede entregar el mismo código varias veces
// mientras se enfoca; se marca `done` y se ignora todo lo que llegue después.
// En EAN ya aprendido el formulario se rellena igual (interés del usuario).
//
// Degradación elegante: si el binario nativo no registra RNCameraKitModule
// (p. ej. JS nuevo con APK viejo, o viceversa), `require` lanza el
// Invariant Violation de TurboModuleRegistry — se captura y la pantalla
// muestra un aviso en lugar de reventar la app entera.

import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Header } from '../components/Header';
import { normalizeScannedCode } from './scanBarcode.logic';
import type { RootStackScreenProps } from '../../app/navigation/types';

/** Componente Camera del paquete, o null si el módulo nativo no está. */
const CameraOrNull: React.ComponentType<Record<string, unknown>> | null = (() => {
  try {
    return require('react-native-camera-kit').Camera as React.ComponentType<
      Record<string, unknown>
    >;
  } catch {
    return null; // módulo nativo ausente (binario desactualizado)
  }
})();

/** Pantalla de escaneo — cámara nativa con lector de códigos. */
export function BarcodeScannerScreen({
  navigation,
  route,
}: RootStackScreenProps<'Scan'>): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  // `done` evita entregas múltiples del mismo/otro código tras el primero.
  const done = useRef(false);
  const params = route.params;

  const handleReadCode = (event: { nativeEvent: { codeStringValue: string } }) => {
    if (done.current || params === undefined) {
      return;
    }
    const ean = normalizeScannedCode(event.nativeEvent.codeStringValue);
    if (ean === null) {
      return; // código ajeno (QR, URL, basura): se sigue escaneando
    }
    done.current = true;
    params.onCode(ean);
  };

  return (
    <View style={styles.screen} testID="scan-screen">
      <Header
        title="Escanear código"
        showBack={true}
        onBack={() => navigation.goBack()}
        testID="scan-header"
      />
      {params === undefined ? (
        <View style={styles.center}>
          <Text style={styles.centerHint}>
            No hay nada que escanear: entra desde «Añadir».
          </Text>
        </View>
      ) : CameraOrNull === null ? (
        <View style={styles.center}>
          <Text style={styles.centerHint}>
            El módulo de cámara no está en esta instalación de la app. Instala
            el APK completo (release) de la última CI — el que tienes no
            incluye el escáner.
          </Text>
        </View>
      ) : (
        <View style={styles.cameraWrap}>
          <CameraOrNull
            style={StyleSheet.absoluteFill}
            scanBarcode={true}
            showFrame={true}
            frameColor={theme.colors.primary}
            laserColor={theme.colors.primary}
            onReadCode={handleReadCode}
          />
          <Text style={styles.hint} maxFontSizeMultiplier={1.2}>
            Apunta al código de barras del envase
          </Text>
        </View>
      )}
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
      padding: theme.spacing[5],
    },
    centerHint: { ...theme.typography.body, color: theme.colors.onBgMuted },
    cameraWrap: { flex: 1, overflow: 'hidden' },
    hint: {
      position: 'absolute',
      bottom: 48,
      left: 0,
      right: 0,
      textAlign: 'center',
      color: '#FFFFFF',
      textShadowColor: 'rgba(0, 0, 0, 0.8)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
      ...theme.typography.bodyStrong,
    },
  });
