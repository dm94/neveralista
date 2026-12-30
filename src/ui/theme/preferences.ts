// ─── User preferences (UI-facing helpers) ─────────────────────────────────────
// The persistence shape lives in `src/data/repositories/types.ts` so the data
// layer can implement it without depending on UI code. This module adds the UI
// helpers: defaults, type guard, and a safe merge that falls back to defaults
// when keys are missing.

import type {Language, Preferences} from '../../data/repositories/preferencesRepository';
import type {ThemeMode} from './tokens';

export type {Language, Preferences};

export const DEFAULT_PREFERENCES: Preferences = {
  themeMode: 'system',
  language: 'es',
} as const;

export function isPreferences(value: unknown): value is Preferences {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const v = value as Record<string, unknown>;
  const okMode = v.themeMode === 'light' || v.themeMode === 'dark' || v.themeMode === 'system';
  const okLanguage = v.language === 'es' || v.language === 'en';
  return okMode && okLanguage;
}

/**
 * Merge a partial patch over the existing preferences, falling back to
 * DEFAULT_PREFERENCES for any missing key. Used by ThemeProvider to apply
 * single-field updates without losing the rest of the state.
 */
export function mergePreferences(patch: Partial<Preferences>): Preferences {
  return {
    themeMode: (patch.themeMode ?? DEFAULT_PREFERENCES.themeMode) as ThemeMode,
    language: (patch.language ?? DEFAULT_PREFERENCES.language) as Language,
  };
}
