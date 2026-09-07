// ─── Navigation types (NeveraLista) ─────────────────────────────────────────
// Contrato de tipos de la navegación raíz. La pila tiene 3 pantallas sin
// parámetros (el estado vive en repos/redux-less stores de cada pantalla).

import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

/** Pantallas de la pila raíz (sin tabs en el MVP). */
export type RootStackParamList = {
  Home: undefined;
  Add: undefined;
  Settings: undefined;
};

/** Prop `navigation` tipada para cada pantalla de la pila. */
export type RootStackScreenProps<K extends keyof RootStackParamList> = {
  readonly navigation: NativeStackNavigationProp<
    RootStackParamList,
    K
  >;
};

/** Nombres canónicos de rutas (evita typos en navigate). */
export const ROUTES = {
  HOME: 'Home',
  ADD: 'Add',
  SETTINGS: 'Settings',
} as const;
