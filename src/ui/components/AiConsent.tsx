import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {Button} from './Button';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {useI18n} from '../i18n/useI18n';
import {LockIcon} from './icons';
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
      <View style={styles.body}>
        <Text style={styles.text}>{photo ? t('consent.photoBody') : t('consent.eanBody')}</Text>
        <View style={styles.endpoint}>
          <LockIcon size={16} color={theme.colors.onBgMuted} />
          <Text selectable={true} style={styles.endpointText}>
            {endpoint}
          </Text>
        </View>
        <Text style={styles.footer}>{t('consent.footer')}</Text>
      </View>
      <View style={styles.actions}>
        <Button
          label={photo ? t('consent.sendPhoto') : t('consent.consult')}
          onPress={onSend}
          testID="ai-consent-send"
        />
        <Button
          label={t('common.cancel')}
          variant="secondary"
          onPress={onCancel}
          testID="ai-consent-cancel"
        />
      </View>
    </BottomSheet>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    body: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[3],
    },
    text: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    endpoint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    endpointText: {
      ...theme.typography.caption,
      color: theme.colors.onBg,
      flex: 1,
      fontWeight: '600',
    },
    footer: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      lineHeight: 18,
    },
    actions: {
      paddingHorizontal: theme.spacing[5],
      paddingTop: theme.spacing[4],
      gap: theme.spacing[2],
    },
  });
