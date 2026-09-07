// ─── Root navigator ──────────────────────────────────────────────────────────
// Stack: Tabs (root) + SessionActive (fullscreen) + RecoverSession (modal).
// The session is intentionally outside the tabs so a phone back gesture can't
// exit the workout to a tab; UX stays focused on the training.
//
// Uses @react-navigation/stack (no native dependencies) for web compatibility.
// On native, @react-navigation/native-stack gives better performance.

import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import type { RootStackParamList } from './types';
import { MainTabs } from './MainTabs';
import { TemplateDetailScreen } from '../../ui/screens/TemplateDetailScreen';
import { SessionActiveScreen } from '../../ui/screens/SessionActiveScreen';
import { CreateTemplateScreen } from '../../ui/screens/CreateTemplateScreen';
import { EditTemplateScreen } from '../../ui/screens/EditTemplateScreen';
import { ExercisePickerScreen } from '../../ui/screens/ExercisePickerScreen';
import { SessionDetailScreen } from '../../ui/screens/SessionDetailScreen';
import { ExerciseProgressScreen } from '../../ui/screens/ExerciseProgressScreen';
import { useTheme } from '../../ui/theme/useTheme';

const Stack = createStackNavigator<RootStackParamList>();

export function AppNavigator(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: theme.colors.bg },
      }}
    >
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="TemplateDetail" component={TemplateDetailScreen} />
      <Stack.Screen
        name="SessionActive"
        component={SessionActiveScreen}
        options={{ presentation: 'modal', gestureEnabled: false }}
      />
      <Stack.Screen name="CreateTemplate" component={CreateTemplateScreen} />
      <Stack.Screen name="EditTemplate" component={EditTemplateScreen} />
      <Stack.Screen name="ExercisePicker" component={ExercisePickerScreen} />
      <Stack.Screen name="SessionDetail" component={SessionDetailScreen} />
      <Stack.Screen name="ExerciseProgress" component={ExerciseProgressScreen} />
    </Stack.Navigator>
  );
}
