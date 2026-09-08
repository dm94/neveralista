// ─── AddProductScreen (NeveraLista) ─────────────────────────────────────────
// Alta de producto con tres modos:
//  - FOTO: pickImage (base64, multiplataforma: input HTML en web,
//    react-native-image-picker en nativo) → recognizeProduct con los
//    ajustes del usuario → formulario de confirmación editable pre-rellenado.
//  - MANUAL: nombre/cantidad/unidad/fecha/EAN opcional. Si el EAN existe en
//    la BD local aprendida → pre-relleno instantáneo (sin IA ni red); si no
//    y está completo, lookup en Open Food Facts y pre-relleno si `found`.
//  - ESCANEO: pantalla dedicada con la cámara (react-native-camera-kit,
//    lector de códigos nativo, sin IA) que devuelve un EAN-13 validado y
//    dispara el MISMO pipeline que teclear el EAN: BD local → Open Food
//    Facts → formulario. Accesible desde el menú y desde el campo EAN.
//
// La validación/construcción vive en addProduct.logic (pura, testeada).

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ROUTES, type RootStackScreenProps } from '../../app/navigation/types';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { repositories } from '../../data/repositories/repositoryFactory';
import { UNITS, type Product, type Unit } from '../../domain/types';
import { validateEan } from '../../domain/validation';
import { Header } from '../components/Header';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextInput } from '../components/TextInput';
import { Stepper } from '../components/Stepper';
import { Chip } from '../components/Chip';
import { Toast } from '../components/Toast';
import {
  emptyProductForm,
  formFromEanRecord,
  formFromOff,
  formFromVision,
  isProductFormValid,
  productFromForm,
  validateProductForm,
} from './addProduct.logic';
// Multiplataforma: en web Metro resuelve `./pickImage` (base, con
// `<input type="file">`); en nativo `./pickImage.native.ts`
// (react-native-image-picker). El paquete NATIVO nunca se importa en web.
import { pickImage, isCameraAvailable } from './pickImage';
import { recognizeProduct } from '../../services/visionClient';
import { fetchProductByEan } from '../../services/openFoodFacts';

/** Modo de alta activo en la pantalla. */
export type AddMode = 'menu' | 'photo' | 'manual';

