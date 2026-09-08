// ─── Demo visual de los iconos vectoriales (solo para verificación) ──────────
// Renderiza cada icono sobre los fondos reales del tema para inspección
// con captura de pantalla. No forma parte del bundle de la app.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  PlusIcon,
  MinusIcon,
  CloseIcon,
  ChevronLeftIcon,
  SlidersIcon,
} from '../src/ui/components/icons';
import { ThemeProvider } from '../src/ui/theme/ThemeContext';
import { useTheme } from '../src/ui/theme/useTheme';

function Row({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 12 }}>
      {children}
      <Text style={{ color: theme.colors.onBg, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

function Gallery(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, padding: 16 }}>
      <Text style={{ color: theme.colors.onBg, fontSize: 18, fontWeight: '700' }}>
        Iconos vectoriales — claro
      </Text>
      <Row label="Plus 22 (header)">
        <View style={styles.tileLight}>
          <PlusIcon size={22} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Sliders 22 (header ajustes)">
        <View style={styles.tileLight}>
          <SlidersIcon size={22} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Chevron 26 (atrás)">
        <View style={styles.tileLight}>
          <ChevronLeftIcon size={26} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Plus/Minus 20 (stepper)">
        <View style={styles.tileLight}>
          <MinusIcon size={20} color={theme.colors.primary} />
        </View>
        <View style={styles.tileLight}>
          <PlusIcon size={20} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Close 14 (input) y 12 (chip)">
        <View style={styles.tileLight}>
          <CloseIcon size={14} color={theme.colors.onBgMuted} />
        </View>
        <View style={styles.tileLight}>
          <CloseIcon size={12} color={theme.colors.onBg} />
        </View>
      </Row>
      <Text style={{ color: theme.colors.onBg, fontSize: 18, fontWeight: '700', marginTop: 12 }}>
        Header simulado (como el Inventario)
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 56,
          paddingHorizontal: 12,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.outline,
          backgroundColor: theme.colors.bg,
        }}
      >
        <View style={{ minWidth: 44, alignItems: 'flex-start' }}>
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <ChevronLeftIcon size={26} color={theme.colors.primary} />
          </View>
        </View>
        <Text style={{ flex: 1, textAlign: 'center', color: theme.colors.onBg, fontSize: 17, fontWeight: '600' }}>
          Inventario
        </Text>
        <View style={{ minWidth: 44, alignItems: 'flex-end', flexDirection: 'row', gap: 4 }}>
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <SlidersIcon size={22} color={theme.colors.primary} />
          </View>
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <PlusIcon size={22} color={theme.colors.primary} />
          </View>
        </View>
      </View>
      <Text style={{ color: theme.colors.onBgMuted, fontSize: 12, marginTop: 8 }}>
        Los iconos deben verse con trazo uniforme, mismo tamaño aparente y
        centrados en sus cajas de 40 px.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tileLight: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5D9D5',
  },
});

export default function IconsDemo(): React.JSX.Element {
  return (
    <ThemeProvider>
      <Gallery />
    </ThemeProvider>
  );
}
