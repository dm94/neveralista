// ─── App root ────────────────────────────────────────────────────────────────
// Entry point: ThemeProvider + NavigationContainer + AppNavigator + RecoveryPrompt
// overlay. On mount, the prompt checks for interrupted sessions and shows a
// card per session; the user can resume or discard each one (US-15).

import React, { useCallback, useEffect, useState } from 'react';
import { Modal, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { ThemeProvider } from '../ui/theme/ThemeContext';
import { useTheme } from '../ui/theme/useTheme';
import { AppNavigator } from './navigation/AppNavigator';
import { RecoveryPrompt } from '../ui/screens/RecoveryPrompt';
import { findInterruptedSessions } from '../domain/session/recovery';
import { repositories } from '../data/repositories/repositoryFactory';

function ThemedApp(): React.JSX.Element {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryCount, setRecoveryCount] = useState(0);

  // Check on mount whether there is any session to recover.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const active = await repositories.sessionRepository.getActive();
        const history = await repositories.sessionRepository.getHistory();
        const interrupted = findInterruptedSessions(
          active !== null ? [active, ...history] : history,
        );
        if (!cancelled && interrupted.length > 0) {
          setRecoveryCount(interrupted.length);
          setRecoveryOpen(true);
        }
      } catch {
        /* if storage fails, skip recovery */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleResolved = useCallback(() => {
    setRecoveryOpen(false);
  }, []);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: theme.colors.bg,
          card: theme.colors.surface,
          text: theme.colors.onBg,
          border: theme.colors.outline,
          primary: theme.colors.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: theme.colors.bg,
          card: theme.colors.surface,
          text: theme.colors.onBg,
          border: theme.colors.outline,
          primary: theme.colors.primary,
        },
      };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.bg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      <NavigationContainer theme={navTheme}>
        <AppNavigator />
      </NavigationContainer>
      <Modal
        visible={recoveryOpen}
        animationType="slide"
        onRequestClose={handleResolved}
        transparent={false}
        testID="recovery-modal"
      >
        <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.bg }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.colors.outline }]}>
            {/* import inline to avoid widening the import surface */}
            <RecoveryTitle count={recoveryCount} onClose={handleResolved} />
          </View>
          <RecoveryPrompt onResolved={handleResolved} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// Small inline header so we don't need a separate Header import surface here.
function RecoveryTitle({
  count,
  onClose,
}: {
  readonly count: number;
  readonly onClose: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={styles.titleRow}>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            ...theme.typography.h2,
            color: theme.colors.onBg,
          }}
        >
          {count === 1 ? '1 sesión interrumpida' : `${count} sesiones interrumpidas`}
        </Text>
      </View>
      <Text
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        onPress={onClose}
        style={{ color: theme.colors.primary, fontSize: 24, padding: 8 }}
        testID="recovery-close"
      >
        ✕
      </Text>
    </View>
  );
}

export function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  modalHeader: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
});
