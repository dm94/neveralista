import React, {
  createContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {useColorScheme} from 'react-native';
import {makeTheme, type Theme, type ThemeMode} from './tokens';
import {
  DEFAULT_PREFERENCES,
  isPreferences,
  mergePreferences,
  type Language,
  type Preferences,
} from './preferences';
import {detectDeviceLanguage, setActiveLanguage} from '../../i18n';
import {repositories} from '../../data/repositories/repositoryFactory';
import type {PreferencesRepository} from '../../data/repositories/preferencesRepository';
export interface ThemeContextValue {
  readonly theme: Theme;
  readonly preferences: Preferences;
  readonly isLoading: boolean;
  resetPreferencesAfterClear(): Language;
  setThemeMode(mode: ThemeMode): void;
  setLanguage(language: Language): void;
}
export const ThemeContext = createContext<ThemeContextValue | null>(null);
export interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly preferencesRepository?: PreferencesRepository;
  readonly systemAppearance?: 'light' | 'dark';
}
function resolveMode(prefs: Preferences, system: 'light' | 'dark'): 'light' | 'dark' {
  return prefs.themeMode === 'light' || prefs.themeMode === 'dark' ? prefs.themeMode : system;
}
export function ThemeProvider({
  children,
  preferencesRepository,
  systemAppearance,
}: ThemeProviderProps): React.JSX.Element {
  const repo = preferencesRepository ?? repositories.preferencesRepository;
  const systemScheme = useColorScheme();
  const effectiveSystem: 'light' | 'dark' =
    systemAppearance ?? (systemScheme === 'dark' ? 'dark' : 'light');
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);
  useLayoutEffect(() => setActiveLanguage(preferences.language), [preferences.language]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stored = await repo.getPreferences();
        if (!cancelled) {
          if (stored !== null && isPreferences(stored)) {
            setPreferences(stored);
          } else {
            setPreferences({
              ...DEFAULT_PREFERENCES,
              language: detectDeviceLanguage(),
            });
          }
        }
      } catch {
        if (!cancelled) {
          setPreferences({
            ...DEFAULT_PREFERENCES,
            language: detectDeviceLanguage(),
          });
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo]);
  const updatePreferences = useCallback(
    (patch: Partial<Preferences>) => {
      setPreferences(prev => {
        const next = mergePreferences({
          ...prev,
          ...patch,
        });
        void repo.savePreferences(next).catch(() => undefined);
        return next;
      });
    },
    [repo],
  );
  const setThemeMode = useCallback(
    (mode: ThemeMode) =>
      updatePreferences({
        themeMode: mode,
      }),
    [updatePreferences],
  );
  const setLanguage = useCallback(
    (language: Language) =>
      updatePreferences({
        language,
      }),
    [updatePreferences],
  );
  const resetPreferencesAfterClear = useCallback(() => {
    const language = detectDeviceLanguage();
    setPreferences({...DEFAULT_PREFERENCES, language});
    return language;
  }, []);
  const resolved = resolveMode(preferences, effectiveSystem);
  const theme = useMemo(() => makeTheme(resolved), [resolved]);
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preferences,
      isLoading,
      resetPreferencesAfterClear,
      setThemeMode,
      setLanguage,
    }),
    [theme, preferences, isLoading, setThemeMode, setLanguage, resetPreferencesAfterClear],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
