import {useContext} from 'react';
import {ThemeContext, type ThemeContextValue} from './ThemeContext';
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error(
      'useTheme debe usarse dentro de un <ThemeProvider>. ' +
        'Envuelve tu árbol de componentes con ThemeProvider en App.tsx.',
    );
  }
  return ctx;
}
