// ─── In-memory preferences (UI) ──────────────────────────────────────────────
// Implementación en memoria de PreferencesRepository para tests y para el
// entorno de test del factory (sin AsyncStorage).

import type { Preferences, PreferencesRepository } from './preferencesRepository';

/** Crea un PreferencesRepository en memoria (para tests). */
export function createInMemoryPreferencesRepository(): PreferencesRepository {
  let prefs: Preferences | null = null;
  return {
    async getPreferences(): Promise<Preferences | null> {
      return prefs;
    },
    async savePreferences(next: Preferences): Promise<void> {
      prefs = next;
    },
  };
}
