// ─── App root (NeveraLista) ──────────────────────────────────────────────────
// Fase B: ThemeProvider → NavigationContainer → RootNavigator (pila
// Inventario · Añadir · Ajustes). Al arrancar, `openAppSync` recalcula el
// plan de avisos del dominio, marca los entregados y devuelve la entrada más
// urgente → banner Toast. Sin notificaciones con la app cerrada (regla MVP).

import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { ThemeProvider } from '../ui/theme/ThemeContext';
import { useTheme } from '../ui/theme/useTheme';
import { RootNavigator } from './navigation/RootNavigator';
import { Toast } from '../ui/components/Toast';
import { repositories } from '../data/repositories/repositoryFactory';
import { openAppSync, bannerMessage } from '../services/notifications';

/**
 * Sincroniza avisos al arrancar y devuelve el mensaje del banner (o null).
 * Fire-and-forget: un fallo nunca impide abrir la app (openAppSync traga
 * errores de storage/red internamente).
 */
async function syncNotificationsOnStart(): Promise<string | null> {
  try {
    const [products, settings] = await Promise.all([
      repositories.productRepository.list(),
      repositories.settingsRepository.get(),
    ]);
    const entry = await openAppSync(products, settings, {
      notificationStateRepository: repositories.notificationStateRepository,
    });
    return entry === null ? null : bannerMessage(entry);
  } catch {
    return null;
  }
}

/** Árbol temado: StatusBar + navegación + banner de avisos. */
function ThemedApp(): React.JSX.Element {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void syncNotificationsOnStart().then((message) => {
      if (!cancelled && message !== null) setBanner(message);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Colores de react-navigation alineados con el tema del design system.
  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: theme.colors.bg,
      card: theme.colors.bg,
      text: theme.colors.onBg,
      border: theme.colors.outline,
      primary: theme.colors.primary,
      notification: theme.colors.accent,
    },
  };

  return (
    <View style={styles.safe}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      <NavigationContainer theme={navTheme}>
        <RootNavigator />
      </NavigationContainer>
      {banner !== null && (
        <Toast
          visible={true}
          message={banner}
          variant="info"
          duration={4000}
          onDismiss={() => setBanner(null)}
          testID="app-banner"
        />
      )}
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
  safe: { flex: 1, backgroundColor: 'transparent' },
});
