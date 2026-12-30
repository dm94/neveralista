// ─── RootNavigator (NeveraLista) ────────────────────────────────────────────
// Pila raíz (sin tabs en el MVP): Inventario (Home) · Añadir (Add) ·
// Ajustes (Settings).
//
// IMPORTANTE: se usa `@react-navigation/stack` (JS puro) y NO
// `native-stack`: el native stack arrastra `react-native-screens`, cuyos
// deep imports internos (`react-native/Libraries/...`) no existen en
// react-native-web y rompen `npm run build:web`. Es el mismo patrón que
// Gymbrosaurio usa para tener CI web verde.
//
// La cabecera por defecto del stack se estiliza con los tokens del tema.
// Las pantallas llevan además su propio `Header` del design system como
// título/acciones (los iconos plus/sliders de InventoryScreen viven ahí).

import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {useTheme} from '../../ui/theme/useTheme';
import {AddProductScreen} from '../../ui/screens/AddProductScreen';
import {BarcodeScannerScreen} from '../../ui/screens/BarcodeScannerScreen';
import {InventoryScreen} from '../../ui/screens/InventoryScreen';
import {SettingsScreen} from '../../ui/screens/SettingsScreen';
import {PrivacyScreen} from '../../ui/screens/PrivacyScreen';
import {useI18n} from '../../ui/i18n/useI18n';
import {ROUTES, type RootStackParamList} from './types';

const Stack = createStackNavigator<RootStackParamList>();

/** Navegador raíz: Inventario → Añadir → Ajustes, en pila. */
export function RootNavigator(): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();

  return (
    <Stack.Navigator
      initialRouteName={ROUTES.HOME}
      screenOptions={{
        headerBackTitleVisible: false,
        headerTintColor: theme.colors.onBg,
        headerStyle: {backgroundColor: theme.colors.bg},
      }}>
      <Stack.Screen
        name={ROUTES.HOME}
        component={InventoryScreen}
        options={{title: t('nav.inventory'), headerShown: false}}
      />
      <Stack.Screen
        name={ROUTES.ADD}
        component={AddProductScreen}
        options={{title: t('nav.add'), headerShown: false}}
      />
      <Stack.Screen
        name={ROUTES.SCAN}
        component={BarcodeScannerScreen}
        options={{title: t('nav.scan'), headerShown: false}}
      />
      <Stack.Screen
        name={ROUTES.SETTINGS}
        component={SettingsScreen}
        options={{title: t('nav.settings'), headerShown: false}}
      />
      <Stack.Screen
        name={ROUTES.PRIVACY}
        component={PrivacyScreen}
        options={{title: t('nav.privacy'), headerShown: false}}
      />
    </Stack.Navigator>
  );
}
