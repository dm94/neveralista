import {formatQuantity} from '../i18n/units';
import {reminders, scheduleReminders} from '../../services/reminders';
import {displayDate} from './addProduct.logic';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Swipeable} from 'react-native-gesture-handler';
import {useFocusEffect} from '@react-navigation/native';
import {hapticLight} from '../theme/haptics';
import {readInventoryView, saveInventoryView} from '../../data/storage/viewState';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {useResponsive} from '../theme/interaction';
import {repositories} from '../../data/repositories/repositoryFactory';
import {
  DEFAULT_APP_SETTINGS,
  STORAGE_LOCATIONS,
  type StorageLocation,
  type AppSettings,
  type ExpiryStatus,
  type Product,
} from '../../domain/types';
import {
  buildInventoryRows,
  consumeProduct,
  parseConsumption,
  remainingQuantity,
  restoreProduct,
  countInventoryStatuses,
  filterInventoryRows,
  groupInventoryRowsByStatus,
  removeProduct,
  sortInventoryRows,
  INVENTORY_FILTERS,
  INVENTORY_SORTS,
  isInInventoryViewDefault,
  type InventoryFilter,
  type InventoryRow,
  type InventorySort,
} from './inventory.logic';
import {readCatalog, saveCatalog} from '../../data/storage/catalog';
import {catalogKey} from '../../domain/catalog';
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
      return t('stock.datePassed');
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
const FILTERS: readonly InventoryFilter[] = INVENTORY_FILTERS;
export interface InventoryFilterRequest {
  readonly filter: InventoryFilter;
  readonly nonce: number;
}
export function InventoryScreen({
  navigation,
  filterRequest,
}: RootStackScreenProps<'Home'> & {
  readonly filterRequest?: InventoryFilterRequest | null;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {t, language} = useI18n();
  useEffect(() => {
    reminders?.setLanguage(language);
  }, [language]);
  const {isRowCard} = useResponsive();
  const styles = makeStyles(theme);
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyIds, setBusyIds] = useState<readonly string[]>([]);
  const [buyingIds, setBuyingIds] = useState<readonly string[]>([]);
  const [pending, setPending] = useState<Product | null>(null);
  const [amount, setAmount] = useState('');
  const [undo, setUndo] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const changing = React.useRef(false);
  const viewTouched = useRef({filter: false, location: false, sort: false});
  const dismissUndo = useCallback(() => setUndo(null), []);
  useEffect(() => {
    if (!undo) {
      return;
    }
    const timer = setTimeout(dismissUndo, 8000);
    return () => clearTimeout(timer);
  }, [undo, dismissUndo]);
  const [pendingRemove, setPendingRemove] = useState<Product | null>(null);
  const [buyToast, setBuyToast] = useState<string | null>(null);
  const [location, setLocation] = useState<StorageLocation | null>(null);
  const [restock, setRestock] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [sort, setSort] = useState<InventorySort>('expiry');
  const [viewLoaded, setViewLoaded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [selectionBusy, setSelectionBusy] = useState(false);
  const undoAnim = useRef(new Animated.Value(0)).current;
  const filterRequestRef = useRef(filterRequest);
  filterRequestRef.current = filterRequest;
  useEffect(() => {
    let live = true;
    void readInventoryView()
      .then(view => {
        if (live) {
          const requested = filterRequestRef.current;
          if (!viewTouched.current.filter) {
            setFilter(requested ? requested.filter : view.filter);
          }
          if (!viewTouched.current.location) {
            setLocation(requested ? null : view.location);
          }
          if (!viewTouched.current.sort) {
            setSort(view.sort);
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (live) {
          setViewLoaded(true);
        }
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (viewLoaded) {
      void saveInventoryView({filter, location, sort}).catch(() => undefined);
    }
  }, [viewLoaded, filter, location, sort]);
  useEffect(() => {
    if (filterRequest) {
      setFilter(filterRequest.filter);
      setLocation(null);
      setQuery('');
    }
  }, [filterRequest]);
  useEffect(() => {
    Animated.timing(undoAnim, {
      toValue: undo ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [undo, undoAnim]);
  const refresh = useCallback(async () => {
    setNowMs(Date.now());
    try {
      const [list, currentSettings] = await Promise.all([
        repositories.productRepository.list(),
        repositories.settingsRepository.get(),
      ]);
      setProducts(list);
      setSettings(currentSettings);
      setSelectedIds(prev => prev.filter(id => list.some(product => product.id === id)));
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
      return dismissUndo;
    }, [refresh, dismissUndo]),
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
    () =>
      sortInventoryRows(
        filterInventoryRows(rows, filter, query).filter(
          row => !location || row.product.location === location,
        ),
        sort,
      ),
    [rows, filter, query, location, sort],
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
  const hasActiveFilter =
    !!location || filter !== 'all' || query.trim().length > 0 || sort !== 'expiry';
  const changeFilter = useCallback((next: InventoryFilter) => {
    viewTouched.current.filter = true;
    setFilter(next);
  }, []);
  const changeLocation = useCallback((next: StorageLocation | null) => {
    viewTouched.current.location = true;
    setLocation(next);
  }, []);
  const changeSort = useCallback((next: InventorySort) => {
    viewTouched.current.sort = true;
    setSort(next);
  }, []);
  const clearFilters = useCallback(() => {
    viewTouched.current = {filter: true, location: true, sort: true};
    setLocation(null);
    setFilter('all');
    setQuery('');
    setSort('expiry');
  }, []);
  const setBusy = useCallback((id: string, busy: boolean) => {
    setBusyIds(prev => (busy ? [...prev, id] : prev.filter(busyId => busyId !== id)));
  }, []);
  const change = useCallback(
    async (product: Product, action: 'consume' | 'remove' | 'restore', value?: number) => {
      if (changing.current) {
        return;
      }
      changing.current = true;
      setBusy(product.id, true);
      setFailed(false);
      setUndo(null);
      try {
        if (action === 'consume') {
          if ((value ?? 1) >= product.quantity.value) {
            try {
              await saveCatalog(await readCatalog(products));
            } catch {
              console.warn(t('stock.catalogError'));
            }
          }
          await consumeProduct(product, repositories, value);
        } else if (action === 'remove') {
          await removeProduct(product, repositories);
        } else {
          await restoreProduct(product, repositories);
        }
        await refresh();
        if (action !== 'restore') {
          hapticLight();
        }
        if (action !== 'restore' && navigation.isFocused()) {
          setRestock(action === 'consume' && (value ?? 1) >= product.quantity.value);
          setUndo(product);
        }
      } catch {
        await refresh();
        setFailed(true);
      } finally {
        changing.current = false;
        setBusy(product.id, false);
      }
    },
    [navigation, refresh, setBusy, products, t],
  );
  const onConsume = useCallback(
    (product: Product) => {
      if (product.unit === 'unit' || product.unit === 'pack') {
        void change(product, 'consume');
      } else {
        setAmount('');
        setPending(product);
      }
    },
    [change],
  );
  const setBuying = useCallback((id: string, busy: boolean) => {
    setBuyingIds(prev => (busy ? [...prev, id] : prev.filter(buyingId => buyingId !== id)));
  }, []);
  const onBuy = useCallback(
    async (product: Product, restocking = false) => {
      if (buyingIds.includes(product.id)) {
        return;
      }
      setBuying(product.id, true);
      try {
        const usual = restocking
          ? (await readCatalog().catch(() => [])).find(
              x =>
                catalogKey(x.product.name) === catalogKey(product.name) &&
                x.product.unit === product.unit,
            )?.product
          : undefined;
        const item = createShoppingItem({
          name: product.name,
          quantity: usual?.quantity.value ?? product.quantity.value,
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
  const selecting = selectedIds.length > 0;
  const selectedProducts = useMemo(
    () => products.filter(product => selectedIds.includes(product.id)),
    [products, selectedIds],
  );
  const toggleSelect = useCallback((id: string) => {
    hapticLight();
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(selectedId => selectedId !== id) : [...prev, id],
    );
  }, []);
  const consumeSelected = useCallback(async () => {
    if (changing.current || selectionBusy || selectedProducts.length === 0) {
      return;
    }
    changing.current = true;
    setUndo(null);
    setSelectionBusy(true);
    setFailed(false);
    const completed: string[] = [];
    try {
      for (const product of selectedProducts) {
        if (product.quantity.value <= 1) {
          try {
            await saveCatalog(await readCatalog(products));
          } catch {
            console.warn(t('stock.catalogError'));
          }
        }
        await consumeProduct(product, repositories);
        completed.push(product.id);
      }
      const count = selectedProducts.length;
      setSelectedIds([]);
      await refresh();
      hapticLight();
      setBuyToast(t('inventory.consumeMany', {count}));
    } catch {
      if (completed.length > 0) {
        setSelectedIds(prev => prev.filter(id => !completed.includes(id)));
        await refresh();
      }
      setFailed(true);
    } finally {
      changing.current = false;
      setSelectionBusy(false);
    }
  }, [products, refresh, selectedProducts, selectionBusy, t]);
  const buySelected = useCallback(async () => {
    if (selectionBusy || selectedProducts.length === 0) {
      return;
    }
    setSelectionBusy(true);
    setFailed(false);
    try {
      let added = 0;
      for (const product of selectedProducts) {
        const item = createShoppingItem({
          name: product.name,
          quantity: product.quantity.value,
          unit: product.unit,
        });
        if ((await repositories.shoppingRepository.save(item)) === 'saved') {
          added += 1;
        }
      }
      setSelectedIds([]);
      setBuyToast(t('inventory.buyMany', {count: added}));
    } catch {
      setFailed(true);
    } finally {
      setSelectionBusy(false);
    }
  }, [selectedProducts, selectionBusy, t]);
  const confirmRemoveSelected = useCallback(() => {
    if (changing.current || selectionBusy || selectedProducts.length === 0) {
      return;
    }
    const targets = selectedProducts;
    Alert.alert(
      t('inventory.removeTitle'),
      t('inventory.removeManyConfirm', {count: targets.length}),
      [
        {text: t('common.cancel'), style: 'cancel'},
        {
          text: t('inventory.remove'),
          style: 'destructive',
          onPress: () => {
            if (changing.current) {
              return;
            }
            changing.current = true;
            void (async () => {
              setUndo(null);
              setSelectionBusy(true);
              setFailed(false);
              const completed: string[] = [];
              try {
                for (const product of targets) {
                  await removeProduct(product, repositories);
                  completed.push(product.id);
                }
                const count = targets.length;
                setSelectedIds([]);
                await refresh();
                setBuyToast(t('inventory.removeMany', {count}));
              } catch {
                if (completed.length > 0) {
                  setSelectedIds(prev => prev.filter(id => !completed.includes(id)));
                  await refresh();
                }
                setFailed(true);
              } finally {
                changing.current = false;
                setSelectionBusy(false);
              }
            })();
          },
        },
      ],
    );
  }, [refresh, selectedProducts, selectionBusy, t]);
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
      if (row.product.location) {
        metaParts.push(t(`stock.${row.product.location}`));
      }
      if (row.product.category) {
        metaParts.push(row.product.category);
      }
      if (row.product.expiresAt !== undefined) {
        metaParts.push(
          (row.product.bestBefore ? t('stock.best') + ' ' : '') +
            displayDate(row.product.expiresAt),
        );
      }
      const selected = selectedIds.includes(row.product.id);
      return (
        <Swipeable
          overshootRight={false}
          renderRightActions={() => (
            <View style={styles.swipeActions}>
              <Pressable
                onPress={() => {
                  void onConsume(row.product);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('inventory.consumeA11y', {
                  name: row.product.name,
                })}
                testID={`inventory-swipe-consume-${row.product.id}`}
                style={[
                  styles.swipeAction,
                  {
                    backgroundColor: theme.colors.primarySoft,
                  },
                ]}>
                <CheckIcon size={18} color={theme.colors.onPrimarySoft} />
                <Text style={[styles.swipeText, {color: theme.colors.onPrimarySoft}]}>
                  {t('inventory.actionConsume')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPendingRemove(row.product)}
                accessibilityRole="button"
                accessibilityLabel={t('inventory.removeA11y', {
                  name: row.product.name,
                })}
                testID={`inventory-swipe-remove-${row.product.id}`}
                style={[
                  styles.swipeAction,
                  {
                    backgroundColor: theme.colors.dangerSoft,
                  },
                ]}>
                <TrashIcon size={18} color={theme.colors.onDangerSoft} />
                <Text style={[styles.swipeText, {color: theme.colors.onDangerSoft}]}>
                  {t('inventory.actionRemove')}
                </Text>
              </Pressable>
            </View>
          )}>
          <Card style={selected ? styles.cardSelected : undefined}>
            <View style={[styles.cardLayout, isRowCard && styles.cardLayoutRow]}>
              <Pressable
                style={styles.infoRow}
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  if (busy) {
                    return;
                  }
                  if (selecting) {
                    toggleSelect(row.product.id);
                  } else {
                    navigation.navigate(ROUTES.ADD, {
                      productId: row.product.id,
                    });
                  }
                }}
                onLongPress={() => {
                  if (!busy) {
                    toggleSelect(row.product.id);
                  }
                }}
                accessibilityState={{
                  disabled: busy,
                  selected,
                }}
                accessibilityHint={t('inventory.swipeHint')}
                accessibilityActions={[
                  {name: 'consume', label: t('inventory.consume')},
                  {name: 'remove', label: t('inventory.remove')},
                  {name: 'select', label: t('inventory.selectA11y', {name: row.product.name})},
                ]}
                onAccessibilityAction={event => {
                  switch (event.nativeEvent.actionName) {
                    case 'consume':
                      onConsume(row.product);
                      break;
                    case 'remove':
                      setPendingRemove(row.product);
                      break;
                    case 'select':
                      toggleSelect(row.product.id);
                      break;
                    default:
                      break;
                  }
                }}
                testID={`inventory-card-${row.product.id}`}
                accessibilityLabel={
                  selecting
                    ? t('inventory.selectA11y', {name: row.product.name})
                    : t('inventory.editA11y', {
                        name: row.product.name,
                        expiry: row.expiryText,
                      })
                }>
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
                    <Text style={styles.meta}>{metaParts.join(' · ')}</Text>
                  </View>
                </View>
                {selecting && (
                  <View
                    style={[
                      styles.selectMark,
                      {
                        borderColor: selected ? theme.colors.primary : theme.colors.outlineStrong,
                        backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                      },
                    ]}>
                    {selected && <CheckIcon size={14} color={theme.colors.onPrimary} />}
                  </View>
                )}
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
        </Swipeable>
      );
    },
    [
      busyIds,
      buyingIds,
      isRowCard,
      navigation,
      onBuy,
      onConsume,
      selectedIds,
      selecting,
      styles,
      t,
      theme,
      toggleSelect,
    ],
  );
  const total = pending?.quantity.value ?? 0;
  const left = remainingQuantity(total, parseConsumption(amount));
  const presets =
    pending?.unit === 'kg' || pending?.unit === 'l' ? [0.1, 0.25, 0.5] : [50, 100, 250];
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
              onPress={() => changeFilter(item)}
              disabled={item !== 'all' && count === 0}
              accessibilityLabel={`${filterLabel(item, t)}, ${count}`}
              testID={`inventory-filter-${item}`}
            />
          );
        })}
      </ScrollView>
      {products.some(p => p.location) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          accessibilityLabel={t('stock.filter')}>
          {STORAGE_LOCATIONS.map(place => (
            <Chip
              key={place}
              variant={location === place ? 'selected' : 'default'}
              label={t(`stock.${place}`)}
              onPress={() => changeLocation(location === place ? null : place)}
            />
          ))}
        </ScrollView>
      )}
      <View style={styles.sortRow}>
        <Text style={styles.sortLabel}>{t('inventory.sortLabel')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}>
          {INVENTORY_SORTS.map(option => {
            const label = t(`inventory.sort.${option}`);
            return (
              <Chip
                key={option}
                label={label}
                variant={sort === option ? 'selected' : 'default'}
                accessibilityLabel={t('inventory.sortA11y', {label})}
                onPress={() => changeSort(option)}
                testID={`inventory-sort-${option}`}
              />
            );
          })}
        </ScrollView>
      </View>
      {hasActiveFilter && (
        <View style={styles.activeFilterRow}>
          <Text style={styles.showing}>
            {t('inventory.showing', {
              shown: visibleRows.length,
              total: rows.length,
            })}
          </Text>
          {!isInInventoryViewDefault({filter, location, sort}) && (
            <Chip
              label={t('inventory.clearFilters')}
              onPress={clearFilters}
              testID="inventory-reset-view"
            />
          )}
        </View>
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
      {selecting && (
        <View
          style={[
            styles.selectionBar,
            {
              backgroundColor: theme.colors.primarySoft,
            },
          ]}
          accessibilityRole="toolbar"
          accessibilityLabel={t('inventory.selectionBar')}
          testID="inventory-selection-bar">
          <Text style={styles.selectionCount} accessibilityLiveRegion="polite">
            {t('inventory.selected', {count: selectedIds.length})}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectionActions}>
            <Chip
              label={t('inventory.consume')}
              disabled={selectionBusy}
              onPress={() => {
                void consumeSelected();
              }}
              testID="inventory-selection-consume"
            />
            <Chip
              label={t('inventory.buy')}
              disabled={selectionBusy}
              onPress={() => {
                void buySelected();
              }}
              testID="inventory-selection-buy"
            />
            <Chip
              label={t('inventory.remove')}
              disabled={selectionBusy}
              onPress={confirmRemoveSelected}
              testID="inventory-selection-remove"
            />
            <Chip
              label={t('common.cancel')}
              onPress={() => setSelectedIds([])}
              testID="inventory-selection-cancel"
            />
          </ScrollView>
        </View>
      )}
      {undo && (
        <Animated.View
          style={[
            styles.confirm,
            {
              opacity: undoAnim,
              transform: [
                {
                  translateY: undoAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-8, 0],
                  }),
                },
              ],
            },
          ]}>
          <Button
            size="sm"
            variant="tonal"
            testID="inventory-undo"
            label={t('inventory.undo', {name: undo.name})}
            onPress={() => {
              void change(undo, 'restore');
            }}
          />
          {restock && (
            <Button
              size="sm"
              label={t('stock.restock')}
              onPress={() => {
                setRestock(false);
                void onBuy(undo, true);
              }}
            />
          )}
        </Animated.View>
      )}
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
      {failed && (
        <Toast
          visible
          message={t('inventory.changeFailed')}
          variant="error"
          onDismiss={() => setFailed(false)}
        />
      )}
      {pending && (
        <BottomSheet title={pending.name} visible onClose={() => setPending(null)}>
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>
              {t('inventory.available', {value: formatQuantity(total, pending.unit, t)})}
            </Text>
            <View style={styles.choices}>
              {[...presets.filter(n => n < total), total].map(n => (
                <Chip
                  key={n}
                  label={
                    n === total ? t('inventory.allAmount') : formatQuantity(n, pending.unit, t)
                  }
                  variant={parseConsumption(amount) === n ? 'selected' : 'default'}
                  onPress={() => setAmount(String(n))}
                />
              ))}
            </View>
            <TextInput
              type="numeric"
              label={t('inventory.amount', {unit: pending.unit})}
              value={amount}
              onChangeText={setAmount}
              testID="inventory-amount"
            />
            <Text accessibilityLiveRegion="polite" style={styles.confirmText}>
              {left === null
                ? amount
                  ? t('inventory.invalidAmount')
                  : ''
                : t('inventory.left', {value: formatQuantity(left, pending.unit, t)})}
            </Text>
            <Button
              label={t('inventory.consume')}
              disabled={left === null}
              testID="inventory-confirm-consume"
              onPress={() => {
                if (left !== null) {
                  setPending(null);
                  void change(pending, 'consume', parseConsumption(amount));
                }
              }}
            />
          </View>
        </BottomSheet>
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
                  void change(product, 'remove');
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
    choices: {flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[2]},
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
    cardSelected: {
      borderColor: theme.colors.primary,
      borderWidth: 2,
    },
    selectMark: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    swipeActions: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: theme.spacing[1],
      paddingLeft: theme.spacing[1],
    },
    swipeAction: {
      minWidth: 76,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing[2],
      gap: 2,
    },
    swipeText: {
      ...theme.typography.caption,
      fontWeight: '700',
      textAlign: 'center',
    },
    sortRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    sortLabel: {
      ...theme.typography.caption,
      fontWeight: '600',
      color: theme.colors.onBgMuted,
    },
    activeFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    selectionBar: {
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[2],
      gap: theme.spacing[2],
    },
    selectionCount: {
      ...theme.typography.label,
      fontWeight: '700',
      color: theme.colors.onPrimarySoft,
    },
    selectionActions: {
      gap: theme.spacing[2],
      paddingRight: theme.spacing[4],
    },
  });
