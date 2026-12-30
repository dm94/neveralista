// ─── Preferences (UI: tema claro/oscuro/sistema) ─────────────────────────────
// Preferencias de apariencia que consume ThemeProvider. Es una pieza de UI
// (no del dominio NeveraLista), por eso vive aquí y en una clave propia.
//
// El esqueleto original implementaba esto dentro de AsyncStorageRepository;
// se extrae a su propio archivo para que los repositorios del MVP
// (products/ean/settings) queden limpios.

import AsyncStorage from '@react-native-async-storage/async-storage';
import {decode, encode} from '../storage/serializer';
import {KEY_UI_PREFERENCES} from '../storage/keys';

/** Unidad de peso (solo se usa como preferencia de UI heredada del diseño). */
export type WeightUnit = 'kg' | 'lb';

/** Preferencias de apariencia persistidas por ThemeProvider. */
export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly weightUnit: WeightUnit;
}

/** Persistencia de las preferencias de UI. */
export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}

// ─── Guard ───────────────────────────────────────────────────────────────────

/** Guard estructural compartido con ui/theme/preferences.ts. */
export function isPreferencesShape(v: unknown): v is Preferences {
  if (typeof v !== 'object' || v === null) {
    return false;
  }
  const o = v as Record<string, unknown>;
  const okMode = o.themeMode === 'light' || o.themeMode === 'dark' || o.themeMode === 'system';
  const okUnit = o.weightUnit === 'kg' || o.weightUnit === 'lb';
  return okMode && okUnit;
}

// ─── Implementación AsyncStorage ─────────────────────────────────────────────

/** Interfaz mínima de AsyncStorage usada aquí y por el mock de tests. */
interface MinimalAsyncStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

function storage(): MinimalAsyncStorage {
  return AsyncStorage as unknown as MinimalAsyncStorage;
}

/** Implementación por defecto sobre AsyncStorage (blob único en KEY_UI_PREFERENCES). */
export const preferencesRepository: PreferencesRepository = {
  async getPreferences(): Promise<Preferences | null> {
    const raw = await storage().getItem(KEY_UI_PREFERENCES);
    if (raw === null) {
      return null;
    }
    const result = decode(raw, isPreferencesShape);
    return result.ok ? result.value : null;
  },

  async savePreferences(prefs: Preferences): Promise<void> {
    await storage().setItem(KEY_UI_PREFERENCES, encode(prefs));
  },
};
