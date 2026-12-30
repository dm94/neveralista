import AsyncStorage from '@react-native-async-storage/async-storage';
import {detectDeviceLanguage, isLanguage, type Language} from '../../i18n';
import {decode, encode} from '../storage/serializer';
import {KEY_UI_PREFERENCES} from '../storage/keys';
export type {Language};
export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly language: Language;
}
interface StoredPreferences {
  readonly themeMode: Preferences['themeMode'];
  readonly language?: unknown;
}
export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}
function isStoredPreferences(v: unknown): v is StoredPreferences {
  if (typeof v !== 'object' || v === null) {
    return false;
  }
  const o = v as Record<string, unknown>;
  return o.themeMode === 'light' || o.themeMode === 'dark' || o.themeMode === 'system';
}
export function normalizePreferences(stored: StoredPreferences): Preferences {
  return {
    themeMode: stored.themeMode,
    language: isLanguage(stored.language) ? stored.language : detectDeviceLanguage(),
  };
}
interface MinimalAsyncStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
function storage(): MinimalAsyncStorage {
  return AsyncStorage as unknown as MinimalAsyncStorage;
}
export const preferencesRepository: PreferencesRepository = {
  async getPreferences(): Promise<Preferences | null> {
    const raw = await storage().getItem(KEY_UI_PREFERENCES);
    if (raw === null) {
      return null;
    }
    const result = decode(raw, isStoredPreferences);
    return result.ok ? normalizePreferences(result.value) : null;
  },
  async savePreferences(prefs: Preferences): Promise<void> {
    await storage().setItem(KEY_UI_PREFERENCES, encode(prefs));
  },
};
