// ─── Iconos vectoriales (NeveraLista) ────────────────────────────────────────
// Iconos del design system dibujados con Views (sin fuentes de iconos ni
// glifos de texto). Motivo: los glifos («+», «⚙», «✕», «‹», «−») dependen de
// la fuente del sistema de cada móvil — grosores, tamaños y centrados
// distintos en cada dispositivo (bug real del header del Inventario).
//
// Todos son deterministicos: tamaño y color por props, trazos redondeados,
// render idéntico en Android y web. Sin estado, sin hooks.

import React from 'react';
import { View } from 'react-native';

export interface IconProps {
  /** Tamaño del glifo en px (lado del cuadro del icono). */
  readonly size?: number;
  /** Color del trazo. */
  readonly color: string;
}

/** Más (+): dos barras cruzadas. */
export function PlusIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const offset = (size - stroke) / 2;
  const bar = { backgroundColor: color, borderRadius: stroke / 2 };
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: offset,
          left: 0,
          width: size,
          height: stroke,
          ...bar,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: offset,
          width: stroke,
          height: size,
          ...bar,
        }}
      />
    </View>
  );
}

/** Menos (−): una barra horizontal. */
export function MinusIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: (size - stroke) / 2,
          left: 0,
          width: size,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
}

/** Aspa (✕): dos barras diagonales. */
export function CloseIcon({ size = 14, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 6));
  const length = Math.sqrt(2) * (size - stroke) + stroke;
  const diagonal = {
    position: 'absolute' as const,
    top: (size - length) / 2,
    left: (size - length) / 2,
    width: length,
    height: stroke,
    backgroundColor: color,
    borderRadius: stroke / 2,
  };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[diagonal, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[diagonal, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

/** Chevron atrás (‹): esquina redondeada girada 45°. */
export function ChevronLeftIcon({
  size = 26,
  color,
}: IconProps): React.JSX.Element {
  const stroke = Math.max(2.5, size / 9);
  const box = size * 0.62;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: box,
          height: box,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: stroke * 1.6,
          transform: [{ rotate: '45deg' }],
          marginLeft: stroke * 0.8, // compensa el giro para centrar ópticamente
        }}
      />
    </View>
  );
}

/** Ajustes: tres deslizadores horizontales con perilla (sliders). */
export function SlidersIcon({ size = 22, color }: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const knob = Math.round(size * 0.32);
  const rows = [
    { y: size * (1 / 6), knobX: size * 0.2 },
    { y: size * (3 / 6), knobX: size * 0.58 },
    { y: size * (5 / 6), knobX: size * 0.34 },
  ];
  return (
    <View style={{ width: size, height: size }}>
      {rows.map((row, index) => (
        <React.Fragment key={index}>
          <View
            style={{
              position: 'absolute',
              top: row.y - stroke / 2,
              left: 0,
              width: size,
              height: stroke,
              backgroundColor: color,
              borderRadius: stroke / 2,
            }}
          />
          <View
            style={{
              position: 'absolute',
              top: row.y - knob / 2,
              left: Math.min(row.knobX, size - knob),
              width: knob,
              height: knob,
              borderRadius: knob / 2,
              backgroundColor: color,
            }}
          />
        </React.Fragment>
      ))}
    </View>
  );
}
