import React, {useCallback, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {useResponsive} from '../theme/interaction';
import {hapticSuccess} from '../theme/haptics';
import {repositories} from '../../data/repositories/repositoryFactory';
import {readCatalog, saveCatalog} from '../../data/storage/catalog';
import {catalogKey, remember, purchasedProduct, transfer} from '../../domain/catalog';
import {scheduleReminders} from '../../services/reminders';
import {Suggestions} from './Suggestions';
import {STORAGE_LOCATIONS, type Template, UNITS, type Product, type Unit} from '../../domain/types';
import {validateEan} from '../../domain/validation';
import {Header} from '../components/Header';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {TextInput} from '../components/TextInput';
import {Chip} from '../components/Chip';
import {Toast} from '../components/Toast';
import {
  emptyProductForm,
  maskDate,
  parseDisplayDate,
  formFromEanRecord,
  formFromOff,
  formFromProduct,
  formFromVision,
  isProductFormValid,
  productFromForm,
  validateProductForm,
} from './addProduct.logic';
import {pickImage, isCameraAvailable} from './pickImage';
import {recognizeProduct} from '../../services/visionClient';
import {fetchProductByEan, OFF_BASE_URL} from '../../services/openFoodFacts';
import {AiConsent} from '../components/AiConsent';
import {unitLabel} from '../i18n/units';
import {useI18n} from '../i18n/useI18n';
import {AlertIcon, BarcodeIcon, CameraIcon, CheckIcon, EditIcon} from '../components/icons';
type PendingConsent =
  | {
      readonly kind: 'photo';
      readonly base64: string;
      readonly mimeType: string | undefined;
    }
  | {
      readonly kind: 'ean';
      readonly ean: string;
    };
export type AddMode = 'menu' | 'manual';
type FieldKey = 'name' | 'quantity' | 'expiryDate' | 'ean';
const EMPTY_TOUCHED: Readonly<Record<FieldKey, boolean>> = {
  name: false,
  quantity: false,
  expiryDate: false,
  ean: false,
};
export function AddProductScreen(props: RootStackScreenProps<'Add'>): React.JSX.Element {
  return (
    <ProductEditor
      key={props.route.params?.productId ?? props.route.params?.position ?? -1}
      {...props}
    />
  );
}
function ProductEditor({navigation, route}: RootStackScreenProps<'Add'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const {isRowCard} = useResponsive();
  const styles = makeStyles(theme);
  const productId = route.params?.productId;
  const [original, setOriginal] = useState<Product | null>();
  const {duplicate, purchases, codes, position = 0} = route.params ?? {};
  const purchase = purchases?.[position];
  const code = codes?.[position];
  const total = purchases?.length ?? codes?.length ?? 0;
  const [entries, setEntries] = useState<readonly Template[]>([]);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<AddMode>(purchase || code || duplicate ? 'manual' : 'menu');
  const [form, setForm] = useState(() =>
    duplicate
      ? {...formFromProduct(duplicate), expiryDate: '', opened: '', frozen: ''}
      : emptyProductForm(),
  );
  const [details, setDetails] = useState(!!purchase || !!duplicate || !!productId);
  const [dates, setDates] = useState(false);
  const saving = React.useRef(false);
  React.useEffect(() => {
    let live = true;
    void repositories.productRepository
      .list()
      .then(readCatalog)
      .catch(() => [])
      .then(list => {
        if (!live) {
          return;
        }
        setEntries(list);
        if (purchase) {
          setForm(formFromProduct(purchasedProduct(purchase, list)));
        }
        setReady(true);
      });
    return () => {
      live = false;
    };
  }, [purchase]);
  const advance = useCallback(() => {
    if (position + 1 < total) {
      navigation.setParams({position: position + 1});
    } else {
      navigation.goBack();
    }
  }, [navigation, position, total]);
  const [touched, setTouched] = useState<Readonly<Record<FieldKey, boolean>>>(EMPTY_TOUCHED);
  const [submitted, setSubmitted] = useState(false);
  React.useEffect(() => {
    if (productId === undefined) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const found = await repositories.productRepository.getById(productId);
        if (!cancelled) {
          if (found) {
            setForm(formFromProduct(found));
            setMode('manual');
          }
          setOriginal(found);
        }
      } catch {
        if (!cancelled) {
          setOriginal(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [productId]);
  const errors = validateProductForm(form);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'info' | 'error';
  } | null>(null);
  const [eanLookupState, setEanLookupState] = useState<'idle' | 'local' | 'remote' | 'notfound'>(
    'idle',
  );
  const [cameraAvailable] = useState<boolean>(() => isCameraAvailable());
  const [consent, setConsent] = useState<PendingConsent | null>(null);
  const applyForm = useCallback((next: ReturnType<typeof emptyProductForm>) => {
    setForm(next);
    setEanLookupState('idle');
    setTouched(EMPTY_TOUCHED);
    setSubmitted(false);
  }, []);
  const patchField = useCallback((patch: Partial<ReturnType<typeof emptyProductForm>>) => {
    setForm(prev => ({
      ...prev,
      ...patch,
    }));
  }, []);
  const markTouched = useCallback((field: FieldKey) => {
    setTouched(prev => (prev[field] ? prev : {...prev, [field]: true}));
  }, []);
  const errorFor = useCallback(
    (field: FieldKey): string | undefined =>
      submitted || touched[field] ? errors[field] : undefined,
    [errors, submitted, touched],
  );
  const showToast = useCallback((message: string, variant: 'info' | 'error') => {
    setToast({
      message,
      variant,
    });
  }, []);
  const onPickPhoto = useCallback(
    async (camera: boolean) => {
      setBusy(true);
      try {
        const image = await pickImage({
          camera,
        });
        if (image === null) {
          return;
        }
        setConsent({
          kind: 'photo',
          base64: image.base64,
          mimeType: image.type,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : t('add.pickError');
        showToast(message, 'error');
      } finally {
        setBusy(false);
      }
    },
    [showToast, t],
  );
  const sendPhoto = useCallback(
    async (base64: string, mimeType: string | undefined) => {
      setBusy(true);
      try {
        const settings = await repositories.settingsRepository.get();
        const suggestion = await recognizeProduct(base64, settings, {
          mimeType,
        });
        applyForm(formFromVision(suggestion));
        setMode('manual');
        showToast(t('add.photoAnalyzed'), 'info');
      } catch (error) {
        const message = error instanceof Error ? error.message : t('add.analyzeError');
        showToast(message, 'error');
      } finally {
        setBusy(false);
      }
    },
    [applyForm, showToast, t],
  );
  const lookupEan = useCallback(
    async (rawEan: string) => {
      const ean = rawEan.trim();
      if (ean.length === 0 || !validateEan(ean).valid) {
        return;
      }
      try {
        const record = await repositories.eanRepository.getByEan(ean);
        if (record !== null) {
          const previous = entries.find(x => x.product.ean === ean)?.product;
          applyForm({
            ...formFromEanRecord(record),
            location: previous?.location ?? '',
            category: previous?.category ?? record.category ?? '',
          });
          setEanLookupState('local');
          return;
        }
      } catch {}
      setConsent({
        kind: 'ean',
        ean,
      });
    },
    [applyForm, entries],
  );
  const lookupRemote = useCallback(
    async (ean: string) => {
      setBusy(true);
      try {
        const lookup = await fetchProductByEan(ean);
        if (lookup.found) {
          applyForm(formFromOff(lookup, ean));
          setEanLookupState('remote');
        } else {
          setEanLookupState('notfound');
          setForm(prev =>
            prev.ean === ean
              ? prev
              : {
                  ...prev,
                  ean,
                },
          );
        }
      } finally {
        setBusy(false);
      }
    },
    [applyForm],
  );
  const onEanEndEditing = useCallback(() => {
    if (!original && !purchase) {
      void lookupEan(form.ean);
    }
  }, [form.ean, lookupEan, original, purchase]);
  const openScanner = useCallback(() => navigation.navigate(ROUTES.SCAN), [navigation]);
  const scannedEan = route.params?.scannedEan;
  React.useEffect(() => {
    if (code && ready) {
      patchField({ean: code});
      void lookupEan(code);
    }
  }, [code, ready, patchField, lookupEan]);
  React.useEffect(() => {
    if (!ready || !scannedEan || (productId !== undefined && !original)) {
      return;
    }
    navigation.setParams({
      scannedEan: undefined,
    });
    setMode('manual');
    patchField({
      ean: scannedEan,
    });
    if (!original && !purchase) {
      void lookupEan(scannedEan);
    }
  }, [lookupEan, navigation, original, patchField, productId, scannedEan, purchase, ready]);
  const onSave = useCallback(async () => {
    if (saving.current || !ready) {
      return;
    }
    if (!isProductFormValid(form)) {
      setSubmitted(true);
      showToast(t('add.reviewFields'), 'error');
      return;
    }
    setBusy(true);
    try {
      saving.current = true;
      const draft = productFromForm(form, Date.now(), original ?? undefined);
      const product = purchase ? await transfer(purchase, draft, repositories) : draft;
      if (!purchase) {
        await repositories.productRepository.save(product);
      }
      try {
        await saveCatalog(remember(entries, product, form.favorite, !original));
      } catch {
        console.warn(t('stock.catalogError'));
      }
      if (purchase || code) {
        try {
          await scheduleReminders(
            await repositories.productRepository.list(),
            await repositories.settingsRepository.get(),
          );
        } catch {
          console.warn(t('inventory.scheduleError'));
        }
      }
      const ean = form.ean.trim();
      if (ean.length > 0 && validateProductForm(form).ean === undefined) {
        try {
          const previo = await repositories.eanRepository.getByEan(ean);
          await repositories.eanRepository.upsert({
            ean,
            name: product.name,
            defaultQuantity: {
              value: product.quantity.value,
            },
            unit: product.unit,
            ...(product.category !== undefined && {
              category: product.category,
            }),
            lastSeenAt: Date.now(),
            timesUsed: (previo?.timesUsed ?? 0) + 1,
          });
        } catch {}
      }
      hapticSuccess();
      advance();
    } catch (error) {
      const message = purchase
        ? t('shopping.error')
        : error instanceof Error
        ? error.message
        : t('add.saveError');
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
    saving.current = false;
  }, [form, advance, showToast, original, t, entries, purchase, ready, code]);
  const backToMenu = useCallback(() => {
    setMode('menu');
    applyForm(emptyProductForm());
  }, [applyForm]);
  if (productId !== undefined && !original) {
    return (
      <View style={styles.screen} testID="edit-status">
        <Header
          title={t('add.editTitle')}
          showBack={true}
          onBack={() => navigation.goBack()}
          maxWidth={theme.layout.formMaxWidth}
        />
        <View style={styles.centerState}>
          {original === undefined ? (
            <>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.centerStateText}>{t('add.loading')}</Text>
            </>
          ) : (
            <>
              <View style={styles.centerStateIcon}>
                <AlertIcon size={28} color={theme.colors.danger} />
              </View>
              <Text style={styles.centerStateTitle}>{t('add.loadError')}</Text>
              <Button
                variant="secondary"
                label={t('common.back')}
                onPress={() => navigation.goBack()}
                testID="add-load-error-back"
              />
            </>
          )}
        </View>
      </View>
    );
  }
  const consentSheet = consent !== null && (
    <AiConsent
      photo={consent.kind === 'photo'}
      endpoint={consent.kind === 'ean' ? OFF_BASE_URL : t('add.visionEndpoint')}
      visible={true}
      onCancel={() => setConsent(null)}
      onSend={() => {
        const current = consent;
        setConsent(null);
        if (current.kind === 'photo') {
          void sendPhoto(current.base64, current.mimeType);
        } else {
          void lookupRemote(current.ean);
        }
      }}
    />
  );
  if (mode === 'menu') {
    return (
      <View style={styles.screen} testID="add-screen">
        <Header
          title={t('add.title')}
          showBack={true}
          onBack={() => navigation.navigate(ROUTES.HOME)}
          maxWidth={theme.layout.contentMaxWidth}
          testID="add-header"
        />
        <ScrollView contentContainerStyle={styles.menuScroll}>
          <View style={styles.menuContainer}>
            {busy && (
              <View style={styles.busyBanner}>
                <ActivityIndicator color={theme.colors.primary} />
                <Text style={styles.busyText}>{t('add.analyzing')}</Text>
              </View>
            )}
            <Card tone="primary" testID="add-photo-card" style={styles.photoCard}>
              <View style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <CameraIcon size={24} color={theme.colors.onPrimary} />
                </View>
                <View style={styles.featureCopy}>
                  <Text style={styles.featureTitle}>{t('add.photoTitle')}</Text>
                  <Text style={styles.featureHint}>
                    {cameraAvailable ? t('add.photoHintCamera') : t('add.photoHintWeb')}
                  </Text>
                </View>
              </View>
              <View style={styles.featureActions}>
                <Button
                  label={cameraAvailable ? t('add.takePhoto') : t('add.choosePhoto')}
                  icon={<CameraIcon size={18} color={theme.colors.onPrimary} />}
                  onPress={() => {
                    void onPickPhoto(cameraAvailable);
                  }}
                  disabled={busy}
                  testID="add-photo-button"
                />
                {cameraAvailable && (
                  <Button
                    variant="secondary"
                    label={t('add.chooseGallery')}
                    disabled={busy}
                    onPress={() => {
                      void onPickPhoto(false);
                    }}
                    testID="add-gallery-button"
                  />
                )}
              </View>
            </Card>
            <View style={[styles.methodGrid, isRowCard && styles.methodGridRow]}>
              <Card style={styles.methodCard} testID="add-scan-card">
                <View style={styles.methodIcon}>
                  <BarcodeIcon size={22} color={theme.colors.primary} />
                </View>
                <Text style={styles.methodTitle}>{t('add.scanTitle')}</Text>
                <Text style={styles.methodHint}>{t('add.scanHint')}</Text>
                <View style={styles.methodAction}>
                  <Button
                    variant="secondary"
                    label={t('add.scanButton')}
                    icon={<BarcodeIcon size={18} color={theme.colors.onBg} />}
                    onPress={openScanner}
                    disabled={busy}
                    testID="add-scan-button"
                  />
                  <Button
                    variant="tonal"
                    label={t('stock.batch')}
                    onPress={() => navigation.navigate(ROUTES.SCAN, {multiple: true})}
                    disabled={busy}
                  />
                </View>
              </Card>
              <Card style={styles.methodCard} testID="add-manual-card">
                <View style={styles.methodIcon}>
                  <EditIcon size={22} color={theme.colors.primary} />
                </View>
                <Text style={styles.methodTitle}>{t('add.manualTitle')}</Text>
                <Text style={styles.methodHint}>{t('add.manualHint')}</Text>
                <View style={styles.methodAction}>
                  <Button
                    variant="secondary"
                    label={t('add.fillManual')}
                    icon={<EditIcon size={18} color={theme.colors.onBg} />}
                    onPress={() => setMode('manual')}
                    disabled={busy}
                    testID="add-manual-button"
                  />
                </View>
              </Card>
            </View>
          </View>
        </ScrollView>
        {consentSheet}
        {toast !== null && (
          <Toast
            visible={true}
            message={toast.message}
            variant={toast.variant}
            placement="top"
            duration={4500}
            onDismiss={() => setToast(null)}
            testID="add-toast"
          />
        )}
      </View>
    );
  }
  const favorite =
    form.favorite ??
    entries.find(x => catalogKey(x.product.name) === catalogKey(form.name))?.favorite ??
    false;
  const unitChips = UNITS.map((unit: Unit) => (
    <Chip
      key={unit}
      label={unitLabel(unit, t)}
      variant={form.unit === unit ? 'selected' : 'default'}
      onPress={() =>
        patchField({
          unit,
        })
      }
      testID={`add-unit-${unit}`}
    />
  ));
  return (
    <View style={styles.screen} testID="add-screen-form">
      <Header
        title={
          total
            ? t('stock.progress', {index: position + 1, total})
            : original
            ? t('add.editTitle')
            : t('add.newTitle')
        }
        showBack={true}
        onBack={original || total || duplicate ? () => navigation.goBack() : backToMenu}
        maxWidth={theme.layout.formMaxWidth}
        testID="add-form-header"
      />
      {!ready ? (
        <ActivityIndicator />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formScroll}>
          <View style={styles.formContainer}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('add.sectionDetails')}
            </Text>
            <Card style={styles.formCard}>
              <View style={styles.formFields}>
                <TextInput
                  label={t('add.name')}
                  value={form.name}
                  onChangeText={text =>
                    patchField({
                      name: text,
                    })
                  }
                  onBlur={() => markTouched('name')}
                  error={errorFor('name')}
                  placeholder={t('add.namePlaceholder')}
                  testID="add-name-input"
                />
                {!original && !total && !duplicate && (
                  <Suggestions
                    entries={entries}
                    query={form.name}
                    onSelect={p =>
                      patchField({
                        name: p.name,
                        quantity: String(p.quantity.value),
                        unit: p.unit,
                        location: p.location ?? '',
                        category: p.category ?? '',
                        ean: p.ean ?? '',
                      })
                    }
                  />
                )}
                <TextInput
                  label={t('add.quantity')}
                  type="numeric"
                  value={form.quantity}
                  onChangeText={quantity =>
                    patchField({
                      quantity,
                    })
                  }
                  onBlur={() => markTouched('quantity')}
                  error={errorFor('quantity')}
                  testID="add-quantity-input"
                />
                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>{t('add.unit')}</Text>
                  <View style={styles.chips}>{unitChips}</View>
                </View>
                <View style={styles.chips}>
                  <Chip
                    variant={favorite ? 'selected' : 'default'}
                    label={t(favorite ? 'stock.favorite' : 'stock.mark')}
                    onPress={() => patchField({favorite: !favorite})}
                  />
                  <Chip
                    label={t('stock.more')}
                    variant={details ? 'selected' : 'default'}
                    onPress={() => setDetails(!details)}
                  />
                </View>
                {details && (
                  <>
                    <Text style={styles.fieldLabel}>{t('stock.location')}</Text>
                    <View style={styles.chips}>
                      {STORAGE_LOCATIONS.map(place => (
                        <Chip
                          key={place}
                          variant={form.location === place ? 'selected' : 'default'}
                          label={t(`stock.${place}`)}
                          onPress={() =>
                            patchField({location: form.location === place ? '' : place})
                          }
                        />
                      ))}
                    </View>
                    <TextInput
                      label={t('stock.category')}
                      value={form.category ?? ''}
                      onChangeText={category => patchField({category})}
                    />
                    <View style={styles.chips}>
                      {(['dairy', 'meat', 'vegetables', 'drinks', 'canned'] as const).map(key => (
                        <Chip
                          key={key}
                          label={t(`stock.${key}`)}
                          onPress={() => patchField({category: t(`stock.${key}`)})}
                        />
                      ))}
                    </View>
                    <TextInput
                      label={t('stock.notes')}
                      value={form.notes ?? ''}
                      onChangeText={notes => patchField({notes})}
                    />
                  </>
                )}
                <View style={styles.chips}>
                  {original && (
                    <Button
                      size="sm"
                      label={t('stock.duplicate')}
                      variant="secondary"
                      disabled={busy}
                      onPress={() => navigation.replace(ROUTES.ADD, {duplicate: original})}
                    />
                  )}
                </View>
              </View>
            </Card>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('add.sectionTracking')}
            </Text>
            <Card style={styles.formCard}>
              <View style={styles.formFields}>
                <View style={styles.chips}>
                  {[false, true].map(bestBefore => (
                    <Chip
                      key={String(bestBefore)}
                      label={t(bestBefore ? 'stock.best' : 'stock.expiry')}
                      variant={!!form.bestBefore === bestBefore ? 'selected' : 'default'}
                      onPress={() => patchField({bestBefore})}
                    />
                  ))}
                  <Chip
                    label={t(form.expiryDate ? 'stock.removeDate' : 'notif.noDate')}
                    disabled={!form.expiryDate}
                    onPress={() => patchField({expiryDate: '', bestBefore: false})}
                  />
                </View>
                <TextInput
                  label={t('stock.date')}
                  value={form.expiryDate}
                  type="numeric"
                  onChangeText={text => patchField({expiryDate: maskDate(text)})}
                  onBlur={() => markTouched('expiryDate')}
                  error={errorFor('expiryDate') ? t('stock.invalidDate') : undefined}
                  placeholder={t('add.expiryPlaceholder')}
                  testID="add-expiry-input"
                />
                <Chip
                  label={t('stock.dates')}
                  variant={dates ? 'selected' : 'default'}
                  onPress={() => setDates(!dates)}
                />
                {(dates || !!form.opened || !!form.frozen) &&
                  (['opened', 'frozen'] as const).map(key => (
                    <TextInput
                      key={key}
                      label={t(`stock.${key}`)}
                      type="numeric"
                      placeholder={t('add.expiryPlaceholder')}
                      value={form[key] ?? ''}
                      error={
                        submitted && form[key] && !parseDisplayDate(form[key] ?? '')
                          ? t('stock.invalidDate')
                          : undefined
                      }
                      onChangeText={text => patchField({[key]: maskDate(text)})}
                    />
                  ))}
                <TextInput
                  label={t('add.ean')}
                  value={form.ean}
                  onChangeText={text =>
                    patchField({
                      ean: text,
                    })
                  }
                  onBlur={() => markTouched('ean')}
                  error={errorFor('ean')}
                  placeholder={t('add.eanPlaceholder')}
                  testID="add-ean-input"
                  onSubmitEditing={() => {
                    void onEanEndEditing();
                  }}
                  returnKeyLabel={t('add.eanSearchKey')}
                />
                <Button
                  variant="secondary"
                  label={t('add.scanCamera')}
                  icon={<CameraIcon size={18} color={theme.colors.onBg} />}
                  accessibilityLabel={t('add.scanCameraA11y')}
                  onPress={openScanner}
                  disabled={busy}
                  testID="add-ean-scan-button"
                />
                {eanLookupState === 'local' && (
                  <View style={styles.lookupInfo}>
                    <CheckIcon size={16} color={theme.colors.primary} />
                    <Text style={styles.lookupInfoText}>{t('add.lookupLocal')}</Text>
                  </View>
                )}
                {eanLookupState === 'remote' && (
                  <View style={styles.lookupInfo}>
                    <CheckIcon size={16} color={theme.colors.primary} />
                    <Text style={styles.lookupInfoText}>{t('add.lookupRemote')}</Text>
                  </View>
                )}
                {eanLookupState === 'notfound' && (
                  <View style={styles.lookupWarn}>
                    <AlertIcon size={16} color={theme.colors.accent} />
                    <Text style={styles.lookupWarnText}>{t('add.lookupNotFound')}</Text>
                  </View>
                )}
              </View>
            </Card>
            <View style={styles.saveRow}>
              <Button
                label={
                  position + 1 < total
                    ? t('stock.next')
                    : original
                    ? t('common.saveChanges')
                    : t('add.saveProduct')
                }
                icon={<CheckIcon size={18} color={theme.colors.onPrimary} />}
                onPress={() => {
                  void onSave();
                }}
                disabled={busy}
                loading={busy}
                testID="add-save-button"
              />
              {total > 1 && (
                <Button
                  label={t('stock.skip')}
                  variant="secondary"
                  onPress={advance}
                  disabled={busy}
                />
              )}
            </View>
          </View>
        </ScrollView>
      )}
      {consentSheet}
      {toast !== null && (
        <Toast
          visible={true}
          message={toast.message}
          variant={toast.variant}
          placement="top"
          duration={4500}
          onDismiss={() => setToast(null)}
          testID="add-toast"
        />
      )}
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
    centerState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing[6],
      gap: theme.spacing[3],
    },
    centerStateIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.colors.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerStateText: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    centerStateTitle: {
      ...theme.typography.body,
      color: theme.colors.onBg,
      textAlign: 'center',
      maxWidth: 380,
    },
    menuScroll: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    menuContainer: {
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      gap: theme.spacing[4],
    },
    busyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    busyText: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    photoCard: {
      padding: theme.spacing[5],
      gap: theme.spacing[4],
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing[4],
    },
    featureIcon: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
      flexShrink: 0,
    },
    featureCopy: {
      flex: 1,
      gap: 4,
      minWidth: 0,
    },
    featureTitle: {
      ...theme.typography.h2,
      color: theme.colors.onPrimarySoft,
    },
    featureHint: {
      ...theme.typography.body,
      fontSize: 15,
      lineHeight: 22,
      color: theme.colors.onPrimarySoft,
    },
    featureActions: {
      gap: theme.spacing[2],
    },
    methodGrid: {
      gap: theme.spacing[4],
    },
    methodGridRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    methodCard: {
      flex: 1,
      gap: theme.spacing[2],
    },
    methodIcon: {
      width: 42,
      height: 42,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primarySoft,
      marginBottom: theme.spacing[1],
    },
    methodTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    methodHint: {
      ...theme.typography.label,
      fontWeight: '400',
      color: theme.colors.onBgMuted,
      flex: 1,
    },
    methodAction: {
      marginTop: theme.spacing[2],
    },
    formScroll: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    formContainer: {
      width: '100%',
      maxWidth: theme.layout.formMaxWidth,
      alignSelf: 'center',
      gap: theme.spacing[3],
    },
    sectionTitle: {
      ...theme.typography.label,
      fontWeight: '700',
      color: theme.colors.onBgMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      fontSize: 12,
      marginTop: theme.spacing[2],
      marginLeft: theme.spacing[1],
    },
    formCard: {
      padding: theme.spacing[4],
    },
    formFields: {
      gap: theme.spacing[4],
    },
    fieldBlock: {
      gap: 6,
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
    lookupInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[3],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.primarySoft,
    },
    lookupInfoText: {
      ...theme.typography.label,
      color: theme.colors.onPrimarySoft,
      flex: 1,
    },
    lookupWarn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[3],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.accentSoft,
    },
    lookupWarnText: {
      ...theme.typography.label,
      color: theme.colors.onAccentSoft,
      flex: 1,
    },
    saveRow: {
      paddingTop: theme.spacing[2],
    },
  });