/** Pantalla de alta de producto. */
export function AddProductScreen({
  navigation,
}: RootStackScreenProps<'Add'>): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);

  const [mode, setMode] = useState<AddMode>('menu');
  const [form, setForm] = useState(emptyProductForm());
  const [errors, setErrors] = useState(validateProductForm(emptyProductForm()));
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ message: string; variant: 'info' | 'error' } | null>(
    null,
  );
  const [eanLookupState, setEanLookupState] = useState<
    'idle' | 'local' | 'remote' | 'notfound'
  >('idle');
  const [cameraAvailable] = useState<boolean>(() => isCameraAvailable());
  /**
   * Marca el retorno del escáner: el `useFocusEffect` de reset no debe limpiar
   * el formulario que `onCode` está a punto de rellenar.
   */
  const returningFromScan = useRef(false);

  /** Aplica un formulario nuevo (tras IA/EAN) limpiando errores previos. */
  const applyForm = useCallback((next: ReturnType<typeof emptyProductForm>) => {
    setForm(next);
    setErrors(validateProductForm(next));
    setEanLookupState('idle');
  }, []);

  /** Cambia un campo del formulario y revalida. */
  const patchField = useCallback((patch: Partial<ReturnType<typeof emptyProductForm>>) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      setErrors(validateProductForm(next));
      return next;
    });
  }, []);

  /** Toast efímero: se auto-descarta con el propio Toast (duration). */
  const showToast = useCallback((message: string, variant: 'info' | 'error') => {
    setToast({ message, variant });
  }, []);

  // ── Modo FOTO ────────────────────────────────────────────────────────────
  /** Flujo foto → IA → formulario (en web usa el input HTML de ficheros). */
  const onPickPhoto = useCallback(async () => {
    setBusy(true);
    try {
      const image = await pickImage();
      if (image === null) return; // cancelado por el usuario
      const settings = await repositories.settingsRepository.get();
      const suggestion = await recognizeProduct(image.base64, settings);
      applyForm(formFromVision(suggestion));
      setMode('manual'); // el formulario de confirmación es el modo manual
      showToast('Foto analizada. Revisa los campos y guarda.', 'info');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo analizar la foto';
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }, [applyForm, showToast]);

  // ── Modo MANUAL ──────────────────────────────────────────────────────────
  /**
   * Pipeline EAN → formulario, compartido por teclado y escáner de cámara:
   * 1) BD local aprendida (pre-relleno instantáneo, sin red); 2) Open Food
   * Facts (pre-relleno si `found`). El EAN consultado SIEMPRE queda en el
   * campo: si OFF no lo conoce, el usuario continúa a mano con el código ya
   * escrito/escaneado.
   */
  const lookupEan = useCallback(
    async (rawEan: string) => {
      const ean = rawEan.trim();
      if (ean.length === 0 || !validateEan(ean).valid) {
        return; // vacío o EAN inválido: nada que buscar
      }
      // 1) BD local aprendida: pre-relleno instantáneo, sin red.
      try {
        const record = await repositories.eanRepository.getByEan(ean);
        if (record !== null) {
          applyForm(formFromEanRecord(record));
          setEanLookupState('local');
          return;
        }
      } catch {
        // BD local ilegible: seguimos con la red.
      }
      // 2) Open Food Facts (nunca lanza; found=false en cualquier fallo).
      setBusy(true);
      try {
        const lookup = await fetchProductByEan(ean);
        if (lookup.found) {
          applyForm(formFromOff(lookup, ean));
          setEanLookupState('remote');
        } else {
          setEanLookupState('notfound');
          // Conserva el código en el formulario para el alta a mano.
          setForm((prev) => (prev.ean === ean ? prev : { ...prev, ean }));
        }
      } finally {
        setBusy(false);
      }
    },
    [applyForm],
  );

  /** Al salir del campo EAN tecleado a mano. */
  const onEanEndEditing = useCallback(() => {
    void lookupEan(form.ean);
  }, [form.ean, lookupEan]);

  /**
   * Abre el escáner de cámara (lector nativo de códigos, sin IA). El EAN
   * llega por callback de ruta: se vuelve atrás y se dispara el mismo
   * pipeline que si se hubiera tecleado.
   */
  const openScanner = useCallback(() => {
    navigation.navigate(ROUTES.SCAN, {
      onCode: (ean: string) => {
        returningFromScan.current = true;
        navigation.goBack();
        setMode('manual');
        void lookupEan(ean);
      },
    });
  }, [lookupEan, navigation]);

  /** Guarda el producto y vuelve al Inventario. */
  const onSave = useCallback(async () => {
    if (!isProductFormValid(form)) {
      setErrors(validateProductForm(form));
      showToast('Revisa los campos marcados', 'error');
      return;
    }
    setBusy(true);
    try {
      const product: Product = productFromForm(form, Date.now());
      await repositories.productRepository.save(product);

      // Aprende el EAN para futuras altas (BD local) si procede.
      const ean = form.ean.trim();
      if (ean.length > 0 && validateProductForm(form).ean === undefined) {
        try {
          // Si el EAN ya estaba aprendido, se actualiza con la última
          // confirmación y se INCREMENTA el contador de uso (no se pierde).
          const previo = await repositories.eanRepository.getByEan(ean);
          await repositories.eanRepository.upsert({
            ean,
            name: product.name,
            defaultQuantity: { value: product.quantity.value },
            unit: product.unit,
            ...(product.category !== undefined && { category: product.category }),
            lastSeenAt: Date.now(),
            timesUsed: (previo?.timesUsed ?? 0) + 1,
          });
        } catch {
          // Aprender el EAN es best-effort: no bloquea el alta.
        }
      }
      setMode('menu');
      setForm(emptyProductForm());
      navigation.navigate(ROUTES.HOME);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo guardar el producto';
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }, [form, navigation, showToast]);

  // Bloqueo del botón guardar (misma fuente que la validación).
  const canSave = useMemo(() => !busy && isProductFormValid(form), [busy, form]);

  /** Vuelve al menú de modos, descartando el formulario en curso. */
  const backToMenu = useCallback(() => {
    setMode('menu');
    applyForm(emptyProductForm());
  }, [applyForm]);

  // Al volver a entrar en la pantalla, resetea el flujo completo — salvo que
  // se regresa de escanear: `onCode` ya está rellenando el formulario y el
  // reset lo machacaría.
  useFocusEffect(
    useCallback(() => {
      if (returningFromScan.current) {
        returningFromScan.current = false;
        return;
      }
      setMode('menu');
      applyForm(emptyProductForm());
    }, [applyForm]),
  );

  // ── Render por modo ──────────────────────────────────────────────────────
  if (mode === 'menu') {
    return (
      <View style={styles.screen} testID="add-screen">
        <Header
          title="Añadir"
          showBack={true}
          onBack={() => navigation.navigate(ROUTES.HOME)}
          testID="add-header"
        />
        <View style={styles.menu}>
          <Card testID="add-photo-card">
            <Text style={styles.menuTitle}>Con una foto</Text>
            <Text style={styles.menuHint}>
              {cameraAvailable
                ? 'Haz una foto a la etiqueta de caducidad y la IA rellena el formulario.'
                : 'La cámara no está disponible en web: elige una foto de la galería y la IA rellena el formulario.'}
            </Text>
            <Button
              label={cameraAvailable ? 'Hacer foto' : 'Elegir foto'}
              onPress={() => {
                setMode('photo');
                void onPickPhoto();
              }}
              disabled={busy}
              testID="add-photo-button"
            />
          </Card>
          <Card testID="add-manual-card">
            <Text style={styles.menuTitle}>A mano</Text>
            <Text style={styles.menuHint}>
              Nombre, cantidad y fecha de caducidad. Con código de barras opcional.
            </Text>
            <Button
              variant="secondary"
              label="Rellenar a mano"
              onPress={() => setMode('manual')}
              disabled={busy}
              testID="add-manual-button"
            />
          </Card>
          <Card testID="add-scan-card">
            <Text style={styles.menuTitle}>Código de barras</Text>
            <Text style={styles.menuHint}>
              Escanea el EAN con la cámara: si ya diste de alta el producto se
              rellena solo, y si no, se busca en Open Food Facts. Sin IA.
            </Text>
            <Button
              label="Escanear código"
              onPress={openScanner}
              disabled={busy}
              testID="add-scan-button"
            />
          </Card>
        </View>
        {toast !== null && (
          <Toast
            visible={true}
            message={toast.message}
            variant={toast.variant}
            duration={0}
            onDismiss={() => setToast(null)}
            testID="add-toast"
          />
        )}
        {busy && <Text style={styles.busy}>Analizando…</Text>}
      </View>
    );
  }

  // Modo formulario (manual y confirmación de foto comparten pantalla).
  const unitChips = UNITS.map((unit: Unit) => (
    <Chip
      key={unit}
      label={unit}
      variant={form.unit === unit ? 'selected' : 'default'}
      onPress={() => patchField({ unit })}
      testID={`add-unit-${unit}`}
    />
  ));

  return (
    <View style={styles.screen} testID="add-screen-form">
      <Header
        title="Nuevo producto"
        showBack={true}
        onBack={backToMenu}
        testID="add-form-header"
      />
      <View style={styles.formContainer}>
        <TextInput
          label="Nombre"
          value={form.name}
          onChangeText={(text) => patchField({ name: text })}
          error={errors.name}
          placeholder="P. ej. Leche entera 1 l"
          testID="add-name-input"
        />
        <View style={styles.quantityRow}>
          <Stepper
            value={parseQuantity(form.quantity)}
            onChange={(value) => patchField({ quantity: `${value}` })}
            min={1}
            step={1}
            unit={form.unit}
            label="Cantidad"
            testID="add-quantity-stepper"
          />
        </View>
        <Text style={styles.fieldLabel}>Unidad</Text>
        <View style={styles.chips}>{unitChips}</View>
        <TextInput
          label="Caducidad (AAAA-MM-DD)"
          value={form.expiryDate}
          onChangeText={(text) => patchField({ expiryDate: text })}
          error={errors.expiryDate}
          placeholder="2026-09-20"
          testID="add-expiry-input"
        />
        <TextInput
          label="Código de barras (opcional)"
          value={form.ean}
          onChangeText={(text) => patchField({ ean: text })}
          error={errors.ean}
          placeholder="13 dígitos"
          testID="add-ean-input"
          onSubmitEditing={() => void onEanEndEditing()}
          returnKeyLabel="Buscar"
        />
        <Button
          variant="secondary"
          label="📷 Escanear con la cámara"
          onPress={openScanner}
          disabled={busy}
          testID="add-ean-scan-button"
        />
        {eanLookupState === 'local' && (
          <Text style={styles.lookupInfo}>📝 Rellenado desde tu historial (EAN conocido)</Text>
        )}
        {eanLookupState === 'remote' && (
          <Text style={styles.lookupInfo}>🌐 Rellenado desde Open Food Facts</Text>
        )}
        {eanLookupState === 'notfound' && (
          <Text style={styles.lookupWarn}>
            No encontrado en Open Food Facts: revisa los datos a mano.
          </Text>
        )}
        <View style={styles.saveRow}>
          <Button
            label="Guardar producto"
            onPress={() => void onSave()}
            disabled={!canSave}
            testID="add-save-button"
          />
        </View>
      </View>
      {toast !== null && (
        <Toast
          visible={true}
          message={toast.message}
          variant={toast.variant}
          duration={0}
          onDismiss={() => setToast(null)}
          testID="add-toast"
        />
      )}
    </View>
  );
}

/** Cantidad numérica para el Stepper (≥1; '' → 1). */
function parseQuantity(raw: string): number {
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.floor(value);
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.bg },
    menu: {
      flex: 1,
      padding: theme.spacing[4],
      gap: theme.spacing[4],
    },
    menuTitle: { ...theme.typography.h3, color: theme.colors.onBg },
    menuHint: { ...theme.typography.caption, color: theme.colors.onBgMuted },
    busy: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
      padding: theme.spacing[2],
    },
    formContainer: {
      flex: 1,
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    quantityRow: { alignItems: 'flex-start' },
    fieldLabel: { ...theme.typography.label, color: theme.colors.onBgMuted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[2] },
    lookupInfo: { ...theme.typography.caption, color: theme.colors.primary },
    lookupWarn: { ...theme.typography.caption, color: theme.colors.accent },
    saveRow: { paddingTop: theme.spacing[2] },
  });
