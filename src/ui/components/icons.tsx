import React from 'react';
import {View} from 'react-native';

export interface IconProps {
  readonly size?: number;
  readonly color: string;
}

function Frame({
  size,
  children,
  center = false,
}: {
  readonly size: number;
  readonly children: React.ReactNode;
  readonly center?: boolean;
}): React.JSX.Element {
  return (
    <View
      aria-hidden={true}
      style={{
        width: size,
        height: size,
        alignItems: center ? 'center' : undefined,
        justifyContent: center ? 'center' : undefined,
      }}>
      {children}
    </View>
  );
}

export function PlusIcon({size = 22, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const offset = (size - stroke) / 2;
  const bar = {
    backgroundColor: color,
    borderRadius: stroke / 2,
  };
  return (
    <Frame size={size}>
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
    </Frame>
  );
}

export function MinusIcon({size = 22, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <Frame size={size}>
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
    </Frame>
  );
}

export function CloseIcon({size = 14, color}: IconProps): React.JSX.Element {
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
    <Frame size={size}>
      <View
        style={[
          diagonal,
          {
            transform: [
              {
                rotate: '45deg',
              },
            ],
          },
        ]}
      />
      <View
        style={[
          diagonal,
          {
            transform: [
              {
                rotate: '-45deg',
              },
            ],
          },
        ]}
      />
    </Frame>
  );
}

export function ChevronLeftIcon({size = 26, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, size / 9);
  const box = size * 0.56;
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width: box,
          height: box,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: stroke * 1.6,
          transform: [
            {
              rotate: '45deg',
            },
          ],
          marginLeft: stroke * 0.8,
        }}
      />
    </Frame>
  );
}

export function ChevronRightIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, size / 9);
  const box = size * 0.56;
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width: box,
          height: box,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomRightRadius: stroke * 1.6,
          transform: [
            {
              rotate: '-45deg',
            },
          ],
          marginRight: stroke * 0.8,
        }}
      />
    </Frame>
  );
}

export function CheckIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 8));
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width: size * 0.3,
          height: size * 0.54,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomRightRadius: stroke * 1.4,
          transform: [
            {
              rotate: '45deg',
            },
          ],
          marginTop: -size * 0.08,
        }}
      />
    </Frame>
  );
}

export function SlidersIcon({size = 22, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  const knob = Math.round(size * 0.32);
  const rows = [
    {
      y: size * (1 / 6),
      knobX: size * 0.2,
    },
    {
      y: size * (3 / 6),
      knobX: size * 0.58,
    },
    {
      y: size * (5 / 6),
      knobX: size * 0.34,
    },
  ];
  return (
    <Frame size={size}>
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
    </Frame>
  );
}

export function SearchIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 9));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: size * 0.08,
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: size * 0.31,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: stroke,
          height: size * 0.34,
          borderRadius: stroke / 2,
          backgroundColor: color,
          right: size * 0.12,
          bottom: size * 0.08,
          transform: [
            {
              rotate: '-45deg',
            },
          ],
        }}
      />
    </Frame>
  );
}

export function FridgeIcon({size = 24, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  const width = size * 0.62;
  const height = size * 0.9;
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width,
          height,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.14,
        }}>
        <View
          style={{
            position: 'absolute',
            top: height * 0.34,
            left: 0,
            right: 0,
            height: stroke,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: height * 0.11,
            right: size * 0.11,
            width: stroke,
            height: height * 0.16,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: height * 0.46,
            right: size * 0.11,
            width: stroke,
            height: height * 0.24,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
      </View>
    </Frame>
  );
}

export function HomeIcon({size = 24, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          width: size * 0.82,
          height: size * 0.72,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          marginTop: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.14,
          width: size * 0.34,
          height: size * 0.4,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.12,
          borderTopRightRadius: size * 0.12,
        }}
      />
    </Frame>
  );
}

export function BagIcon({size = 24, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: size * 0.29,
          width: size * 0.42,
          height: size * 0.34,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.21,
          borderTopRightRadius: size * 0.21,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.3,
          left: size * 0.14,
          width: size * 0.72,
          height: size * 0.62,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
        }}
      />
    </Frame>
  );
}

