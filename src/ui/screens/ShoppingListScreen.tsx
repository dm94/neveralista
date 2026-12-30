import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {repositories} from '../../data/repositories/repositoryFactory';
import type {ShoppingItem, Unit} from '../../domain/types';
import {UNITS} from '../../domain/types';
import {buildShoppingRows} from './shoppingList.logic';
import {createShoppingItem, normalizeShoppingName} from '../../domain/shopping';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {Button} from '../components/Button';
import {EmptyState} from '../components/EmptyState';
import {BottomSheet} from '../components/BottomSheet';
import {TextInput} from '../components/TextInput';
import {Chip} from '../components/Chip';
import {useI18n} from '../i18n/useI18n';
export function ShoppingListScreen(): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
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
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const rows = useMemo(() => buildShoppingRows(items), [items]);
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
  const isEmpty = items.length === 0;
  return (
    <View style={styles.screen} testID="shopping-list-screen">
      <Header
        title={t('shopping.title')}
        actionIcon="plus"
        onActionPress={openAdd}
        actionAccessibilityLabel={t('shopping.addProduct')}
        actionTestID="shopping-add-button"
        testID="shopping-header"
      />
      {loadFailed ? (
        <Button
          label={t('shopping.retry')}
          onPress={() => {
            void refresh();
          }}
        />
      ) : isEmpty ? (
        <EmptyState
          icon="🛒"
          title={t('shopping.emptyTitle')}
          message={t('shopping.emptyMessage')}
          ctaLabel={t('shopping.emptyCta')}
          onCtaPress={openAdd}
          testID="shopping-empty-state"
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={rows}
          keyExtractor={row => row.item.id}
          renderItem={({item: row}) => (
            <Card variant="interactive" testID={`shopping-card-${row.item.id}`}>
              <View style={styles.row}>
                <Text
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: row.item.purchased,
                    disabled: busy,
                  }}
                  accessibilityLabel={row.item.name}
                  disabled={busy}
                  style={styles.checkbox}
                  onPress={() => {
                    void onToggle(row.item);
                  }}
                  testID={`shopping-toggle-${row.item.id}`}>
                  {row.item.purchased ? '☑' : '☐'}
                </Text>
                <View style={styles.info}>
                  <Text
                    style={[styles.name, row.item.purchased && styles.namePurchased]}
                    numberOfLines={2}>
                    {row.item.name}
                  </Text>
                  <Text style={styles.qty}>
                    {row.item.quantity.value} {row.item.unit}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Button
                    variant="secondary"
                    label={t('shopping.edit')}
                    onPress={() => openEdit(row.item)}
                    disabled={busy}
                    testID={`shopping-edit-${row.item.id}`}
                  />
                  <Button
                    variant="ghost"
                    label={t('shopping.remove')}
                    onPress={() => setPendingRemove(row.item)}
                    disabled={busy}
                    testID={`shopping-remove-${row.item.id}`}
                  />
                </View>
              </View>
            </Card>
          )}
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
                label={unit}
                variant={formUnit === unit ? 'selected' : 'default'}
                onPress={() => setFormUnit(unit)}
                testID={`shopping-unit-${unit}`}
              />
            ))}
          </View>
          <View style={styles.saveRow}>
            {toast !== null && (
              <Text accessibilityRole="alert" style={styles.toastText}>
                {toast}
              </Text>
            )}
            <Button
              label={t('common.save')}
              onPress={() => {
                void saveForm();
              }}
              disabled={busy}
              testID="shopping-save-button"
            />
            <Button
              variant="ghost"
              label={t('common.cancel')}
              onPress={closeForm}
              testID="shopping-cancel-button"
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
            variant="ghost"
            label={t('common.cancel')}
            onPress={() => setPendingRemove(null)}
            testID="shopping-remove-cancel"
          />
        </View>
      </BottomSheet>

      {!adding && toast !== null && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    list: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    checkbox: {
      fontSize: 22,
      color: theme.colors.primary,
    },
    info: {
      flex: 1,
      gap: theme.spacing[1],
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
      flexDirection: 'column',
      gap: theme.spacing[1],
      alignItems: 'stretch',
    },
    form: {
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    fieldLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    saveRow: {
      paddingTop: theme.spacing[2],
      gap: theme.spacing[2],
    },
    confirm: {
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    confirmText: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    toast: {
      padding: theme.spacing[3],
    },
    toastText: {
      ...theme.typography.caption,
      color: theme.colors.onBg,
    },
  });
