import React, {useRef} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import {Header} from '../components/Header';
import {normalizeScannedCode} from './scanBarcode.logic';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useI18n} from '../i18n/useI18n';
const CameraOrNull: React.ComponentType<Record<string, unknown>> | null = (() => {
  try {
    return require('react-native-camera-kit').Camera as React.ComponentType<
      Record<string, unknown>
    >;
  } catch {
    return null;
  }
})();
export function BarcodeScannerScreen({
  navigation,
}: RootStackScreenProps<'Scan'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const done = useRef(false);
  const handleReadCode = (event: {
    nativeEvent: {
      codeStringValue: string;
    };
  }) => {
    if (done.current || !navigation.isFocused()) {
      return;
    }
    const ean = normalizeScannedCode(event.nativeEvent.codeStringValue);
    if (ean === null) {
      return;
    }
    done.current = true;
    navigation.navigate({
      name: ROUTES.ADD,
      params: {
        scannedEan: ean,
      },
      merge: true,
    });
  };
  return (
    <View style={styles.screen} testID="scan-screen">
      <Header
        title={t('scan.title')}
        showBack={true}
        onBack={() => navigation.goBack()}
        testID="scan-header"
      />
      {CameraOrNull === null ? (
        <View style={styles.center}>
          <Text style={styles.centerHint}>{t('scan.noModule')}</Text>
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
            {t('scan.hint')}
          </Text>
        </View>
      )}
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
      padding: theme.spacing[5],
    },
    centerHint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    cameraWrap: {
      flex: 1,
      overflow: 'hidden',
    },
    hint: {
      position: 'absolute',
      bottom: 48,
      left: 0,
      right: 0,
      textAlign: 'center',
      color: '#FFFFFF',
      textShadowColor: 'rgba(0, 0, 0, 0.8)',
      textShadowOffset: {
        width: 0,
        height: 1,
      },
      textShadowRadius: 4,
      ...theme.typography.bodyStrong,
    },
  });
