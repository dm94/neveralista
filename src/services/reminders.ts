import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import type {AppSettings, Product} from '../domain/types';
let requested = false;
export async function scheduleReminders(products: readonly Product[], settings: AppSettings) {
  if (Platform.OS !== 'android') {
    return;
  }
  const items = products
    .filter(product => product.expiresAt !== undefined)
    .map(({name, expiresAt}) => ({
      name,
      expiresAt,
    }));
  NativeModules.ExpiryReminders.schedule(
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
