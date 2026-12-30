// ─── SettingsScreen (NeveraLista) ───────────────────────────────────────────
// Ajustes de la app: visión IA (baseUrl, modelo, API key), avisos
// (warnDaysBefore, notifyHour), tema (claro/oscuro/sistema), copia de
// seguridad, borrado de datos y privacidad. La lógica de validación vive en
// settings.logic.ts (pura, testeada); aquí solo React.

import React, {useCallback, useEffect, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme, ThemeMode} from '../theme/tokens';
import {useI18n} from '../i18n/useI18n';
import type {Language, MessageKey} from '../../i18n';
import {repositories, clearLocalData} from '../../data/repositories/repositoryFactory';
import {DEFAULT_APP_SETTINGS, type AppSettings} from '../../domain/types';
import {createBackup, parseBackup} from '../../data/storage/backup';
import {Header} from '../components/Header';
import {Button} from '../components/Button';
import {TextInput} from '../components/TextInput';
import {Toast} from '../components/Toast';
import {BottomSheet} from '../components/BottomSheet';
import {
  isSettingsFormValid,
  settingsFormFromSettings,
  settingsFromForm,
  validateSettingsForm,
  type SettingsFormState,
} from './settings.logic';
import {scheduleReminders} from '../../services/reminders';

type SettingsPanel = 'none' | 'export' | 'import' | 'clear';

const THEME_OPTIONS: readonly {readonly mode: ThemeMode; readonly labelKey: MessageKey}[] = [
  {mode: 'light', labelKey: 'settings.themeLight'},
  {mode: 'dark', labelKey: 'settings.themeDark'},
  {mode: 'system', labelKey: 'settings.themeSystem'},
];

const LANGUAGE_OPTIONS: readonly {readonly language: Language; readonly labelKey: MessageKey}[] = [
  {language: 'es', labelKey: 'settings.languageEs'},
  {language: 'en', labelKey: 'settings.languageEn'},
];

