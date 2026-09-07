// ─── useTheme hook ────────────────────────────────────────────────────────────
// Thin accessor over the ThemeContext. Components import this instead of
// reaching for `useContext` directly so that:
//
//   1. TypeScript narrows the returned object to `Theme` (no nullability dance).
//   2. A missing provider becomes a single, descriptive error instead of a
//      silent "theme is undefined" downstream.

import { useContext } from 'react';
import { ThemeContext, type ThemeContextValue } from './ThemeContext';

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
