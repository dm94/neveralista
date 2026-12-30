// ─── AiConsent ───────────────────────────────────────────────────────────────
// Pide confirmación antes de enviar datos fuera del dispositivo:
//  - foto: se envía la foto al servicio de visión configurado.
//  - ean: se consulta el código en Open Food Facts.

import React from 'react';
import {ScrollView, StyleSheet, Text} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {Button} from './Button';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';

export interface AiConsentProps {
  readonly photo: boolean;
  readonly endpoint: string;
  readonly visible: boolean;
  readonly onCancel: () => void;
  readonly onSend: () => void;
}

export function AiConsent({
  photo,
  endpoint,
  visible,
  onCancel,
  onSend,
}: AiConsentProps): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  return (
    <BottomSheet
      title={photo ? 'Enviar foto a la IA' : 'Consultar Open Food Facts'}
      visible={visible}
      onClose={onCancel}
      testID="ai-consent">
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.text}>
          {photo
            ? 'La foto se enviará al servicio de visión que configuraste para sugerir los datos del producto. La imagen no se guarda en la app.'
            : 'El código de barras se enviará a Open Food Facts para buscar el nombre del producto.'}
          {'\n\n'}
          {endpoint}
          {'\n\n'}
          Solo se envía cuando pulsas el botón. Puedes cambiar el servicio en Ajustes o escribir los
          datos a mano.
        </Text>
      </ScrollView>
      <Button
        label={photo ? 'Enviar foto' : 'Consultar'}
        onPress={onSend}
        testID="ai-consent-send"
      />
      <Button label="Cancelar" variant="ghost" onPress={onCancel} testID="ai-consent-cancel" />
    </BottomSheet>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    body: {paddingHorizontal: theme.spacing[4], paddingBottom: theme.spacing[3]},
    text: {...theme.typography.body, color: theme.colors.onBg},
  });
