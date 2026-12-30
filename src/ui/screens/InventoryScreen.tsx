import {scheduleReminders} from '../../services/reminders';
import {displayDate} from './addProduct.logic';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, SectionList, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {useResponsive} from '../theme/interaction';
import {repositories} from '../../data/repositories/repositoryFactory';
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type ExpiryStatus,
  type Product,
} from '../../domain/types';
import {
  buildInventoryRows,
  consumeProduct,
  countInventoryStatuses,
  filterInventoryRows,
  groupInventoryRowsByStatus,
  removeProduct,
  type InventoryFilter,
  type InventoryRow,
} from './inventory.logic';
import {createShoppingItem} from '../../domain/shopping';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {Button} from '../components/Button';
import {IconButton} from '../components/IconButton';
import {EmptyState} from '../components/EmptyState';
import {Toast} from '../components/Toast';
import {BottomSheet} from '../components/BottomSheet';
import {TextInput} from '../components/TextInput';
import {Chip} from '../components/Chip';
import {
  AlertIcon,
  BagIcon,
  CalendarIcon,
  CheckIcon,
  FridgeIcon,
  SearchIcon,
  TrashIcon,
} from '../components/icons';
import {useI18n} from '../i18n/useI18n';
import type {TFunction} from '../../i18n';
interface InventorySection {
  readonly key: ExpiryStatus;
  readonly title: string;
  readonly data: InventoryRow[];
}
interface StatusMeta {
  readonly background: string;
  readonly foreground: string;
  readonly icon: React.ReactNode;
}
function statusMeta(status: ExpiryStatus, theme: Theme): StatusMeta {
  switch (status) {
    case 'expired':
      return {
        background: theme.colors.dangerSoft,
        foreground: theme.colors.onDangerSoft,
        icon: <AlertIcon size={20} color={theme.colors.danger} />,
      };
    case 'soon':
      return {
        background: theme.colors.accentSoft,
        foreground: theme.colors.onAccentSoft,
        icon: <CalendarIcon size={20} color={theme.colors.accent} />,
      };
    case 'ok':
      return {
        background: theme.colors.primarySoft,
        foreground: theme.colors.onPrimarySoft,
        icon: <CheckIcon size={20} color={theme.colors.primary} />,
      };
    case 'none':
      return {
        background: theme.colors.surfaceMuted,
        foreground: theme.colors.onBgMuted,
        icon: <CalendarIcon size={20} color={theme.colors.onBgMuted} />,
      };
  }
}
function sectionTitle(status: ExpiryStatus, t: TFunction): string {
  switch (status) {
    case 'expired':
      return t('inventory.section.expired');
    case 'soon':
      return t('inventory.section.soon');
    case 'ok':
      return t('inventory.section.ok');
    case 'none':
      return t('inventory.section.none');
  }
}
function filterLabel(filter: InventoryFilter, t: TFunction): string {
  switch (filter) {
    case 'all':
      return t('inventory.all');
    case 'soon':
      return t('inventory.filter.soon');
    default:
      return sectionTitle(filter, t);
  }
}
const FILTERS: readonly InventoryFilter[] = ['all', 'expired', 'soon', 'ok', 'none'];
export function InventoryScreen({navigation}: RootStackScreenProps<'Home'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const {isRowCard} = useResponsive();
  const styles = makeStyles(theme);
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyIds, setBusyIds] = useState<readonly string[]>([]);
  const [buyingIds, setBuyingIds] = useState<readonly string[]>([]);
  const [pendingRemove, setPendingRemove] = useState<Product | null>(null);
  const [buyToast, setBuyToast] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const refresh = useCallback(async () => {
    setNowMs(Date.now());
    try {
      const [list, currentSettings] = await Promise.all([
        repositories.productRepository.list(),
        repositories.settingsRepository.get(),
      ]);
      setProducts(list);
      setSettings(currentSettings);
      void scheduleReminders(list, currentSettings).catch(() => {
        console.warn(t('inventory.scheduleError'));
      });
    } catch {
      setProducts([]);
    }
  }, [t]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const rows = useMemo(
    () => buildInventoryRows(products, settings, nowMs, t),
    [products, settings, nowMs, t],
  );
  const counts = useMemo(() => countInventoryStatuses(rows), [rows]);
  const visibleRows = useMemo(
    () => filterInventoryRows(rows, filter, query),
    [rows, filter, query],
  );
  const sections = useMemo<readonly InventorySection[]>(
    () =>
      groupInventoryRowsByStatus(visibleRows).map(group => ({
        key: group.status,
        title: sectionTitle(group.status, t),
        data: [...group.rows],
      })),
    [visibleRows, t],
  );
  const hasActiveFilter = filter !== 'all' || query.trim().length > 0;
  const clearFilters = useCallback(() => {
    setFilter('all');
    setQuery('');
  }, []);
  const setBusy = useCallback((id: string, busy: boolean) => {
    setBusyIds(prev => (busy ? [...prev, id] : prev.filter(busyId => busyId !== id)));
  }, []);
  const onConsume = useCallback(
    async (product: Product) => {
      setBusy(product.id, true);
      try {
        await consumeProduct(product, {
          productRepository: repositories.productRepository,
        });
      } finally {
        await refresh();
        setBusy(product.id, false);
      }
    },
    [refresh, setBusy],
  );
  const onRemove = useCallback(
    async (product: Product) => {
      setBusy(product.id, true);
      try {
        await removeProduct(product, {
          productRepository: repositories.productRepository,
        });
      } finally {
        await refresh();
        setBusy(product.id, false);
      }
    },
    [refresh, setBusy],
  );
  const setBuying = useCallback((id: string, busy: boolean) => {
    setBuyingIds(prev => (busy ? [...prev, id] : prev.filter(buyingId => buyingId !== id)));
  }, []);
  const onBuy = useCallback(
    async (product: Product) => {
      if (buyingIds.includes(product.id)) {
        return;
      }
      setBuying(product.id, true);
      try {
        const item = createShoppingItem({
          name: product.name,
          quantity: product.quantity.value,
          unit: product.unit,
        });
        const result = await repositories.shoppingRepository.save(item);
        setBuyToast(t(result === 'duplicate' ? 'shopping.alreadyInList' : 'shopping.added'));
      } catch {
        setBuyToast(t('shopping.error'));
      } finally {
        setBuying(product.id, false);
      }
    },
    [buyingIds, setBuying, t],
  );
  const isEmpty = rows.length === 0;
  const subtitle = isEmpty
    ? undefined
    : counts.attention > 0
    ? `${t('inventory.count', {
        count: rows.length,
      })} · ${t('inventory.attention', {
        count: counts.attention,
      })}`
    : t('inventory.count', {
        count: rows.length,
      });
  const renderRow = useCallback(
    ({item: row}: {readonly item: InventoryRow}) => {
      const status = statusMeta(row.expiryStatus, theme);
      const busy = busyIds.includes(row.product.id);
      const buying = buyingIds.includes(row.product.id);
      const metaParts = [row.quantityText];
      if (row.product.expiresAt !== undefined) {
        metaParts.push(displayDate(row.product.expiresAt));
      }
      return (
        <Card>
          <View style={[styles.cardLayout, isRowCard && styles.cardLayoutRow]}>
            <Pressable
              style={styles.infoRow}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                if (!busy) {
                  navigation.navigate(ROUTES.ADD, {
                    productId: row.product.id,
                  });
                }
              }}
              testID={`inventory-card-${row.product.id}`}
              accessibilityLabel={t('inventory.editA11y', {
                name: row.product.name,
                expiry: row.expiryText,
              })}>
              <View
                style={[
                  styles.statusTile,
                  {
                    backgroundColor: status.background,
                  },
                ]}>
                {status.icon}
              </View>
              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={2}>
                  {row.product.name}
                </Text>
                <View style={styles.metaRow}>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: status.background,
                      },
                    ]}>
                    <View
                      style={[
                        styles.badgeDot,
                        {
                          backgroundColor: status.foreground,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.badgeText,
                        {
                          color: status.foreground,
                        },
                      ]}>
                      {row.expiryText}
                    </Text>
                  </View>
                  <Text style={styles.meta} numberOfLines={2}>
                    {metaParts.join(' · ')}
                  </Text>
                </View>
              </View>
            </Pressable>
            <View style={[styles.actions, isRowCard && styles.actionsRow]}>
              <Button
                variant="tonal"
                size="sm"
                label={t('inventory.consume')}
                icon={<CheckIcon size={16} color={theme.colors.onPrimarySoft} />}
                accessibilityLabel={t('inventory.consumeA11y', {
                  name: row.product.name,
                })}
                onPress={() => {
                  void onConsume(row.product);
                }}
                loading={busy}
                disabled={busy}
                style={isRowCard ? undefined : styles.actionFlex}
                testID={`inventory-consume-${row.product.id}`}
              />
              <Button
                variant="secondary"
                size="sm"
                label={t('inventory.buy')}
                icon={<BagIcon size={16} color={theme.colors.onBg} />}
                accessibilityLabel={t('inventory.buyA11y', {
                  name: row.product.name,
                })}
                onPress={() => {
                  void onBuy(row.product);
                }}
                loading={buying}
                disabled={busy || buying}
                style={isRowCard ? undefined : styles.actionFlex}
                testID={`inventory-buy-${row.product.id}`}
              />
              <IconButton
                label={t('inventory.removeA11y', {
                  name: row.product.name,
                })}
                icon={<TrashIcon size={18} color={theme.colors.onBgMuted} />}
                variant="ghost"
                size="sm"
                onPress={() => setPendingRemove(row.product)}
                disabled={busy}
                testID={`inventory-remove-${row.product.id}`}
              />
            </View>
          </View>
        </Card>
      );
    },
    [busyIds, buyingIds, isRowCard, navigation, onBuy, onConsume, styles, t, theme],
  );
  const listHeader = (
    <View style={styles.listHeader}>
      <TextInput
        label={t('inventory.searchLabel')}
        showLabel={false}
        type="search"
        value={query}
        onChangeText={setQuery}
        placeholder={t('inventory.searchPlaceholder')}
        leadingIcon={<SearchIcon size={18} color={theme.colors.onBgMuted} />}
        testID="inventory-search-input"
      />
      <ScrollView
        horizontal={true}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}>
        {FILTERS.map(item => {
          const count = counts[item];
          const dotColor =
            item === 'expired'
              ? theme.colors.danger
              : item === 'soon'
              ? theme.colors.accent
              : item === 'ok'
              ? theme.colors.primary
              : item === 'none'
              ? theme.colors.onBgFaint
              : undefined;
          return (
            <Chip
              key={item}
              label={filterLabel(item, t)}
              count={count}
              variant={filter === item ? 'selected' : 'default'}
              dotColor={dotColor}
              onPress={() => setFilter(item)}
              disabled={item !== 'all' && count === 0}
              accessibilityLabel={`${filterLabel(item, t)}, ${count}`}
              testID={`inventory-filter-${item}`}
            />
          );
        })}
      </ScrollView>
      {hasActiveFilter && (
        <Text style={styles.showing}>
          {t('inventory.showing', {
            shown: visibleRows.length,
            total: rows.length,
          })}
        </Text>
      )}
    </View>
  );
  return (
    <View style={styles.screen} testID="inventory-screen">
      <Header
        title={t('inventory.title')}
        {...(subtitle !== undefined && {
          subtitle,
        })}
        actionIcon="plus"
        actionPrimary={true}
        onActionPress={() => navigation.navigate(ROUTES.ADD)}
        actionAccessibilityLabel={t('inventory.addProduct')}
        actionTestID="inventory-add-button"
        secondaryActionIcon="sliders"
        onSecondaryActionPress={() => navigation.navigate(ROUTES.SETTINGS)}
        secondaryActionAccessibilityLabel={t('inventory.openSettings')}
        secondaryActionTestID="inventory-settings-button"
        testID="inventory-header"
      />
      {isEmpty ? (
        <EmptyState
          icon={<FridgeIcon size={30} color={theme.colors.primary} />}
          title={t('inventory.emptyTitle')}
          message={t('inventory.emptyMessage')}
          ctaLabel={t('inventory.emptyCta')}
          onCtaPress={() => navigation.navigate(ROUTES.ADD)}
          testID="inventory-empty-state"
        />
      ) : (
        <SectionList<InventoryRow, InventorySection>
          contentContainerStyle={styles.list}
          sections={sections}
          keyExtractor={row => row.product.id}
          renderItem={renderRow}
          renderSectionHeader={({section}) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <View style={styles.sectionCount}>
                <Text style={styles.sectionCountText}>{section.data.length}</Text>
              </View>
            </View>
          )}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <EmptyState
              icon={<SearchIcon size={28} color={theme.colors.primary} />}
              title={t('inventory.noResultsTitle')}
              message={t('inventory.noResultsMessage')}
              ctaLabel={t('inventory.clearFilters')}
              onCtaPress={clearFilters}
              testID="inventory-no-results"
            />
          }
          stickySectionHeadersEnabled={false}
        />
      )}
      <BottomSheet
        title={t('inventory.removeTitle')}
        visible={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        testID="inventory-remove-sheet">
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            {t('inventory.removeConfirm', {
              name: pendingRemove?.name ?? '',
            })}
          </Text>
          <View style={styles.confirmActions}>
            <Button
              variant="destructive"
              label={t('inventory.remove')}
              onPress={() => {
                const product = pendingRemove;
                setPendingRemove(null);
                if (product !== null) {
                  void onRemove(product);
                }
              }}
              testID="inventory-remove-confirm"
            />
            <Button
              variant="secondary"
              label={t('common.cancel')}
              onPress={() => setPendingRemove(null)}
              testID="inventory-remove-cancel"
            />
          </View>
        </View>
      </BottomSheet>
      {buyToast !== null && (
        <Toast
          visible={true}
          message={buyToast}
          variant="success"
          duration={2200}
          onDismiss={() => setBuyToast(null)}
          testID="inventory-buy-toast"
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
    list: {
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    listHeader: {
      gap: theme.spacing[3],
      marginBottom: theme.spacing[2],
    },
    filters: {
      gap: theme.spacing[2],
      paddingRight: theme.spacing[4],
    },
    showing: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[2],
      backgroundColor: theme.colors.bg,
    },
    sectionTitle: {
      ...theme.typography.label,
      fontWeight: '700',
      color: theme.colors.onBgMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      fontSize: 12,
    },
    sectionCount: {
      minWidth: 22,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionCountText: {
      ...theme.typography.caption,
      fontWeight: '700',
      color: theme.colors.onBgMuted,
      fontVariant: ['tabular-nums'],
    },
    cardLayout: {
      gap: theme.spacing[3],
    },
    cardLayoutRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[4],
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      flex: 1,
      minWidth: 0,
    },
    statusTile: {
      width: 42,
      height: 42,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    info: {
      flex: 1,
      gap: 6,
      minWidth: 0,
    },
    name: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    badgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    badgeText: {
      ...theme.typography.caption,
      fontWeight: '700',
    },
    meta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    actionsRow: {
      flexShrink: 0,
    },
    actionFlex: {
      flex: 1,
    },
    confirm: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[4],
    },
    confirmText: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    confirmActions: {
      gap: theme.spacing[2],
    },
  });
