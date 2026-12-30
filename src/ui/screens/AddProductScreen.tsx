import React, {useCallback, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {useResponsive} from '../theme/interaction';
import {repositories} from '../../data/repositories/repositoryFactory';
import {UNITS, type Product, type Unit} from '../../domain/types';
import {validateEan} from '../../domain/validation';
import {Header} from '../components/Header';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {TextInput} from '../components/TextInput';
import {Chip} from '../components/Chip';
import {Toast} from '../components/Toast';
import {
  emptyProductForm,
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
  return <ProductEditor key={props.route.params?.productId} {...props} />;
}
function ProductEditor({navigation, route}: RootStackScreenProps<'Add'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const {isRowCard} = useResponsive();
  const styles = makeStyles(theme);
  const productId = route.params?.productId;
  const [original, setOriginal] = useState<Product | null>();
  const [mode, setMode] = useState<AddMode>('menu');
  const [form, setForm] = useState(() => emptyProductForm());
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
          applyForm(formFromEanRecord(record));
          setEanLookupState('local');
          return;
        }
      } catch {}
      setConsent({
        kind: 'ean',
        ean,
      });
    },
    [applyForm],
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
    if (!original) {
      void lookupEan(form.ean);
    }
  }, [form.ean, lookupEan, original]);
  const openScanner = useCallback(() => navigation.navigate(ROUTES.SCAN), [navigation]);
  const scannedEan = route.params?.scannedEan;
  React.useEffect(() => {
    if (!scannedEan || (productId !== undefined && !original)) {
      return;
    }
    navigation.setParams({
      scannedEan: undefined,
    });
    setMode('manual');
    patchField({
      ean: scannedEan,
    });
    if (!original) {
      void lookupEan(scannedEan);
    }
  }, [lookupEan, navigation, original, patchField, productId, scannedEan]);
  const onSave = useCallback(async () => {
    if (!isProductFormValid(form)) {
      setSubmitted(true);
      showToast(t('add.reviewFields'), 'error');
      return;
    }
    setBusy(true);
    try {
      const product: Product = productFromForm(form, Date.now(), original ?? undefined);
      await repositories.productRepository.save(product);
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
      navigation.goBack();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('add.saveError');
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }, [form, navigation, showToast, original, t]);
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
        title={original ? t('add.editTitle') : t('add.newTitle')}
        showBack={true}
        onBack={original ? () => navigation.goBack() : backToMenu}
        maxWidth={theme.layout.formMaxWidth}
        testID="add-form-header"
      />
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
            </View>
          </Card>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t('add.sectionTracking')}
          </Text>
          <Card style={styles.formCard}>
            <View style={styles.formFields}>
              <TextInput
                label={t('add.expiry')}
                value={form.expiryDate}
                type="numeric"
                onChangeText={text => {
                  const digits = text.replace(/\//g, '');
                  const expiryDate = digits
                    .replace(/^(\d{2})(\d)/, '$1/$2')
                    .replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
                  patchField({
                    expiryDate,
                  });
                }}
                onBlur={() => markTouched('expiryDate')}
                error={errorFor('expiryDate')}
                placeholder={t('add.expiryPlaceholder')}
                testID="add-expiry-input"
              />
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
              label={original ? t('common.saveChanges') : t('add.saveProduct')}
              icon={<CheckIcon size={18} color={theme.colors.onPrimary} />}
              onPress={() => {
                void onSave();
              }}
              disabled={busy}
              loading={busy}
              testID="add-save-button"
            />
          </View>
        </View>
      </ScrollView>
      {consent !== null && (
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
      )}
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
