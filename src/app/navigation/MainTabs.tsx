// ─── Tabs ────────────────────────────────────────────────────────────────────
// Bottom tabs defined in docs/design/01-screens.md (mapa de navegación).
// Plantillas · Historial · Estadísticas · Ajustes. Labels en español.

import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { TabParamList } from './types';
import { TemplatesScreen } from '../../ui/screens/TemplatesScreen';
import { HistoryScreen } from '../../ui/screens/HistoryScreen';
import { StatsScreen } from '../../ui/screens/StatsScreen';
import { SettingsScreen } from '../../ui/screens/SettingsScreen';
import { useTheme } from '../../ui/theme/useTheme';

const Tab = createBottomTabNavigator<TabParamList>();

export function MainTabs(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onBgFaint,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.outline,
        },
        headerStyle: { backgroundColor: theme.colors.bg },
        headerTitleStyle: { color: theme.colors.onBg },
        headerTintColor: theme.colors.primary,
      }}
    >
      <Tab.Screen
        name="Templates"
        component={TemplatesScreen}
        options={{
          title: 'Plantillas',
          tabBarAccessibilityLabel: 'Plantillas',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>📋</Text>,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: 'Historial',
          tabBarAccessibilityLabel: 'Historial',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>🕐</Text>,
        }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{
          title: 'Estadísticas',
          tabBarAccessibilityLabel: 'Estadísticas',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>📈</Text>,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Ajustes',
          tabBarAccessibilityLabel: 'Ajustes',
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>⚙️</Text>,
        }}
      />
    </Tab.Navigator>
  );
}
