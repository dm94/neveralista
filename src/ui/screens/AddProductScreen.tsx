import React, {useCallback, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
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
import {useI18n} from '../i18n/useI18n';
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
export function AddProductScreen(props: RootStackScreenProps<'Add'>): React.JSX.Element {
  return <ProductEditor key={props.route.params?.productId} {...props} />;
}
function ProductEditor({navigation, route}: RootStackScreenProps<'Add'>): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const productId = route.params?.productId;
  const [original, setOriginal] = useState<Product | null>();
  const [mode, setMode] = useState<AddMode>('menu');
  const [form, setForm] = useState(() => emptyProductForm());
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
  }, []);
  const patchField = useCallback((patch: Partial<ReturnType<typeof emptyProductForm>>) => {
    setForm(prev => ({
      ...prev,
      ...patch,
    }));
  }, []);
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
  const canSave = useMemo(() => !busy && isProductFormValid(form), [busy, form]);
  const backToMenu = useCallback(() => {
    setMode('menu');
    applyForm(emptyProductForm());
  }, [applyForm]);
  if (productId !== undefined && !original) {
    return (
      <View style={styles.screen} testID="edit-status">
        <Header title={t('add.editTitle')} showBack={true} onBack={() => navigation.goBack()} />
        <View style={styles.menu}>
          <Text style={styles.menuHint}>
            {original === null ? t('add.loadError') : t('add.loading')}
          </Text>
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
          testID="add-header"
        />
        <ScrollView contentContainerStyle={styles.menu}>
          <Card testID="add-photo-card">
            <Text style={styles.menuTitle}>{t('add.photoTitle')}</Text>
            <Text style={styles.menuHint}>
              {cameraAvailable ? t('add.photoHintCamera') : t('add.photoHintWeb')}
            </Text>
            <Button
              label={cameraAvailable ? t('add.takePhoto') : t('add.choosePhoto')}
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
          </Card>
          <Card testID="add-manual-card">
            <Text style={styles.menuTitle}>{t('add.manualTitle')}</Text>
            <Text style={styles.menuHint}>{t('add.manualHint')}</Text>
            <Button
              variant="secondary"
              label={t('add.fillManual')}
              onPress={() => setMode('manual')}
              disabled={busy}
              testID="add-manual-button"
            />
          </Card>
          <Card testID="add-scan-card">
            <Text style={styles.menuTitle}>{t('add.scanTitle')}</Text>
            <Text style={styles.menuHint}>{t('add.scanHint')}</Text>
            <Button
              label={t('add.scanButton')}
              onPress={openScanner}
              disabled={busy}
              testID="add-scan-button"
            />
          </Card>
        </ScrollView>
        {toast !== null && (
          <Toast
            visible={true}
            message={toast.message}
            variant={toast.variant}
            duration={4500}
            onDismiss={() => setToast(null)}
            testID="add-toast"
          />
        )}
        {busy && <Text style={styles.busy}>{t('add.analyzing')}</Text>}
      </View>
    );
  }
  const unitChips = UNITS.map((unit: Unit) => (
    <Chip
      key={unit}
      label={unit}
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
        testID="add-form-header"
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formContainer}>
        <TextInput
          label={t('add.name')}
          value={form.name}
          onChangeText={text =>
            patchField({
              name: text,
            })
          }
          error={errors.name}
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
          error={errors.quantity}
          testID="add-quantity-input"
        />
        <Text style={styles.fieldLabel}>{t('add.unit')}</Text>
        <View style={styles.chips}>{unitChips}</View>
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
          error={errors.expiryDate}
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
          error={errors.ean}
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
          accessibilityLabel={t('add.scanCameraA11y')}
          onPress={openScanner}
          disabled={busy}
          testID="add-ean-scan-button"
        />
        {eanLookupState === 'local' && (
          <Text style={styles.lookupInfo}>{t('add.lookupLocal')}</Text>
        )}
        {eanLookupState === 'remote' && (
          <Text style={styles.lookupInfo}>{t('add.lookupRemote')}</Text>
        )}
        {eanLookupState === 'notfound' && (
          <Text style={styles.lookupWarn}>{t('add.lookupNotFound')}</Text>
        )}
        <View style={styles.saveRow}>
          <Button
            label={original ? t('common.saveChanges') : t('add.saveProduct')}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave}
            testID="add-save-button"
          />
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
      backgroundColor: theme.colors.bg,
    },
    menu: {
      padding: theme.spacing[4],
      gap: theme.spacing[4],
    },
    menuTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    menuHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    busy: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
      padding: theme.spacing[2],
    },
    formContainer: {
      padding: theme.spacing[4],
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
    lookupInfo: {
      ...theme.typography.caption,
      color: theme.colors.primary,
    },
    lookupWarn: {
      ...theme.typography.caption,
      color: theme.colors.accent,
    },
    saveRow: {
      paddingTop: theme.spacing[2],
    },
  });