export function CameraIcon({size = 24, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.2,
          left: size * 0.06,
          width: size * 0.88,
          height: size * 0.64,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.16,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.09,
          left: size * 0.32,
          width: size * 0.36,
          height: size * 0.16,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.08,
          borderTopRightRadius: size * 0.08,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.37,
          left: size * 0.34,
          width: size * 0.32,
          height: size * 0.32,
          borderRadius: size * 0.16,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.32,
          right: size * 0.16,
          width: stroke,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
    </Frame>
  );
}

export function BarcodeIcon({size = 24, color}: IconProps): React.JSX.Element {
  const bars = [0.58, 0.9, 0.44, 0.74, 0.96, 0.52, 0.82, 0.4];
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: Math.max(1.5, size * 0.065),
          height: size * 0.72,
        }}>
        {bars.map((height, index) => (
          <View
            key={index}
            style={{
              width: Math.max(1.5, size * 0.07),
              height: size * 0.72 * height,
              backgroundColor: color,
              borderRadius: 1,
            }}
          />
        ))}
      </View>
    </Frame>
  );
}

export function TrashIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.1,
          left: size * 0.34,
          width: size * 0.32,
          height: size * 0.16,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.06,
          borderTopRightRadius: size * 0.06,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.22,
          left: size * 0.14,
          width: size * 0.72,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.34,
          left: size * 0.2,
          width: size * 0.6,
          height: size * 0.56,
          borderWidth: stroke,
          borderTopWidth: 0,
          borderColor: color,
          borderBottomLeftRadius: size * 0.12,
          borderBottomRightRadius: size * 0.12,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: size * 0.14,
        }}>
        <View
          style={{
            width: stroke,
            height: size * 0.28,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            width: stroke,
            height: size * 0.28,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
      </View>
    </Frame>
  );
}

export function EditIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width: size * 0.62,
          height: size * 0.2,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.05,
          borderBottomLeftRadius: 0,
          transform: [
            {
              rotate: '-45deg',
            },
          ],
        }}
      />
    </Frame>
  );
}

export function AlertIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 10));
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width: size * 0.9,
          height: size * 0.9,
          borderRadius: size * 0.45,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View
          style={{
            width: stroke,
            height: size * 0.28,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            width: stroke,
            height: stroke,
            borderRadius: stroke / 2,
            backgroundColor: color,
            marginTop: size * 0.08,
          }}
        />
      </View>
    </Frame>
  );
}

export function CalendarIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  const width = size * 0.84;
  const height = size * 0.78;
  return (
    <Frame size={size} center={true}>
      <View
        style={{
          width,
          height,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.14,
          marginTop: size * 0.08,
        }}>
        <View
          style={{
            position: 'absolute',
            top: height * 0.26,
            left: 0,
            right: 0,
            height: stroke,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: -size * 0.12,
            left: size * 0.18,
            width: stroke,
            height: size * 0.26,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: -size * 0.12,
            right: size * 0.18,
            width: stroke,
            height: size * 0.26,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
      </View>
    </Frame>
  );
}

export function LockIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: size * 0.27,
          width: size * 0.46,
          height: size * 0.44,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.23,
          borderTopRightRadius: size * 0.23,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.42,
          left: size * 0.16,
          width: size * 0.68,
          height: size * 0.5,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: size * 0.12,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View
          style={{
            width: stroke,
            height: stroke,
            borderRadius: stroke / 2,
            backgroundColor: color,
          }}
        />
      </View>
    </Frame>
  );
}

export function DownloadIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.08,
          left: size * 0.14,
          width: size * 0.72,
          height: size * 0.34,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.1,
          borderBottomRightRadius: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.08,
          left: (size - stroke) / 2,
          width: stroke,
          height: size * 0.42,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.36,
          left: size * 0.35,
          width: size * 0.3,
          height: size * 0.3,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [
            {
              rotate: '45deg',
            },
          ],
        }}
      />
    </Frame>
  );
}

export function UploadIcon({size = 20, color}: IconProps): React.JSX.Element {
  const stroke = Math.max(2, Math.round(size / 11));
  return (
    <Frame size={size}>
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.08,
          left: size * 0.14,
          width: size * 0.72,
          height: size * 0.34,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: size * 0.1,
          borderBottomRightRadius: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.24,
          left: (size - stroke) / 2,
          width: stroke,
          height: size * 0.4,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.18,
          left: size * 0.35,
          width: size * 0.3,
          height: size * 0.3,
          borderLeftWidth: stroke,
          borderTopWidth: stroke,
          borderColor: color,
          transform: [
            {
              rotate: '45deg',
            },
          ],
        }}
      />
    </Frame>
  );
}
