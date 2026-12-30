// ─── Navigation types (NeveraLista) ─────────────────────────────────────────
import type {RouteProp} from '@react-navigation/native';
import type {StackNavigationProp} from '@react-navigation/stack';

/** Pantallas de la pila raíz (sin tabs en el MVP). */
export type RootStackParamList = {
  Home: undefined;
  Add: {productId?: string; scannedEan?: string | undefined} | undefined;
  /** Escáner de códigos de barras: devuelve el EAN a la pantalla de alta o edición. */
  Scan: undefined;
  Settings: undefined;
  Privacy: undefined;
};

/** Props `navigation` + `route` tipadas para cada pantalla de la pila. */
export type RootStackScreenProps<K extends keyof RootStackParamList> = {
  readonly navigation: StackNavigationProp<RootStackParamList, K>;
  readonly route: RouteProp<RootStackParamList, K>;
};

/** Nombres canónicos de rutas (evita typos en navigate). */
export const ROUTES = {
  HOME: 'Home',
  ADD: 'Add',
  SCAN: 'Scan',
  SETTINGS: 'Settings',
  PRIVACY: 'Privacy',
} as const;
