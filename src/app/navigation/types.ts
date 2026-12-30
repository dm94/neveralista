// ─── Navigation types (NeveraLista) ─────────────────────────────────────────
// Contrato de tipos de la navegación raíz. La pila tiene 4 pantallas: el
// estado del alta vive en AddProductScreen (montada mientras se escanea) y
// Scan recibe el callback `onCode` como parámetro de ruta.

import type {RouteProp} from '@react-navigation/native';
import type {StackNavigationProp} from '@react-navigation/stack';

/** Pantallas de la pila raíz (sin tabs en el MVP). */
export type RootStackParamList = {
  Home: undefined;
  Add: {product: import('../../domain/types').Product} | undefined;
  /** Escáner de códigos de barras: devuelve el EAN por callback y vuelve. */
  Scan: {readonly onCode: (ean: string) => void};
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
