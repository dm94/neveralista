import React, {useEffect, useState} from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {NavigationContainer, DarkTheme, DefaultTheme} from '@react-navigation/native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {ThemeProvider} from '../ui/theme/ThemeContext';
import {useTheme} from '../ui/theme/useTheme';
import {RootNavigator} from './navigation/RootNavigator';
import {Toast} from '../ui/components/Toast';
import {repositories} from '../data/repositories/repositoryFactory';
import {openAppSync, bannerMessage} from '../services/notifications';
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
function ThemedApp(): React.JSX.Element {
  const {theme} = useTheme();
  const isDark = theme.mode === 'dark';
  const [banner, setBanner] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void syncNotificationsOnStart().then(message => {
      if (!cancelled && message !== null) {
        setBanner(message);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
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
    <View style={{flex: 1, backgroundColor: theme.colors.bg}}>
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
    </View>
  );
}
export function App(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
export default App;
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    width: '100%',
  },
});
