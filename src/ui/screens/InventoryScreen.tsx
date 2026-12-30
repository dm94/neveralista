// ─── InventoryScreen (NeveraLista) ──────────────────────────────────────────
// Inventario: listado de productos ordenado por caducidad (el más urgente
// primero), acento y emoji por estado (🔴 expired · 🟡 soon · 🟢 ok · ⚪ sin
// fecha), acciones «Consumir» (resta 1 unidad; elimina al llegar a 0) y
// «Quitar» (elimina). Header propio del design system con iconos vectoriales
// de añadir (plus) y ajustes (sliders). Sin React en la lógica:
// buildInventoryRows + acciones inyectando los repos del factory.

import {scheduleReminders} from '../../services/reminders';
import {displayDate} from './addProduct.logic';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {repositories} from '../../data/repositories/repositoryFactory';
import {DEFAULT_APP_SETTINGS, type AppSettings, type Product} from '../../domain/types';
import {buildInventoryRows, consumeProduct, removeProduct} from './inventory.logic';
import {createShoppingItem} from '../../domain/shopping';
import {Header} from '../components/Header';
import {Card} from '../components/Card';
import {Button} from '../components/Button';
import {EmptyState} from '../components/EmptyState';
import {Toast} from '../components/Toast';
import {BottomSheet} from '../components/BottomSheet';
import {useI18n} from '../i18n/useI18n';

/** Pantalla de inventario (Home de la pila). */
export function InventoryScreen({navigation}: RootStackScreenProps<'Home'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);

  const [products, setProducts] = useState<readonly Product[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyIds, setBusyIds] = useState<readonly string[]>([]);
  const [buyingIds, setBuyingIds] = useState<readonly string[]>([]);
  const [pendingRemove, setPendingRemove] = useState<Product | null>(null);
  const [buyToast, setBuyToast] = useState<string | null>(null);

  /** Recarga el listado, los ajustes y refresca el «ahora». */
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
      // Sin inventario legible → lista vacía (la app nunca se rompe).
      setProducts([]);
    }
  }, [t]);

  // Recarga al abrir y en cada vuelta a la pantalla (add/consumir/ajustes).
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // Re-render con etiquetas correctas mientras la pantalla queda abierta.
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const rows = useMemo(
    () => buildInventoryRows(products, settings, nowMs),
    [products, settings, nowMs],
  );

  const setBusy = useCallback((id: string, busy: boolean) => {
    setBusyIds(prev => (busy ? [...prev, id] : prev.filter(busyId => busyId !== id)));
  }, []);

  /** Consumir 1 unidad (resta; elimina si llega a 0). */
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

  /** Quitar el producto del inventario. */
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

  /** Añade el producto a la lista de la compra (copia nombre/cantidad/unidad). */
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

  return (
    <View style={styles.screen} testID="inventory-screen">
      <Header
        title={t('inventory.title')}
        actionIcon="plus"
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
          icon="🥬"
          title={t('inventory.emptyTitle')}
          message={t('inventory.emptyMessage')}
          ctaLabel={t('inventory.emptyCta')}
          onCtaPress={() => navigation.navigate(ROUTES.ADD)}
          testID="inventory-empty-state"
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={rows}
          keyExtractor={row => row.product.id}
          renderItem={({item: row}) => (
            <Card
              variant="interactive"
              accent={row.accent}
              onPress={() => {
                if (!busyIds.includes(row.product.id)) {
                  navigation.navigate(ROUTES.ADD, {productId: row.product.id});
                }
              }}
              testID={`inventory-card-${row.product.id}`}
              accessibilityLabel={t('inventory.editA11y', {
                emoji: row.emoji,
                name: row.product.name,
                expiry: row.expiryText,
              })}>
              <View style={styles.row}>
                <Text style={styles.emoji} aria-hidden={true}>
                  {row.emoji}
                </Text>
                <View style={styles.info}>
                  <Text style={styles.name} numberOfLines={2}>
                    {row.product.name}
                  </Text>
                  <Text
                    style={[
                      styles.expiry,
                      row.expiryStatus === 'expired' && {color: theme.colors.danger},
                    ]}>
                    {row.quantityText} · {row.expiryText}
                  </Text>
                  <Text style={styles.expiry}>
                    {row.product.expiresAt !== undefined &&
                      displayDate(row.product.expiresAt) + ' · '}
                    {t('inventory.edit')}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Button
                    variant="secondary"
                    label={t('inventory.buy')}
                    accessibilityLabel={t('inventory.buyA11y', {name: row.product.name})}
                    onPress={() => {
                      void onBuy(row.product);
                    }}
                    disabled={buyingIds.includes(row.product.id)}
                    testID={`inventory-buy-${row.product.id}`}
                  />
                  <Button
                    variant="secondary"
                    label={t('inventory.consume')}
                    onPress={() => {
                      void onConsume(row.product);
                    }}
                    disabled={busyIds.includes(row.product.id)}
                    testID={`inventory-consume-${row.product.id}`}
                  />
                  <Button
                    variant="ghost"
                    label={t('inventory.remove')}
                    onPress={() => setPendingRemove(row.product)}
                    disabled={busyIds.includes(row.product.id)}
                    testID={`inventory-remove-${row.product.id}`}
                  />
                </View>
              </View>
            </Card>
          )}
        />
      )}
      <BottomSheet
        title={t('inventory.removeTitle')}
        visible={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        testID="inventory-remove-sheet">
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            {t('inventory.removeConfirm', {name: pendingRemove?.name ?? ''})}
          </Text>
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
            variant="ghost"
            label={t('common.cancel')}
            onPress={() => setPendingRemove(null)}
            testID="inventory-remove-cancel"
          />
        </View>
      </BottomSheet>
      {buyToast !== null && (
        <Toast
          visible={true}
          message={buyToast}
          variant="info"
          duration={2000}
          onDismiss={() => setBuyToast(null)}
          testID="inventory-buy-toast"
        />
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {flex: 1, backgroundColor: theme.colors.bg},
    list: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    emoji: {fontSize: 24},
    info: {flex: 1, gap: theme.spacing[1]},
    name: {...theme.typography.bodyStrong, color: theme.colors.onBg},
    expiry: {...theme.typography.caption, color: theme.colors.onBgMuted},
    actions: {
      flexDirection: 'column',
      gap: theme.spacing[1],
      alignItems: 'stretch',
    },
    confirm: {
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    confirmText: {...theme.typography.body, color: theme.colors.onBg},
  });
