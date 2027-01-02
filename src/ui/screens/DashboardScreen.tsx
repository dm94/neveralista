import {consumeFromStock} from './consumeFromStock';
import {restoreProduct} from './inventory.logic';
import {ConsumptionSheet} from './ConsumptionSheet';
import {Toast} from '../components/Toast';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Animated, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
import {hapticLight} from '../theme/haptics';
import {repositories} from '../../data/repositories/repositoryFactory';
import {DEFAULT_APP_SETTINGS, type AppSettings, type Product} from '../../domain/types';
import type {InventoryFilter} from '../../domain/inventoryView';
import {buildDashboard} from './dashboard.logic';
import type {InventoryRow} from './inventory.logic';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {Button} from '../components/Button';
import {EmptyState} from '../components/EmptyState';
import {AlertIcon, BagIcon, CalendarIcon, CheckIcon, FridgeIcon} from '../components/icons';
import {useI18n} from '../i18n/useI18n';

export interface DashboardScreenProps {
  readonly navigation: RootStackScreenProps<'Home'>['navigation'];
  readonly onOpenInventory: (filter: InventoryFilter) => void;
  readonly onOpenShopping: () => void;
  readonly introVisible: boolean;
  readonly onDismissIntro: () => void;
}
interface StatItem {
  readonly key: string;
  readonly filter: InventoryFilter;
  readonly label: string;
  readonly count: number;
  readonly soft: string;
  readonly strong: string;
}
function StatCard({
  item,
  styles,
  onPress,
}: {
  readonly item: StatItem;
  readonly styles: ReturnType<typeof makeStyles>;
  readonly onPress: () => void;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="button"
      accessibilityLabel={`${item.label}, ${item.count}`}
      testID={`dashboard-stat-${item.key}`}
      style={[
        styles.stat,
        {
          backgroundColor: item.soft,
          borderColor: hovered || focused ? item.strong : item.soft,
          transform: [{scale: hovered ? 1.01 : 1}],
        },
        focusRing(focused, theme.colors.primary),
      ]}>
      <Text style={[styles.statCount, {color: item.strong}]}>{item.count}</Text>
      <Text style={[styles.statLabel, {color: item.strong}]}>{item.label}</Text>
    </Pressable>
  );
}
export function DashboardScreen({
  navigation,
  onOpenInventory,
  onOpenShopping,
  introVisible,
  onDismissIntro,
}: DashboardScreenProps): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pendingShopping, setPendingShopping] = useState(0);
  const entry = React.useRef(new Animated.Value(0)).current;
  const refresh = useCallback(async () => {
    setNowMs(Date.now());
    try {
      const [list, currentSettings] = await Promise.all([
        repositories.productRepository.list(),
        repositories.settingsRepository.get(),
      ]);
      setProducts(list);
      setSettings(currentSettings);
    } catch {
      // Keep the last successful inventory when the read fails.
    }
    try {
      const shopping = await repositories.shoppingRepository.list();
      setPendingShopping(shopping.filter(item => !item.purchased).length);
    } catch {
      // Keep the last successful shopping count when the read fails.
    }
  }, []);
  const [pending, setPending] = useState<Product | null>(null);
  const [undo, setUndo] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const changing = React.useRef(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!undo) {
      return;
    }
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);
  const change = async (product: Product, action: 'consume' | 'restore', value?: number) => {
    if (changing.current) {
      return;
    }
    changing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if (action === 'restore') {
        await restoreProduct(product, repositories);
      } else {
        await consumeFromStock(product, products, t, value);
      }
      setUndo(action === 'consume' && navigation.isFocused() ? product : null);
      hapticLight();
      await refresh();
    } catch {
      setFailed(true);
    } finally {
      changing.current = false;
      setBusy(false);
    }
  };
  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => setUndo(null);
    }, [refresh]),
  );
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    entry.setValue(0);
    Animated.timing(entry, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [products, entry]);
  const {summary, next} = useMemo(
    () => buildDashboard(products, settings, nowMs, t),
    [products, settings, nowMs, t],
  );
  const stats: readonly StatItem[] = [
    {
      key: 'all',
      filter: 'all',
      label: t('dashboard.total'),
      count: summary.total,
      soft: theme.colors.surfaceMuted,
      strong: theme.colors.onBg,
    },
    {
      key: 'expired',
      filter: 'expired',
      label: t('dashboard.expired'),
      count: summary.expired,
      soft: theme.colors.dangerSoft,
      strong: theme.colors.onDangerSoft,
    },
    {
      key: 'soon',
      filter: 'soon',
      label: t('dashboard.soon'),
      count: summary.soon,
      soft: theme.colors.accentSoft,
      strong: theme.colors.onAccentSoft,
    },
    {
      key: 'ok',
      filter: 'ok',
      label: t('dashboard.ok'),
      count: summary.ok,
      soft: theme.colors.primarySoft,
      strong: theme.colors.onPrimarySoft,
    },
  ];
  const openRow = useCallback(
    (row: InventoryRow) => {
      hapticLight();
      navigation.navigate(ROUTES.ADD, {productId: row.product.id});
    },
    [navigation],
  );
  const startAdd = useCallback(() => {
    onDismissIntro();
    navigation.navigate(ROUTES.ADD);
  }, [navigation, onDismissIntro]);
  const isEmpty = products.length === 0;
  return (
    <View style={styles.screen} testID="dashboard-screen">
      <Header
        title={t('dashboard.title')}
        actionIcon="plus"
        actionPrimary={true}
        onActionPress={startAdd}
        actionAccessibilityLabel={t('inventory.addProduct')}
        actionTestID="dashboard-add-button"
        secondaryActionIcon="sliders"
        onSecondaryActionPress={() => navigation.navigate(ROUTES.SETTINGS)}
        secondaryActionAccessibilityLabel={t('inventory.openSettings')}
        testID="dashboard-header"
      />
      <ScrollView contentContainerStyle={styles.content}>
        {introVisible && isEmpty && (
          <Card tone="primary" style={styles.card} testID="onboarding-card">
            <View style={styles.onboardingHeader}>
              <FridgeIcon size={26} color={theme.colors.primary} />
              <Text style={styles.cardTitle} accessibilityRole="header">
                {t('onboarding.title')}
              </Text>
            </View>
            <Text style={styles.body}>{t('onboarding.body')}</Text>
            <View style={styles.onboardingActions}>
              <Button label={t('onboarding.cta')} onPress={startAdd} testID="onboarding-cta" />
              <Button
                variant="secondary"
                label={t('onboarding.skip')}
                onPress={onDismissIntro}
                testID="onboarding-skip"
              />
            </View>
          </Card>
        )}
        <View
          style={styles.statsGrid}
          accessibilityLabel={t('dashboard.summary')}
          testID="dashboard-summary">
          {stats.map(item => (
            <StatCard
              key={item.key}
              item={item}
              styles={styles}
              onPress={() => {
                hapticLight();
                onOpenInventory(item.filter);
              }}
            />
          ))}
        </View>
        {summary.none > 0 && (
          <Button
            variant="tonal"
            label={t('dashboard.undated', {count: summary.none})}
            onPress={() => onOpenInventory('none')}
            testID="dashboard-undated"
          />
        )}
        <Card style={styles.card} testID="dashboard-shopping-card">
          <View style={styles.cardHeader}>
            <BagIcon size={20} color={theme.colors.primary} />
            <Text style={styles.cardTitle} accessibilityRole="header">
              {t('dashboard.shoppingTitle')}
            </Text>
          </View>
          <Text style={styles.body}>
            {pendingShopping > 0
              ? t('dashboard.shoppingPending', {count: pendingShopping})
              : t('dashboard.shoppingNone')}
          </Text>
          <Button
            variant="tonal"
            label={t('dashboard.openShopping')}
            onPress={onOpenShopping}
            testID="dashboard-open-shopping"
          />
        </Card>
        {isEmpty && !introVisible ? (
          <EmptyState
            icon={<FridgeIcon size={30} color={theme.colors.primary} />}
            title={t('inventory.emptyTitle')}
            message={t('inventory.emptyMessage')}
            ctaLabel={t('inventory.emptyCta')}
            onCtaPress={startAdd}
            testID="dashboard-empty-state"
          />
        ) : (
          <View style={styles.card} testID="dashboard-next-section">
            <View style={styles.cardHeader}>
              <CalendarIcon size={20} color={theme.colors.accent} />
              <Text style={styles.cardTitle} accessibilityRole="header">
                {t('dashboard.nextTitle')}
              </Text>
            </View>
            {next.length === 0 ? (
              <Text style={styles.body}>{t('dashboard.nextEmpty')}</Text>
            ) : (
              <Animated.View
                style={{
                  opacity: entry,
                  transform: [
                    {
                      translateY: entry.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 0],
                      }),
                    },
                  ],
                }}>
                {next.map((row, index) => {
                  const dotColor =
                    row.expiryStatus === 'expired'
                      ? theme.colors.danger
                      : row.expiryStatus === 'soon'
                      ? theme.colors.accent
                      : row.expiryStatus === 'ok'
                      ? theme.colors.primary
                      : theme.colors.onBgFaint;
                  const meta = [row.quantityText];
                  if (row.product.location) {
                    meta.push(t(`stock.${row.product.location}`));
                  }
                  meta.push(row.expiryText);
                  return (
                    <View
                      key={row.product.id}
                      style={[styles.nextRow, index < next.length - 1 && styles.nextRowBorder]}>
                      <Pressable
                        disabled={busy}
                        onPress={() => openRow(row)}
                        accessibilityRole="button"
                        accessibilityLabel={t('dashboard.nextA11y', {
                          name: row.product.name,
                          expiry: row.expiryText,
                        })}
                        testID={`dashboard-next-${row.product.id}`}
                        style={styles.editRow}>
                        <View
                          style={[
                            styles.nextDot,
                            {
                              backgroundColor: dotColor,
                            },
                          ]}
                        />
                        <View style={styles.nextInfo}>
                          <Text style={styles.nextName} numberOfLines={1}>
                            {row.product.name}
                          </Text>
                          <Text style={styles.nextMeta} numberOfLines={2}>
                            {meta.join(' · ')}
                          </Text>
                        </View>
                        {row.expiryStatus === 'ok' ? (
                          <CheckIcon size={18} color={theme.colors.primary} />
                        ) : row.expiryStatus === 'expired' || row.expiryStatus === 'soon' ? (
                          <AlertIcon size={18} color={dotColor} />
                        ) : null}
                      </Pressable>
                      <Button
                        size="sm"
                        variant="tonal"
                        disabled={busy}
                        label={t('inventory.consume')}
                        accessibilityLabel={t('inventory.consumeA11y', {name: row.product.name})}
                        testID={`dashboard-consume-${row.product.id}`}
                        onPress={() => {
                          const {product} = row;
                          if (product.unit === 'unit' || product.unit === 'pack') {
                            void change(product, 'consume');
                          } else {
                            setPending(product);
                          }
                        }}
                      />
                    </View>
                  );
                })}
              </Animated.View>
            )}
          </View>
        )}
      </ScrollView>
      {undo && (
        <Button
          testID="dashboard-undo"
          disabled={busy}
          label={t('inventory.undo', {name: undo.name})}
          onPress={() => {
            void change(undo, 'restore');
          }}
        />
      )}
      {pending && (
        <ConsumptionSheet
          product={pending}
          onClose={() => setPending(null)}
          onConfirm={value => {
            void change(pending, 'consume', value);
          }}
        />
      )}
      {failed && (
        <Toast
          visible
          variant="error"
          message={t('inventory.changeFailed')}
          onDismiss={() => setFailed(false)}
        />
      )}
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      minHeight: 0,
      width: '100%',
      backgroundColor: theme.colors.bg,
    },
    content: {
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
      gap: theme.spacing[4],
    },
    card: {
      gap: theme.spacing[3],
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    cardTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      flex: 1,
    },
    body: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    stat: {
      flexGrow: 1,
      flexBasis: 140,
      minHeight: 84,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[3],
      justifyContent: 'center',
      gap: 2,
      cursor: 'pointer',
    },
    statCount: {
      ...theme.typography.h1,
      fontVariant: ['tabular-nums'],
    },
    statLabel: {
      ...theme.typography.label,
      fontWeight: '600',
    },
    onboardingHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    onboardingActions: {
      gap: theme.spacing[2],
    },
    editRow: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      minHeight: 48,
    },
    nextRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      paddingVertical: theme.spacing[3],
      minHeight: 44,
      cursor: 'pointer',
    },
    nextRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline,
    },
    nextDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    nextInfo: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    nextName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    nextMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
  });
