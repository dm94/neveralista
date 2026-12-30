import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {BarcodeIcon, CalendarIcon, CameraIcon, LockIcon} from '../components/icons';
import {useI18n} from '../i18n/useI18n';
export function PrivacyScreen({navigation}: RootStackScreenProps<'Privacy'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const sections = [
    {
      key: 'local',
      icon: <LockIcon size={18} color={theme.colors.primary} />,
      title: t('privacy.h.local'),
      body: t('privacy.p.local'),
    },
    {
      key: 'photo',
      icon: <CameraIcon size={18} color={theme.colors.primary} />,
      title: t('privacy.h.photo'),
      body: t('privacy.p.photo'),
    },
    {
      key: 'ean',
      icon: <BarcodeIcon size={18} color={theme.colors.primary} />,
      title: t('privacy.h.ean'),
      body: t('privacy.p.ean'),
    },
    {
      key: 'key',
      icon: <LockIcon size={18} color={theme.colors.primary} />,
      title: t('privacy.h.key'),
      body: t('privacy.p.key'),
    },
    {
      key: 'notif',
      icon: <CalendarIcon size={18} color={theme.colors.primary} />,
      title: t('privacy.h.notif'),
      body: t('privacy.p.notif'),
    },
  ];
  return (
    <View style={styles.screen} testID="privacy-screen">
      <Header
        title={t('privacy.title')}
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.SETTINGS)}
        maxWidth={theme.layout.readMaxWidth}
        testID="privacy-header"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.inner}>
          <Text style={styles.lead}>{t('privacy.lead')}</Text>
          {sections.map(section => (
            <Card key={section.key} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.iconTile}>{section.icon}</View>
                <View style={styles.copy}>
                  <Text style={styles.h} accessibilityRole="header">
                    {section.title}
                  </Text>
                  <Text style={styles.p}>{section.body}</Text>
                </View>
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      width: '100%',
      backgroundColor: theme.colors.bg,
    },
    content: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    inner: {
      width: '100%',
      maxWidth: theme.layout.readMaxWidth,
      alignSelf: 'center',
      gap: theme.spacing[3],
    },
    lead: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      marginBottom: theme.spacing[1],
    },
    card: {
      padding: theme.spacing[4],
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing[3],
    },
    iconTile: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    copy: {
      flex: 1,
      gap: theme.spacing[1],
      minWidth: 0,
    },
    h: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    p: {
      ...theme.typography.body,
      fontSize: 15,
      lineHeight: 23,
      color: theme.colors.onBgMuted,
    },
  });
