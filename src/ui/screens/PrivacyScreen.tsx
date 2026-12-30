// ─── PrivacyScreen (NeveraLista) ─────────────────────────────────────────────
// Política de privacidad visible dentro de la app.

import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {Header} from '../components/Header';
import {useI18n} from '../i18n/useI18n';

export function PrivacyScreen({navigation}: RootStackScreenProps<'Privacy'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  return (
    <View style={styles.screen} testID="privacy-screen">
      <Header
        title={t('privacy.title')}
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.SETTINGS)}
        testID="privacy-header"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h}>{t('privacy.h.local')}</Text>
        <Text style={styles.p}>{t('privacy.p.local')}</Text>

        <Text style={styles.h}>{t('privacy.h.photo')}</Text>
        <Text style={styles.p}>{t('privacy.p.photo')}</Text>

        <Text style={styles.h}>{t('privacy.h.ean')}</Text>
        <Text style={styles.p}>{t('privacy.p.ean')}</Text>

        <Text style={styles.h}>{t('privacy.h.key')}</Text>
        <Text style={styles.p}>{t('privacy.p.key')}</Text>

        <Text style={styles.h}>{t('privacy.h.notif')}</Text>
        <Text style={styles.p}>{t('privacy.p.notif')}</Text>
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