/** Pantalla de ajustes. */
export function SettingsScreen({navigation}: RootStackScreenProps<'Settings'>): React.JSX.Element {
  const {theme, preferences, setThemeMode} = useTheme();
  const {t, setLanguage} = useI18n();
  const styles = makeStyles(theme);

  const [form, setForm] = useState<SettingsFormState>(
    settingsFormFromSettings(DEFAULT_APP_SETTINGS),
  );
  const [errors, setErrors] = useState(
    validateSettingsForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS)),
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{message: string; variant: 'info' | 'error'} | null>(null);
  const [panel, setPanel] = useState<SettingsPanel>('none');
  const [exportJson, setExportJson] = useState('');
  const [importText, setImportText] = useState('');

  // Carga única al montar (el stack remonta la pantalla en cada visita).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const settings = await repositories.settingsRepository.get();
        if (!cancelled) {
          setForm(settingsFormFromSettings(settings));
        }
      } catch {
        if (!cancelled) {
          setForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Cambia un campo y revalida en caliente. */
  const patchField = useCallback((patch: Partial<SettingsFormState>) => {
    setForm(prev => {
      const next = {...prev, ...patch};
      setErrors(validateSettingsForm(next));
      return next;
    });
  }, []);

  /** Toast efímero. */
  const showToast = useCallback((message: string, variant: 'info' | 'error') => {
    setToast({message, variant});
  }, []);

  /** Guarda solo si la validación pasa; feedback con toast. */
  const onSave = useCallback(async () => {
    const fieldErrors = validateSettingsForm(form);
    setErrors(fieldErrors);
    if (!isSettingsFormValid(form)) {
      showToast(t('settings.reviewFields'), 'error');
      return;
    }
    setBusy(true);
    try {
      const settings: AppSettings = settingsFromForm(form);
      await repositories.settingsRepository.save(settings);
      try {
        await scheduleReminders(await repositories.productRepository.list(), settings);
      } catch {
        setToast({
          message: t('settings.savedRemindersError'),
          variant: 'error',
        });
        return;
      }
      setToast({message: t('settings.saved'), variant: 'info'});
    } catch (error) {
      const message = error instanceof Error ? error.message : t('settings.saveError');
      setToast({message, variant: 'error'});
    } finally {
      setBusy(false);
    }
  }, [form, showToast, t]);

  /** Prepara la copia de seguridad (sin API key). */
  const openExport = useCallback(async () => {
    try {
      const [products, eanRecords] = await Promise.all([
        repositories.productRepository.list(),
        repositories.eanRepository.list(),
      ]);
      const eanMap: Record<string, (typeof eanRecords)[number]> = {};
      for (const record of eanRecords) {
        eanMap[record.ean] = record;
      }
      setExportJson(createBackup(products, eanMap, await repositories.shoppingRepository.list()));
      setPanel('export');
    } catch {
      showToast(t('settings.exportError'), 'error');
    }
  }, [showToast, t]);

  /** Valida e importa la copia: reemplaza inventario y BD de EAN. */
  const onImport = useCallback(async () => {
    const parsed = parseBackup(importText);
    if (!parsed.ok) {
      showToast(parsed.error, 'error');
      return;
    }
    setBusy(true);
    try {
      const current = await repositories.productRepository.list();
      for (const product of current) {
        await repositories.productRepository.remove(product.id);
      }
      for (const product of parsed.value.products) {
        await repositories.productRepository.save(product);
      }
      await repositories.eanRepository.replaceAll(Object.values(parsed.value.ean));
      if (parsed.value.shopping !== undefined) {
        await repositories.shoppingRepository.replaceAll(parsed.value.shopping);
      }
      setImportText('');
      setPanel('none');
      showToast(
        t('settings.imported', {
          products: parsed.value.products.length,
          codes: Object.keys(parsed.value.ean).length,
        }),
        'info',
      );
    } catch {
      showToast(t('settings.importError'), 'error');
    } finally {
      setBusy(false);
    }
  }, [importText, showToast, t]);

  /** Borra todos los datos locales tras confirmar. */
  const onClear = useCallback(async () => {
    try {
      await clearLocalData();
      setForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS));
      setErrors(validateSettingsForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS)));
      setPanel('none');
      showToast(t('settings.cleared'), 'info');
    } catch {
      showToast(t('settings.clearError'), 'error');
    }
  }, [showToast, t]);

  return (
    <View style={styles.screen} testID="settings-screen">
      <Header
        title={t('settings.title')}
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.HOME)}
        testID="settings-header"
      />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.section} accessibilityRole="header">
          {t('settings.appearance')}
        </Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map(option => {
            const label = t(option.labelKey);
            return (
              <View key={option.mode} style={styles.themeOption}>
                <Button
                  variant={preferences.themeMode === option.mode ? 'primary' : 'secondary'}
                  label={label}
                  accessibilityLabel={t('settings.themeA11y', {label: label.toLowerCase()})}
                  onPress={() => setThemeMode(option.mode)}
                  testID={`settings-theme-${option.mode}`}
                />
              </View>
            );
          })}
        </View>
        <Text style={styles.section} accessibilityRole="header">
          {t('settings.language')}
        </Text>
        <View style={styles.themeRow}>
          {LANGUAGE_OPTIONS.map(option => (
            <View key={option.language} style={styles.themeOption}>
              <Button
                variant={preferences.language === option.language ? 'primary' : 'secondary'}
                label={t(option.labelKey)}
                accessibilityLabel={t(option.labelKey)}
                onPress={() => setLanguage(option.language)}
                testID={`settings-language-${option.language}`}
              />
            </View>
          ))}
        </View>

        <Text style={styles.section} accessibilityRole="header">
          {t('settings.aiSection')}
        </Text>
        <TextInput
          label={t('settings.baseUrl')}
          value={form.visionBaseUrl}
          onChangeText={text => patchField({visionBaseUrl: text})}
          error={errors.visionBaseUrl}
          placeholder={t('settings.baseUrlPlaceholder')}
          testID="settings-base-url-input"
        />
        <TextInput
          label={t('settings.model')}
          value={form.visionModel}
          onChangeText={text => patchField({visionModel: text})}
          error={errors.visionModel}
          placeholder={t('settings.modelPlaceholder')}
          testID="settings-model-input"
        />
        <TextInput
          label={t('settings.apiKey')}
          value={form.visionApiKey}
          onChangeText={text => patchField({visionApiKey: text})}
          placeholder={t('settings.apiKeyPlaceholder')}
          secure={true}
          testID="settings-api-key-input"
        />
        <Text style={styles.section} accessibilityRole="header">
          {t('settings.notifSection')}
        </Text>
        <TextInput
          label={t('settings.warnDays')}
          value={form.warnDaysBefore}
          onChangeText={text => patchField({warnDaysBefore: text})}
          error={errors.warnDaysBefore}
          type="numeric"
          testID="settings-warn-days-input"
        />
        <TextInput
          label={t('settings.notifyHour')}
          value={form.notifyHour}
          onChangeText={text => patchField({notifyHour: text})}
          error={errors.notifyHour}
          type="numeric"
          testID="settings-notify-hour-input"
        />
        <View style={styles.saveRow}>
          <Button
            label={t('settings.save')}
            onPress={() => {
              void onSave();
            }}
            disabled={busy}
            testID="settings-save-button"
          />
        </View>

        <Text style={styles.section} accessibilityRole="header">
          {t('settings.dataSection')}
        </Text>
        <Button
          variant="secondary"
          label={t('settings.export')}
          onPress={() => {
            void openExport();
          }}
          testID="settings-export-button"
        />
        <Button
          variant="secondary"
          label={t('settings.import')}
          onPress={() => setPanel('import')}
          testID="settings-import-button"
        />
        <Button
          variant="secondary"
          label={t('settings.privacy')}
          onPress={() => navigation.navigate(ROUTES.PRIVACY)}
          testID="settings-privacy-button"
        />
        <Button
          variant="destructive"
          label={t('settings.clear')}
          onPress={() => setPanel('clear')}
          testID="settings-clear-button"
        />
      </ScrollView>

      <BottomSheet
        title={t('settings.exportSheetTitle')}
        visible={panel === 'export'}
        onClose={() => setPanel('none')}
        testID="settings-export-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>{t('settings.exportSheetBody')}</Text>
          <Text selectable={true} style={styles.code} testID="settings-export-json">
            {exportJson}
          </Text>
        </View>
      </BottomSheet>

      <BottomSheet
        title={t('settings.import')}
        visible={panel === 'import'}
        onClose={() => setPanel('none')}
        testID="settings-import-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>{t('settings.importSheetBody')}</Text>
          <TextInput
            label={t('settings.importLabel')}
            value={importText}
            onChangeText={setImportText}
            testID="settings-import-input"
          />
          <Button
            label={t('settings.importConfirm')}
            onPress={() => {
              void onImport();
            }}
            disabled={busy || importText.trim().length === 0}
            testID="settings-import-confirm"
          />
        </View>
      </BottomSheet>

      <BottomSheet
        title={t('settings.clearTitle')}
        visible={panel === 'clear'}
        onClose={() => setPanel('none')}
        testID="settings-clear-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>{t('settings.clearSheetBody')}</Text>
          <Button
            variant="destructive"
            label={t('settings.clearConfirm')}
            onPress={() => {
              void onClear();
            }}
            testID="settings-clear-confirm"
          />
        </View>
      </BottomSheet>

      {toast !== null && (
        <Toast
          visible={true}
          message={toast.message}
          variant={toast.variant}
          duration={0}
          onDismiss={() => setToast(null)}
          testID="settings-toast"
        />
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {flex: 1, backgroundColor: theme.colors.bg},
    container: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    section: {...theme.typography.h3, color: theme.colors.onBg},
    themeRow: {flexDirection: 'row', gap: theme.spacing[2]},
    themeOption: {flex: 1},
    saveRow: {paddingTop: theme.spacing[2]},
    sheetBody: {paddingHorizontal: theme.spacing[4], gap: theme.spacing[3]},
    sheetText: {...theme.typography.caption, color: theme.colors.onBgMuted},
    code: {
      ...theme.typography.caption,
      color: theme.colors.onBg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      borderRadius: theme.radius.sm,
      padding: theme.spacing[2],
    },
  });
