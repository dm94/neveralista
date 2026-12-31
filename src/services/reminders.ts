import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import type {AppSettings, Product} from '../domain/types';
export interface ReminderStatus {
  permission: boolean;
  channel: boolean;
  battery: boolean;
  restricted: boolean;
  next?: number;
}
export const reminders:
  | {
      setLanguage(language: string): void;
      status(): Promise<ReminderStatus>;
      testNotification(): Promise<boolean>;
      openSettings(): void;
    }
  | undefined = Platform.OS === 'android' ? NativeModules.ExpiryReminders : undefined;
let requested = false;
export async function scheduleReminders(products: readonly Product[], settings: AppSettings) {
  if (Platform.OS !== 'android') {
    return;
  }
  const items = products
    .filter(product => product.expiresAt !== undefined)
    .map(({name, expiresAt, bestBefore}) => ({bestBefore, name, expiresAt}));
  await NativeModules.ExpiryReminders.schedule(
    JSON.stringify(items),
    settings.notifyHour,
    settings.warnDaysBefore,
  );
  if (items.length && Platform.Version >= 33 && !requested) {
    requested = true;
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (permission && !(await PermissionsAndroid.check(permission))) {
      await PermissionsAndroid.request(permission);
    }
  }
}
