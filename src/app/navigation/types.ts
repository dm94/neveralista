import type {RouteProp} from '@react-navigation/native';
import type {StackNavigationProp} from '@react-navigation/stack';
export type RootStackParamList = {
  Home: undefined;
  Add:
    | {
        productId?: string;
        scannedEan?: string | undefined;
      }
    | undefined;
  Scan: undefined;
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
