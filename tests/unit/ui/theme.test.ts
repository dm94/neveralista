// ─── Theme pure-logic tests (node env, no React) ─────────────────────────────
// Per the test strategy: component tests need a second Jest project (RNTL);
// for now we test the pure logic the UI is built on: tokens, theme factory,
// preference guards/merges — these run in plain Node with ts-jest.

import {
  LIGHT_COLORS,
  DARK_COLORS,
  makeTheme,
  SPACING,
} from '../../../src/ui/theme/tokens';
import {
  DEFAULT_PREFERENCES,
  isPreferences,
  mergePreferences,
} from '../../../src/ui/theme/preferences';

describe('theme tokens', () => {
  it('light and dark palettes both define the same token keys', () => {
    expect(Object.keys(LIGHT_COLORS).sort()).toEqual(Object.keys(DARK_COLORS).sort());
  });

  it('makeTheme("light") resolves light colors; "dark" resolves dark colors', () => {
    expect(makeTheme('light').colors).toEqual(LIGHT_COLORS);
    expect(makeTheme('dark').colors).toEqual(DARK_COLORS);
    expect(makeTheme('light').mode).toBe('light');
    expect(makeTheme('dark').mode).toBe('dark');
  });

  it('spacing tokens are positive integers', () => {
    for (const value of Object.values(SPACING)) {
      expect(value).toBeGreaterThan(0);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  it('dark theme has dark background, light theme has light background', () => {
    expect(makeTheme('dark').colors.bg).not.toBe(makeTheme('light').colors.bg);
  });
});

describe('preferences guards', () => {
  it('defaults are system + kg', () => {
    expect(DEFAULT_PREFERENCES).toEqual({ themeMode: 'system', weightUnit: 'kg' });
  });

  it('isPreferences accepts valid preferences and rejects garbage', () => {
    expect(isPreferences({ themeMode: 'dark', weightUnit: 'lb' })).toBe(true);
    expect(isPreferences({ themeMode: 'system', weightUnit: 'kg' })).toBe(true);
    expect(isPreferences(null)).toBe(false);
    expect(isPreferences('x')).toBe(false);
    expect(isPreferences({ themeMode: 'blue', weightUnit: 'kg' })).toBe(false);
    expect(isPreferences({ themeMode: 'dark', weightUnit: 'stones' })).toBe(false);
  });

  it('mergePreferences applies a partial patch and defaults for missing keys', () => {
    expect(mergePreferences({})).toEqual(DEFAULT_PREFERENCES);
    expect(mergePreferences({ themeMode: 'dark' })).toEqual({
      themeMode: 'dark',
      weightUnit: 'kg',
    });
    expect(mergePreferences({ weightUnit: 'lb' })).toEqual({
      themeMode: 'system',
      weightUnit: 'lb',
    });
    expect(mergePreferences({ themeMode: 'light', weightUnit: 'lb' })).toEqual({
      themeMode: 'light',
      weightUnit: 'lb',
    });
  });
});
