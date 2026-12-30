export type ThemeMode = 'light' | 'dark' | 'system';
export interface ColorTokens {
  readonly bg: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly onBg: string;
  readonly onBgMuted: string;
  readonly onBgFaint: string;
  readonly primary: string;
  readonly primaryPressed: string;
  readonly onPrimary: string;
  readonly primarySoft: string;
  readonly onPrimarySoft: string;
  readonly danger: string;
  readonly onDanger: string;
  readonly dangerSoft: string;
  readonly onDangerSoft: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly accentSoft: string;
  readonly onAccentSoft: string;
  readonly outline: string;
  readonly outlineStrong: string;
  readonly skeleton: string;
  readonly overlay: string;
}
export const LIGHT_COLORS: ColorTokens = {
  bg: '#F5F5EF',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEE7',
  onBg: '#17201A',
  onBgMuted: '#4E5A52',
  onBgFaint: '#66726A',
  primary: '#1D6B46',
  primaryPressed: '#155237',
  onPrimary: '#FFFFFF',
  primarySoft: '#E1F0E6',
  onPrimarySoft: '#0E4A2D',
  danger: '#B42318',
  onDanger: '#FFFFFF',
  dangerSoft: '#FCE9E7',
  onDangerSoft: '#8A1C13',
  accent: '#A8530A',
  onAccent: '#FFFFFF',
  accentSoft: '#FDF0DC',
  onAccentSoft: '#7A3B05',
  outline: '#DCE1D9',
  outlineStrong: '#C3CCC1',
  skeleton: '#E5E9E1',
  overlay: 'rgba(16, 24, 18, 0.48)',
} as const;
export const DARK_COLORS: ColorTokens = {
  bg: '#0F1411',
  surface: '#181F1A',
  surfaceMuted: '#202822',
  onBg: '#F0F4EF',
  onBgMuted: '#B5C0B7',
  onBgFaint: '#8E9C91',
  primary: '#63D49B',
  primaryPressed: '#7BE0AC',
  onPrimary: '#062415',
  primarySoft: '#1B3527',
  onPrimarySoft: '#A7E9C6',
  danger: '#FF9E96',
  onDanger: '#3B0907',
  dangerSoft: '#3A1D1B',
  onDangerSoft: '#FFB4AC',
  accent: '#F5B45A',
  onAccent: '#2B1900',
  accentSoft: '#33260F',
  onAccentSoft: '#FFD49A',
  outline: '#2B352E',
  outlineStrong: '#3C4A40',
  skeleton: '#242D27',
  overlay: 'rgba(0, 0, 0, 0.62)',
} as const;
export interface TypographyTokens {
  readonly display: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '700';
  };
  readonly h1: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '700';
  };
  readonly h2: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '700';
  };
  readonly h3: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
  readonly body: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '400';
  };
  readonly bodyStrong: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
  readonly label: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '500';
  };
  readonly caption: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '400';
  };
  readonly numeric: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
}
export const TYPOGRAPHY: TypographyTokens = {
  display: {
    fontSize: 56,
    lineHeight: 60,
    fontWeight: '700',
  },
  h1: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
  },
  h2: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
  },
  h3: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  },
  bodyStrong: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '400',
  },
  numeric: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
  },
} as const;
export interface SpacingTokens {
  readonly 1: number;
  readonly 2: number;
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
  readonly 6: number;
  readonly 7: number;
  readonly 8: number;
}
export const SPACING: SpacingTokens = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
  7: 40,
  8: 48,
} as const;
export interface RadiusTokens {
  readonly sm: number;
  readonly md: number;
  readonly lg: number;
  readonly pill: number;
}
export const RADIUS: RadiusTokens = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;
export interface ShadowTokens {
  readonly 0: {
    readonly shadowColor: string;
    readonly shadowOffset: {
      readonly width: number;
      readonly height: number;
    };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 1: {
    readonly shadowColor: string;
    readonly shadowOffset: {
      readonly width: number;
      readonly height: number;
    };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 2: {
    readonly shadowColor: string;
    readonly shadowOffset: {
      readonly width: number;
      readonly height: number;
    };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 3: {
    readonly shadowColor: string;
    readonly shadowOffset: {
      readonly width: number;
      readonly height: number;
    };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
}
function makeShadows(opacity: number): Omit<ShadowTokens, 0> {
  return {
    1: {
      shadowColor: '#0B1A12',
      shadowOffset: {
        width: 0,
        height: 1,
      },
      shadowOpacity: opacity,
      shadowRadius: 3,
      elevation: 2,
    },
    2: {
      shadowColor: '#0B1A12',
      shadowOffset: {
        width: 0,
        height: 4,
      },
      shadowOpacity: opacity * 1.3,
      shadowRadius: 12,
      elevation: 4,
    },
    3: {
      shadowColor: '#0B1A12',
      shadowOffset: {
        width: 0,
        height: 8,
      },
      shadowOpacity: opacity * 1.7,
      shadowRadius: 24,
      elevation: 8,
    },
  };
}
export const LIGHT_SHADOWS: ShadowTokens = {
  0: {
    shadowColor: '#0B1A12',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  ...makeShadows(0.07),
} as const;
export const DARK_SHADOWS: ShadowTokens = {
  0: {
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  ...makeShadows(0.24),
} as const;
export interface LayoutTokens {
  readonly contentMaxWidth: number;
  readonly formMaxWidth: number;
  readonly readMaxWidth: number;
  readonly wideBreakpoint: number;
  readonly sidebarWidth: number;
}
export const LAYOUT: LayoutTokens = {
  contentMaxWidth: 960,
  formMaxWidth: 680,
  readMaxWidth: 760,
  wideBreakpoint: 920,
  sidebarWidth: 248,
} as const;
export interface Theme {
  readonly mode: ThemeMode;
  readonly colors: ColorTokens;
  readonly typography: TypographyTokens;
  readonly spacing: SpacingTokens;
  readonly radius: RadiusTokens;
  readonly shadows: ShadowTokens;
  readonly layout: LayoutTokens;
}
export function makeTheme(mode: 'light' | 'dark'): Theme {
  return {
    mode,
    colors: mode === 'light' ? LIGHT_COLORS : DARK_COLORS,
    typography: TYPOGRAPHY,
    spacing: SPACING,
    radius: RADIUS,
    shadows: mode === 'light' ? LIGHT_SHADOWS : DARK_SHADOWS,
    layout: LAYOUT,
  };
}
