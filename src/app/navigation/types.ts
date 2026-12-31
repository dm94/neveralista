import type {RouteProp} from '@react-navigation/native';
import type {StackNavigationProp} from '@react-navigation/stack';
export type RootStackParamList = {
  Home: undefined;
  Add:
    | {
        productId?: string;
        duplicate?: import('../../domain/types').Product;
        purchases?: readonly import('../../domain/types').ShoppingItem[];
        codes?: readonly string[];
        position?: number;
        scannedEan?: string | undefined;
      }
    | undefined;
  Scan: {multiple?: boolean} | undefined;
  Settings: undefined;
  Privacy: undefined;
};
export type RootStackScreenProps<K extends keyof RootStackParamList> = {
  readonly navigation: StackNavigationProp<RootStackParamList, K>;
  readonly route: RouteProp<RootStackParamList, K>;
};
export const ROUTES = {
  HOME: 'Home',
  ADD: 'Add',
  SCAN: 'Scan',
  SETTINGS: 'Settings',
  PRIVACY: 'Privacy',
} as const;
