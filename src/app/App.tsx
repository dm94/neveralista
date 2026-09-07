// ─── App root ────────────────────────────────────────────────────────────────
// Entry point mínimo para la Fase A del MVP: ThemeProvider + pantalla
// placeholder «Inventario». Sin navegación todavía (llega en la fase UI);
// el esqueleto de react-navigation se elimina para no importar pantallas
// inexistentes.

import React from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { ThemeProvider } from '../ui/theme/ThemeContext';
import { useTheme } from '../ui/theme/useTheme';

function InventoryPlaceholder(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={styles.container} testID="inventory-placeholder">
      <Text
        accessibilityRole="header"
        style={{ ...theme.typography.h1, color: theme.colors.onBg }}
      >
        Inventario
      </Text>
      <Text style={{ ...theme.typography.body, color: theme.colors.onBgMuted }}>
        Tu despensa, por ahora vacía. La Fase B añadirá productos, fotos y
        códigos de barras.
      </Text>
    </View>
  );
}

function ThemedApp(): React.JSX.Element {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.bg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      <InventoryPlaceholder />
    </SafeAreaView>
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
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
});
