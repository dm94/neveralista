import {useCallback, useMemo, useState} from 'react';
import {Platform, useWindowDimensions, type ViewStyle} from 'react-native';
import {useTheme} from './useTheme';

export interface InteractionState {
  readonly hovered: boolean;
  readonly focused: boolean;
  readonly hoverHandlers: {
    readonly onHoverIn: () => void;
    readonly onHoverOut: () => void;
  };
  readonly focusHandlers: {
    readonly onFocus: () => void;
    readonly onBlur: () => void;
  };
}

export function useInteraction(): InteractionState {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const onHoverIn = useCallback(() => setHovered(true), []);
  const onHoverOut = useCallback(() => setHovered(false), []);
  const onFocus = useCallback(() => setFocused(true), []);
  const onBlur = useCallback(() => setFocused(false), []);
  return useMemo(
    () => ({
      hovered,
      focused,
      hoverHandlers: {
        onHoverIn,
        onHoverOut,
      },
      focusHandlers: {
        onFocus,
        onBlur,
      },
    }),
    [hovered, focused, onHoverIn, onHoverOut, onFocus, onBlur],
  );
}

export function focusRing(focused: boolean, color: string): ViewStyle | undefined {
  if (!focused || Platform.OS !== 'web') {
    return undefined;
  }
  return {
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineColor: color,
    outlineOffset: 2,
  } as unknown as ViewStyle;
}

export function useResponsive(): {
  readonly width: number;
  readonly isWide: boolean;
  readonly isCompact: boolean;
  readonly isRowCard: boolean;
} {
  const {width} = useWindowDimensions();
  const {theme} = useTheme();
  return useMemo(
    () => ({
      width,
      isWide: width >= theme.layout.wideBreakpoint,
      isCompact: width < 600,
      isRowCard: width >= 720,
    }),
    [width, theme.layout.wideBreakpoint],
  );
}

export function contentPadding(theme: {
  readonly spacing: {readonly 4: number; readonly 5: number};
}): number {
  return theme.spacing[4];
}
