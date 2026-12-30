// ─── PrivacyScreen (NeveraLista) ─────────────────────────────────────────────
// Política de privacidad visible dentro de la app.

import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {Header} from '../components/Header';

export function PrivacyScreen({navigation}: RootStackScreenProps<'Privacy'>): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.screen} testID="privacy-screen">
      <Header
        title="Privacidad"
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.SETTINGS)}
        testID="privacy-header"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h}>Datos en el dispositivo</Text>
        <Text style={styles.p}>
          El inventario, el historial de códigos de barras y los ajustes se guardan solo en este
          dispositivo. La app no tiene servidor propio ni cuentas de usuario. Si desinstalas la app
          o usas «Borrar datos locales» en Ajustes, esos datos se eliminan.
        </Text>

        <Text style={styles.h}>Reconocimiento de fotos</Text>
        <Text style={styles.p}>
          Cuando confirmas el envío de una foto, la imagen se envía al servicio de visión que
          configures (por defecto api.openai.com). Ese servicio procesa la foto según su propia
          política. NeveraLista no guarda copia de la foto ni registra la API key. La URL debe usar
          HTTPS.
        </Text>

        <Text style={styles.h}>Códigos de barras</Text>
        <Text style={styles.p}>
          Si el código no está en la base local, y confirmas la consulta, el código EAN se envía a
          Open Food Facts (world.openfoodfacts.org). Si no confirmas, no se envía nada.
        </Text>

        <Text style={styles.h}>API key</Text>
        <Text style={styles.p}>
          En Android la API key se cifra con Android Keystore antes de guardarse. En web queda solo
          en la memoria de la página y se pierde al cerrarla.
        </Text>

        <Text style={styles.h}>Avisos</Text>
        <Text style={styles.p}>
          En Android las notificaciones de caducidad se programan de forma local. No se envía ningún
          dato para ellas.
        </Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {flex: 1, backgroundColor: theme.colors.bg},
    content: {padding: theme.spacing[4], gap: theme.spacing[2]},
    h: {...theme.typography.h3, color: theme.colors.onBg, marginTop: theme.spacing[2]},
    p: {...theme.typography.body, color: theme.colors.onBgMuted},
  });
