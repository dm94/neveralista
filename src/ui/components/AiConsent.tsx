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
import {useI18n} from '../i18n/useI18n';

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
  const {t} = useI18n();
  const styles = makeStyles(theme);
  return (
    <BottomSheet
      title={photo ? t('consent.photoTitle') : t('consent.eanTitle')}
      visible={visible}
      onClose={onCancel}
      testID="ai-consent">
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.text}>
          {photo ? t('consent.photoBody') : t('consent.eanBody')}
          {'\n\n'}
          {endpoint}
          {'\n\n'}
          {t('consent.footer')}
        </Text>
      </ScrollView>
      <Button
        label={photo ? t('consent.sendPhoto') : t('consent.consult')}
        onPress={onSend}
        testID="ai-consent-send"
      />
      <Button
        label={t('common.cancel')}
        variant="ghost"
        onPress={onCancel}
        testID="ai-consent-cancel"
      />
    </BottomSheet>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    body: {paddingHorizontal: theme.spacing[4], paddingBottom: theme.spacing[3]},
    text: {...theme.typography.body, color: theme.colors.onBg},
  });
