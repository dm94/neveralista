import React, {useCallback, useMemo, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {newId} from '../../domain/ids';
import {readCatalog} from '../../data/storage/catalog';
import type {Template} from '../../domain/types';
import {Suggestions} from './Suggestions';
import {
  Alert,
  Share,
  ScrollView,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction} from '../theme/interaction';
import {repositories} from '../../data/repositories/repositoryFactory';
import type {ShoppingItem, Unit} from '../../domain/types';
import {UNITS} from '../../domain/types';
import {buildShoppingRows, type ShoppingRow} from './shoppingList.logic';
import {createShoppingItem, normalizeShoppingName} from '../../domain/shopping';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {Button} from '../components/Button';
import {IconButton} from '../components/IconButton';
import {EmptyState} from '../components/EmptyState';
import {BottomSheet} from '../components/BottomSheet';
import {TextInput} from '../components/TextInput';
import {Chip} from '../components/Chip';
import {Toast} from '../components/Toast';
import {AlertIcon, BagIcon, CheckIcon, EditIcon, TrashIcon} from '../components/icons';
import {formatQuantity, unitLabel} from '../i18n/units';
import {useI18n} from '../i18n/useI18n';
interface ShoppingSection {
  readonly key: 'pending' | 'purchased';
  readonly title: string;
  readonly data: ShoppingRow[];
}
function Checkbox({
  checked,
  disabled,
  label,
  onPress,
  testID,
}: {
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="checkbox"
      accessibilityState={{
        checked,
        disabled,
      }}
      accessibilityLabel={label}
      hitSlop={4}
      testID={testID}
      style={[
        styles.checkboxHit,
        focusRing(focused, theme.colors.primary),
        {
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <View
        style={[
          styles.checkboxBox,
          {
            backgroundColor: checked
              ? hovered
                ? theme.colors.primaryPressed
                : theme.colors.primary
              : hovered
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
            borderColor: checked
              ? theme.colors.primary
              : hovered
              ? theme.colors.primary
              : theme.colors.outlineStrong,
          },
        ]}>
        {checked && <CheckIcon size={16} color={theme.colors.onPrimary} />}
      </View>
    </Pressable>
  );
}
export function ShoppingListScreen({
  navigation,
}: Pick<RootStackScreenProps<'Home'>, 'navigation'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const [entries, setEntries] = useState<readonly Template[]>([]);
  const [items, setItems] = useState<readonly ShoppingItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formQuantity, setFormQuantity] = useState('1');
  const [formUnit, setFormUnit] = useState<Unit>('unit');
  const [pendingRemove, setPendingRemove] = useState<ShoppingItem | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const list = await repositories.shoppingRepository.list();
      setItems(list);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      void repositories.productRepository
        .list()
        .then(readCatalog)
        .then(setEntries)
        .catch(() => setEntries([]));
    }, [refresh]),
  );
  const rows = useMemo(() => buildShoppingRows(items), [items]);
  const pendingCount = useMemo(() => rows.filter(row => !row.purchased).length, [rows]);
  const purchasedCount = rows.length - pendingCount;
  const sections = useMemo<readonly ShoppingSection[]>(() => {
    const result: ShoppingSection[] = [];
    const pending = rows.filter(row => !row.purchased);
    const purchased = rows.filter(row => row.purchased);
    if (pending.length > 0) {
      result.push({
        key: 'pending',
        title: t('shopping.pendingSection'),
        data: pending,
      });
    }
    if (purchased.length > 0) {
      result.push({
        key: 'purchased',
        title: t('shopping.purchasedSection'),
        data: purchased,
      });
    }
    return result;
  }, [rows, t]);
  const openAdd = useCallback(() => {
    setEditing(null);
    setFormName('');
    setFormQuantity('1');
    setFormUnit('unit');
    setToast(null);
    setAdding(true);
  }, []);
  const openEdit = useCallback((item: ShoppingItem) => {
    setEditing(item);
    setFormName(item.name);
    setFormQuantity(String(item.quantity.value));
    setFormUnit(item.unit);
    setToast(null);
    setAdding(true);
  }, []);
  const closeForm = useCallback(() => {
    setToast(null);
    setAdding(false);
    setEditing(null);
  }, []);
  const saveForm = useCallback(async () => {
    const name = normalizeShoppingName(formName);
    if (name.length === 0) {
      setToast(t('shopping.nameRequired'));
      return;
    }
    const q = Number(formQuantity.replace(',', '.'));
    if (!Number.isFinite(q) || q <= 0) {
      setToast(t('shopping.quantityInvalid'));
      return;
    }
    setBusy(true);
    try {
      const item = editing
        ? {
            ...editing,
            name,
            quantity: {
              value: q,
            },
            unit: formUnit,
          }
        : createShoppingItem({
            name,
            quantity: q,
            unit: formUnit,
          });
      if ((await repositories.shoppingRepository.save(item)) === 'duplicate') {
        setToast(t('shopping.alreadyInList'));
        return;
      }
      await refresh();
      closeForm();
    } catch {
      setToast(t('shopping.error'));
    } finally {
      setBusy(false);
    }
  }, [editing, formName, formQuantity, formUnit, refresh, closeForm, t]);
  const onToggle = useCallback(
    async (item: ShoppingItem) => {
      setToast(null);
      setBusy(true);
      try {
        await repositories.shoppingRepository.save({
          ...item,
          purchased: !item.purchased,
          transferId: newId(),
        });
        await refresh();
      } catch {
        setToast(t('shopping.error'));
      } finally {
        setBusy(false);
      }
    },
    [refresh, t],
  );
  const onRemove = useCallback(
    async (item: ShoppingItem) => {
      setToast(null);
      setBusy(true);
      try {
        await repositories.shoppingRepository.remove(item.id);
        await refresh();
      } catch {
        setToast(t('shopping.error'));
      } finally {
        setBusy(false);
      }
    },
    [refresh, t],
  );
  async function clearPurchased() {
    setBusy(true);
    try {
      await repositories.shoppingRepository.removePurchased(items);
    } catch {
      setToast(t('shopping.error'));
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  const purchased = items.filter(x => x.purchased);
  const share = async () => {
    try {
      await Share.share({
        message: [
          t('shopping.title'),
          ...items.map(
            item =>
              (item.purchased ? '☑ ' : '☐ ') +
              item.name +
              ' · ' +
              formatQuantity(item.quantity.value, item.unit, t),
          ),
        ].join('\n'),
      });
    } catch {
      setToast(t('shopping.error'));
    }
  };
  const isEmpty = items.length === 0;
  const subtitleParts: string[] = [];
  if (pendingCount > 0) {
    subtitleParts.push(
      t('shopping.pendingCount', {
        count: pendingCount,
      }),
    );
  }
  if (purchasedCount > 0) {
    subtitleParts.push(
      t('shopping.purchasedCount', {
        count: purchasedCount,
      }),
    );
  }
  const subtitle = subtitleParts.length > 0 ? subtitleParts.join(' · ') : undefined;
  return (
    <View style={styles.screen} testID="shopping-list-screen">
      <Header
        title={t('shopping.title')}
        {...(subtitle !== undefined && {
          subtitle,
        })}
        actionIcon="plus"
        actionPrimary={true}
        onActionPress={openAdd}
        actionAccessibilityLabel={t('shopping.addProduct')}
        actionTestID="shopping-add-button"
        testID="shopping-header"
      />
      {loadFailed ? (
        <EmptyState
          icon={<AlertIcon size={30} color={theme.colors.danger} />}
          title={t('shopping.loadErrorTitle')}
          message={t('shopping.loadErrorBody')}
          ctaLabel={t('shopping.retryCta')}
          onCtaPress={() => {
            void refresh();
          }}
          testID="shopping-load-error"
        />
      ) : isEmpty ? (
        <EmptyState
          icon={<BagIcon size={30} color={theme.colors.primary} />}
          title={t('shopping.emptyTitle')}
          message={t('shopping.emptyMessage')}
          ctaLabel={t('shopping.emptyCta')}
          onCtaPress={openAdd}
          testID="shopping-empty-state"
        />
      ) : (
        <SectionList<ShoppingRow, ShoppingSection>
          contentContainerStyle={styles.list}
          sections={sections}
          ListHeaderComponent={
            <View style={styles.tools}>
              {purchased.length > 0 && (
                <Button
                  size="sm"
                  label={t('stock.moveAll', {count: purchased.length})}
                  disabled={busy}
                  onPress={() => navigation.navigate(ROUTES.ADD, {purchases: purchased})}
                />
              )}
              <ScrollView horizontal contentContainerStyle={styles.tools}>
                <Chip
                  label={t('stock.share')}
                  onPress={() => {
                    void share();
                  }}
                />
                {purchased.length > 0 && (
                  <Chip
                    label={t('stock.clear')}
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(t('stock.clear'), t('stock.confirm'), [
                        {text: t('common.cancel'), style: 'cancel'},
                        {
                          text: t('stock.clear'),
                          style: 'destructive',
                          onPress: () => {
                            void clearPurchased();
                          },
                        },
                      ])
                    }
                  />
                )}
              </ScrollView>
            </View>
          }
          keyExtractor={row => row.item.id}
          renderSectionHeader={({section}) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <View style={styles.sectionCount}>
                <Text style={styles.sectionCountText}>{section.data.length}</Text>
              </View>
            </View>
          )}
          renderItem={({item: row}) => (
            <Card style={styles.card} testID={`shopping-card-${row.item.id}`}>
              <View style={styles.row}>
                <Checkbox
                  checked={row.item.purchased}
                  disabled={busy}
                  label={`${row.item.name}, ${formatQuantity(
                    row.item.quantity.value,
                    row.item.unit,
                    t,
                  )}`}
                  onPress={() => {
                    void onToggle(row.item);
                  }}
                  testID={`shopping-toggle-${row.item.id}`}
                />
                <View style={styles.info}>
                  <Text
                    style={[styles.name, row.item.purchased && styles.namePurchased]}
                    numberOfLines={2}>
                    {row.item.name}
                  </Text>
                  <Text style={styles.qty}>
                    {formatQuantity(row.item.quantity.value, row.item.unit, t)}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <IconButton
                    label={`${t('shopping.edit')}: ${row.item.name}`}
                    icon={<EditIcon size={18} color={theme.colors.onBgMuted} />}
                    variant="secondary"
                    size="sm"
                    onPress={() => openEdit(row.item)}
                    disabled={busy}
                    testID={`shopping-edit-${row.item.id}`}
                  />
                  <IconButton
                    label={`${t('shopping.remove')}: ${row.item.name}`}
                    icon={<TrashIcon size={18} color={theme.colors.onBgMuted} />}
                    variant="ghost"
                    size="sm"
                    onPress={() => setPendingRemove(row.item)}
                    disabled={busy}
                    testID={`shopping-remove-${row.item.id}`}
                  />
                </View>
              </View>
              {row.item.purchased && (
                <Button
                  size="sm"
                  variant="tonal"
                  label={t('stock.move')}
                  disabled={busy}
                  onPress={() => navigation.navigate(ROUTES.ADD, {purchases: [row.item]})}
                />
              )}
            </Card>
          )}
          stickySectionHeadersEnabled={false}
        />
      )}

      <BottomSheet
        title={editing !== null ? t('shopping.edit') : t('shopping.addProduct')}
        visible={adding}
        onClose={closeForm}
        testID="shopping-form-sheet">
        <View style={styles.form}>
          <TextInput
            label={t('shopping.name')}
            value={formName}
            onChangeText={setFormName}
            placeholder={t('shopping.namePlaceholder')}
            testID="shopping-name-input"
          />
          {!editing && (
            <Suggestions
              entries={entries}
              query={formName}
              onSelect={p => {
                setFormName(p.name);
                setFormQuantity(String(p.quantity.value));
                setFormUnit(p.unit);
              }}
            />
          )}
          <TextInput
            label={t('shopping.quantity')}
            type="numeric"
            value={formQuantity}
            onChangeText={setFormQuantity}
            testID="shopping-quantity-input"
          />
          <Text style={styles.fieldLabel}>{t('shopping.unit')}</Text>
          <View style={styles.chips}>
            {UNITS.map(unit => (
              <Chip
                key={unit}
                label={unitLabel(unit, t)}
                variant={formUnit === unit ? 'selected' : 'default'}
                onPress={() => setFormUnit(unit)}
                testID={`shopping-unit-${unit}`}
              />
            ))}
          </View>
          {toast !== null && (
            <View style={styles.formError} accessibilityRole="alert">
              <AlertIcon size={16} color={theme.colors.danger} />
              <Text style={styles.formErrorText}>{toast}</Text>
            </View>
          )}
          <View style={styles.saveRow}>
            <Button
              variant="secondary"
              label={t('common.cancel')}
              onPress={closeForm}
              style={styles.saveButton}
              testID="shopping-cancel-button"
            />
            <Button
              label={t('common.save')}
              onPress={() => {
                void saveForm();
              }}
              disabled={busy}
              style={styles.saveButton}
              testID="shopping-save-button"
            />
          </View>
        </View>
      </BottomSheet>

      <BottomSheet
        title={t('shopping.removeTitle')}
        visible={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        testID="shopping-remove-sheet">
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            {t('shopping.removeConfirm', {
              name: pendingRemove?.name ?? '',
            })}
          </Text>
          <View style={styles.confirmActions}>
            <Button
              variant="destructive"
              label={t('shopping.remove')}
              onPress={() => {
                const item = pendingRemove;
                setPendingRemove(null);
                if (item !== null) {
                  void onRemove(item);
                }
              }}
              testID="shopping-remove-confirm"
            />
            <Button
              variant="secondary"
              label={t('common.cancel')}
              onPress={() => setPendingRemove(null)}
              testID="shopping-remove-cancel"
            />
          </View>
        </View>
      </BottomSheet>

      {!adding && toast !== null && (
        <Toast
          visible={true}
          message={toast}
          variant="error"
          duration={0}
          onDismiss={() => setToast(null)}
          testID="shopping-toast"
        />
      )}
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    tools: {gap: theme.spacing[2]},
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
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[8],
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[2],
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
    card: {
      marginBottom: theme.spacing[2],
      paddingVertical: theme.spacing[2],
      paddingHorizontal: theme.spacing[3],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    checkboxHit: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.sm,
      cursor: 'pointer',
    },
    checkboxBox: {
      width: 24,
      height: 24,
      borderRadius: 8,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    info: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    name: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    namePurchased: {
      textDecorationLine: 'line-through',
      color: theme.colors.onBgMuted,
    },
    qty: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
    },
    form: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[3],
    },
    fieldLabel: {
      ...theme.typography.label,
      fontWeight: '600',
      color: theme.colors.onBg,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    formError: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      padding: theme.spacing[3],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.dangerSoft,
    },
    formErrorText: {
      ...theme.typography.label,
      color: theme.colors.onDangerSoft,
      flex: 1,
    },
    saveRow: {
      flexDirection: 'row',
      gap: theme.spacing[2],
      paddingTop: theme.spacing[2],
    },
    saveButton: {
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
