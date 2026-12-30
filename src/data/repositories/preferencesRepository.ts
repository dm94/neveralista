// ─── Preferences (UI: tema claro/oscuro/sistema) ─────────────────────────────
// Preferencias de apariencia que consume ThemeProvider. Es una pieza de UI
// (no del dominio NeveraLista), por eso vive aquí y en una clave propia.
//
// El esqueleto original implementaba esto dentro de AsyncStorageRepository;
// se extrae a su propio archivo para que los repositorios del MVP
// (products/ean/settings) queden limpios.

import AsyncStorage from '@react-native-async-storage/async-storage';
import {detectDeviceLanguage, isLanguage, type Language} from '../../i18n';
import {decode, encode} from '../storage/serializer';
import {KEY_UI_PREFERENCES} from '../storage/keys';

export type {Language};

/** Preferencias de apariencia e idioma persistidas por ThemeProvider. */
export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly language: Language;
}

/** Forma en disco: `language` puede faltar en versiones anteriores. */
interface StoredPreferences {
  readonly themeMode: Preferences['themeMode'];
  readonly language?: unknown;
}

/** Persistencia de las preferencias de UI. */
export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}

// ─── Guard ───────────────────────────────────────────────────────────────────

/** Guard del blob en disco (acepta blobs antiguos sin `language`). */
function isStoredPreferences(v: unknown): v is StoredPreferences {
  if (typeof v !== 'object' || v === null) {
    return false;
  }
  const o = v as Record<string, unknown>;
  return o.themeMode === 'light' || o.themeMode === 'dark' || o.themeMode === 'system';
}

/** Normaliza el blob añadiendo el idioma del dispositivo si falta. */
export function normalizePreferences(stored: StoredPreferences): Preferences {
  return {
    themeMode: stored.themeMode,
    language: isLanguage(stored.language) ? stored.language : detectDeviceLanguage(),
  };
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
    const result = decode(raw, isStoredPreferences);
    return result.ok ? normalizePreferences(result.value) : null;
  },

  async savePreferences(prefs: Preferences): Promise<void> {
    await storage().setItem(KEY_UI_PREFERENCES, encode(prefs));
  },
};
