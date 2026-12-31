import React, {useCallback, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {backupFiles} from '../../services/backupFiles';
import {AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme, ThemeMode} from '../theme/tokens';
import {focusRing, useInteraction, useResponsive} from '../theme/interaction';
import {useI18n} from '../i18n/useI18n';
import type {Language, MessageKey} from '../../i18n';
import {translate} from '../../i18n';
import {repositories, clearLocalData} from '../../data/repositories/repositoryFactory';
import {DEFAULT_APP_SETTINGS, type AppSettings} from '../../domain/types';
import {readCatalog} from '../../data/storage/catalog';
import {createBackup, parseBackup, restoreBackup, type BackupData} from '../../data/storage/backup';
import {Header} from '../components/Header';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Chip} from '../components/Chip';
import {TextInput} from '../components/TextInput';
import {Toast} from '../components/Toast';
import {BottomSheet} from '../components/BottomSheet';
import {
  CalendarIcon,
  CameraIcon,
  ChevronRightIcon,
  DownloadIcon,
  LockIcon,
  SlidersIcon,
  TrashIcon,
  UploadIcon,
  AlertIcon,
} from '../components/icons';
import {
  isSettingsFormValid,
  settingsFormFromSettings,
  settingsFromForm,
  validateSettingsForm,
  type SettingsFormState,
} from './settings.logic';
import {reminders, scheduleReminders, type ReminderStatus} from '../../services/reminders';
type SettingsPanel = 'none' | 'export' | 'import' | 'clear';
const THEME_OPTIONS: readonly {
  readonly mode: ThemeMode;
  readonly labelKey: MessageKey;
}[] = [
  {
    mode: 'light',
    labelKey: 'settings.themeLight',
  },
  {
    mode: 'dark',
    labelKey: 'settings.themeDark',
  },
  {
    mode: 'system',
    labelKey: 'settings.themeSystem',
  },
];
const LANGUAGE_OPTIONS: readonly {
  readonly language: Language;
  readonly labelKey: MessageKey;
}[] = [
  {
    language: 'es',
    labelKey: 'settings.languageEs',
  },
  {
    language: 'en',
    labelKey: 'settings.languageEn',
  },
];
function SectionHeader({
  icon,
  title,
  hint,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly hint: string;
}): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIcon}>{icon}</View>
      <View style={styles.sectionCopy}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.sectionHint}>{hint}</Text>
      </View>
    </View>
  );
}
function ActionRow({
  icon,
  title,
  hint,
  onPress,
  testID,
  destructive = false,
  last = false,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly hint: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly destructive?: boolean;
  readonly last?: boolean;
}): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const foreground = destructive ? theme.colors.danger : theme.colors.onBg;
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      style={[
        styles.actionRow,
        !last && styles.actionRowDivider,
        {
          backgroundColor: hovered
            ? destructive
              ? theme.colors.dangerSoft
              : theme.colors.surfaceMuted
            : 'transparent',
        },
        focusRing(focused, theme.colors.primary),
      ]}>
      <View
        style={[
          styles.actionIcon,
          {
            backgroundColor: destructive ? theme.colors.dangerSoft : theme.colors.primarySoft,
          },
        ]}>
        {icon}
      </View>
      <View style={styles.actionCopy}>
        <Text style={[styles.actionTitle, {color: foreground}]}>{title}</Text>
        <Text style={styles.actionHint}>{hint}</Text>
      </View>
      <ChevronRightIcon
        size={18}
        color={destructive ? theme.colors.danger : theme.colors.onBgFaint}
      />
    </Pressable>
  );
}
export function SettingsScreen({navigation}: RootStackScreenProps<'Settings'>): React.JSX.Element {
  const {theme, preferences, setThemeMode, resetPreferencesAfterClear} = useTheme();
  const {t, setLanguage, language: appLanguage, locale} = useI18n();
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const reloadStatus = useCallback(() => {
    reminders
      ?.status()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);
  useEffect(() => {
    if (!reminders) {
      return;
    }
    reminders.setLanguage(appLanguage);
    reloadStatus();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        reloadStatus();
      }
    });
    const timer = setInterval(reloadStatus, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [appLanguage, reloadStatus]);
  const {isCompact} = useResponsive();
  const styles = makeStyles(theme);
  const [form, setForm] = useState<SettingsFormState>(
    settingsFormFromSettings(DEFAULT_APP_SETTINGS),
  );
  const [errors, setErrors] = useState(
    validateSettingsForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS)),
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'info' | 'error';
  } | null>(null);
  const [panel, setPanel] = useState<SettingsPanel>('none');
  const [exportJson, setExportJson] = useState('');
  const [preview, setPreview] = useState<BackupData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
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
  const patchField = useCallback((patch: Partial<SettingsFormState>) => {
    setForm(prev => {
      const next = {
        ...prev,
        ...patch,
      };
      setErrors(validateSettingsForm(next));
      return next;
    });
  }, []);
  const showToast = useCallback((message: string, variant: 'info' | 'error') => {
    setToast({
      message,
      variant,
    });
  }, []);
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
        reloadStatus();
      } catch {
        setToast({
          message: t('settings.savedRemindersError'),
          variant: 'error',
        });
        return;
      }
      setToast({
        message: t('settings.saved'),
        variant: 'info',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : t('settings.saveError');
      setToast({
        message,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  }, [form, showToast, t, reloadStatus]);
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
      setExportJson(
        createBackup(
          products,
          eanMap,
          await repositories.shoppingRepository.list(),
          Date.now(),
          await readCatalog(products),
        ),
      );
      setPanel('export');
    } catch {
      showToast(t('settings.exportError'), 'error');
    }
  }, [showToast, t]);
  const exportFile = async (share: boolean) => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const saved = share
        ? await backupFiles.share?.(exportJson)
        : await backupFiles.save(exportJson);
      if (saved) {
        setPanel('none');
        setExportJson('');
        if (!share) {
          showToast(t('backup.saved'), 'info');
        }
      }
    } catch {
      setPanel('none');
      setExportJson('');
      showToast(t('settings.exportError'), 'error');
    } finally {
      setBusy(false);
    }
  };
  const chooseFile = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    setImportError(null);
    try {
      const raw = await backupFiles.select();
      if (raw === null) {
        return;
      }
      const parsed = parseBackup(raw);
      setPreview(parsed.ok ? parsed.value : null);
      if (!parsed.ok) {
        setImportError(parsed.error);
      }
      setPanel('import');
    } catch {
      setPreview(null);
      setImportError(t('backup.unreadable'));
      setPanel('import');
    } finally {
      setBusy(false);
    }
  };
  const onImport = useCallback(async () => {
    if (!preview || busy) {
      return;
    }
    setBusy(true);
    setImportError(null);
    try {
      await restoreBackup(preview, AsyncStorage, Platform.OS === 'android');
      setPreview(null);
      setPanel('none');
      try {
        await scheduleReminders(preview.products, await repositories.settingsRepository.get());
        reloadStatus();
      } catch {
        showToast(t('inventory.scheduleError'), 'error');
        return;
      }
      showToast(
        t('settings.imported', {
          products: preview.products.length,
          codes: Object.keys(preview.ean).length,
        }),
        'info',
      );
    } catch (error) {
      setImportError(
        error instanceof Error && error.message === t('backup.tooLarge')
          ? error.message
          : t('settings.importError'),
      );
    } finally {
      setBusy(false);
    }
  }, [preview, busy, showToast, t, reloadStatus]);
  const onClear = useCallback(async () => {
    setClearError(null);
    setBusy(true);
    try {
      await backupFiles.clearCache();
      await clearLocalData();
      setForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS));
      setErrors(validateSettingsForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS)));
      setPreview(null);
      setExportJson('');
      const language = resetPreferencesAfterClear();
      setPanel('none');
      try {
        await scheduleReminders([], DEFAULT_APP_SETTINGS);
        reloadStatus();
        showToast(translate(language, 'settings.cleared'), 'info');
      } catch {
        showToast(translate(language, 'inventory.scheduleError'), 'error');
      }
    } catch {
      setClearError(t('settings.clearError'));
    } finally {
      setBusy(false);
    }
  }, [resetPreferencesAfterClear, showToast, t, reloadStatus]);
  return (
    <View style={styles.screen} testID="settings-screen">
      <Header
        title={t('settings.title')}
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.HOME)}
        maxWidth={theme.layout.readMaxWidth}
        testID="settings-header"
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.container}>
        <View style={styles.content}>
          <Card style={styles.card}>
            <SectionHeader
              icon={<SlidersIcon size={18} color={theme.colors.primary} />}
              title={t('settings.appearance')}
              hint={t('settings.appearanceHint')}
            />
            <View style={styles.group}>
              <Text style={styles.groupLabel}>{t('settings.themeLabel')}</Text>
              <View style={styles.chipRow}>
                {THEME_OPTIONS.map(option => {
                  const label = t(option.labelKey);
                  return (
                    <Chip
                      key={option.mode}
                      label={label}
                      variant={preferences.themeMode === option.mode ? 'selected' : 'default'}
                      accessibilityLabel={t('settings.themeA11y', {
                        label: label.toLowerCase(),
                      })}
                      onPress={() => setThemeMode(option.mode)}
                      testID={`settings-theme-${option.mode}`}
                    />
                  );
                })}
              </View>
            </View>
            <View style={styles.divider} />
            <View style={styles.group}>
              <Text style={styles.groupLabel}>{t('settings.language')}</Text>
              <View style={styles.chipRow}>
                {LANGUAGE_OPTIONS.map(option => (
                  <Chip
                    key={option.language}
                    label={t(option.labelKey)}
                    variant={preferences.language === option.language ? 'selected' : 'default'}
                    accessibilityLabel={t(option.labelKey)}
                    onPress={() => setLanguage(option.language)}
                    testID={`settings-language-${option.language}`}
                  />
                ))}
              </View>
            </View>
          </Card>

          <Card style={styles.card}>
            <SectionHeader
              icon={<CameraIcon size={18} color={theme.colors.primary} />}
              title={t('settings.aiSection')}
              hint={t('settings.aiHint')}
            />
            <View style={styles.fields}>
              <TextInput
                label={t('settings.baseUrl')}
                value={form.visionBaseUrl}
                onChangeText={text =>
                  patchField({
                    visionBaseUrl: text,
                  })
                }
                error={errors.visionBaseUrl}
                placeholder={t('settings.baseUrlPlaceholder')}
                testID="settings-base-url-input"
              />
              <TextInput
                label={t('settings.model')}
                value={form.visionModel}
                onChangeText={text =>
                  patchField({
                    visionModel: text,
                  })
                }
                error={errors.visionModel}
                placeholder={t('settings.modelPlaceholder')}
                testID="settings-model-input"
              />
              <TextInput
                label={t('settings.apiKey')}
                value={form.visionApiKey}
                onChangeText={text =>
                  patchField({
                    visionApiKey: text,
                  })
                }
                placeholder={t('settings.apiKeyPlaceholder')}
                secure={true}
                testID="settings-api-key-input"
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <SectionHeader
              icon={<CalendarIcon size={18} color={theme.colors.primary} />}
              title={t('settings.notifSection')}
              hint={t('settings.notifHint')}
            />
            <View style={styles.fields}>
              <View style={[styles.inlineFields, isCompact && styles.inlineFieldsColumn]}>
                <View style={styles.inlineField}>
                  <TextInput
                    label={t('settings.warnDays')}
                    value={form.warnDaysBefore}
                    onChangeText={text =>
                      patchField({
                        warnDaysBefore: text,
                      })
                    }
                    error={errors.warnDaysBefore}
                    type="numeric"
                    testID="settings-warn-days-input"
                  />
                </View>
                <View style={styles.inlineField}>
                  <TextInput
                    label={t('settings.notifyHour')}
                    value={form.notifyHour}
                    onChangeText={text =>
                      patchField({
                        notifyHour: text,
                      })
                    }
                    error={errors.notifyHour}
                    type="numeric"
                    testID="settings-notify-hour-input"
                  />
                </View>
              </View>
              {reminders && (
                <>
                  {status ? (
                    <>
                      <Text style={styles.sheetText}>
                        {t(
                          status.permission && status.channel
                            ? 'settings.active'
                            : 'settings.blocked',
                        )}
                      </Text>
                      <Text style={styles.sheetText}>
                        {t('settings.diagnostics', {
                          permission: t(status.permission ? 'settings.on' : 'settings.off'),
                          channel: t(status.channel ? 'settings.on' : 'settings.off'),
                          battery: t(status.battery ? 'settings.on' : 'settings.off'),
                          restricted: t(status.restricted ? 'settings.on' : 'settings.off'),
                        })}
                      </Text>
                      {status.permission && status.channel && (
                        <Text style={styles.sheetText}>
                          {status.next
                            ? t('settings.next', {
                                date: new Date(status.next).toLocaleString(locale, {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }),
                              })
                            : t('settings.noNext')}
                        </Text>
                      )}
                    </>
                  ) : (
                    <Text style={styles.sheetText}>{t('settings.noStatus')}</Text>
                  )}
                  <Button
                    variant="tonal"
                    label={t('settings.testReminder')}
                    onPress={() => {
                      void reminders
                        ?.testNotification()
                        .then(ok =>
                          showToast(
                            t(ok ? 'settings.testSent' : 'settings.blocked'),
                            ok ? 'info' : 'error',
                          ),
                        )
                        .catch(() => showToast(t('settings.testFailed'), 'error'));
                    }}
                  />
                  <Button
                    variant="secondary"
                    label={t('settings.openNotifications')}
                    onPress={() => reminders?.openSettings()}
                  />
                </>
              )}
              <Button
                label={t('settings.save')}
                size="lg"
                onPress={() => {
                  void onSave();
                }}
                disabled={busy}
                loading={busy}
                testID="settings-save-button"
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <SectionHeader
              icon={<LockIcon size={18} color={theme.colors.primary} />}
              title={t('settings.dataSection')}
              hint={t('settings.dataHint')}
            />
            <View style={styles.actions}>
              <ActionRow
                icon={<DownloadIcon size={18} color={theme.colors.primary} />}
                title={t('settings.export')}
                hint={t('settings.exportHint')}
                onPress={() => {
                  void openExport();
                }}
                testID="settings-export-button"
              />
              <ActionRow
                icon={<UploadIcon size={18} color={theme.colors.primary} />}
                title={t('settings.import')}
                hint={t('settings.importHint')}
                onPress={() => {
                  void chooseFile();
                }}
                testID="settings-import-button"
              />
              <ActionRow
                icon={<LockIcon size={18} color={theme.colors.primary} />}
                title={t('settings.privacy')}
                hint={t('settings.privacyHint')}
                onPress={() => navigation.navigate(ROUTES.PRIVACY)}
                testID="settings-privacy-button"
              />
              <ActionRow
                icon={<TrashIcon size={18} color={theme.colors.danger} />}
                title={t('settings.clear')}
                hint={t('settings.clearHint')}
                onPress={() => {
                  setClearError(null);
                  setPanel('clear');
                }}
                testID="settings-clear-button"
                destructive={true}
                last={true}
              />
            </View>
          </Card>
        </View>
      </ScrollView>

      <BottomSheet
        title={t('settings.exportSheetTitle')}
        visible={panel === 'export'}
        onClose={() => {
          if (!busy) {
            setPanel('none');
            setExportJson('');
          }
        }}
        testID="settings-export-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>{t('settings.exportSheetBody')}</Text>
          <Button
            label={t('backup.save')}
            loading={busy}
            disabled={busy}
            onPress={() => {
              void exportFile(false);
            }}
            testID="backup-save"
          />
          {backupFiles.share && (
            <Button
              label={t('backup.share')}
              variant="secondary"
              disabled={busy}
              onPress={() => {
                void exportFile(true);
              }}
              testID="backup-share"
            />
          )}
        </View>
      </BottomSheet>

      <BottomSheet
        title={t('settings.import')}
        visible={panel === 'import'}
        onClose={() => {
          if (busy) {
            return;
          }
          setImportError(null);
          setPreview(null);
          setPanel('none');
        }}
        testID="settings-import-sheet">
        <View style={styles.sheetBody}>
          {preview && (
            <>
              <Text style={styles.sheetText}>{t('settings.importSheetBody')}</Text>
              <Text style={styles.sheetText} testID="backup-preview">
                {t('backup.summary', {
                  products: preview.products.length,
                  codes: Object.keys(preview.ean).length,
                  templates: preview.templates?.length ?? 0,
                })}
                {'\n'}
                {preview.shopping
                  ? t('backup.shopping', {items: preview.shopping.length})
                  : t('backup.keepShopping')}
              </Text>
            </>
          )}
          {importError !== null && (
            <View style={styles.sheetError} accessibilityRole="alert">
              <AlertIcon size={16} color={theme.colors.danger} />
              <Text style={styles.sheetErrorText} testID="settings-import-error">
                {importError}
              </Text>
            </View>
          )}
          {preview && (
            <Button
              label={t('settings.importConfirm')}
              onPress={() => {
                void onImport();
              }}
              disabled={busy}
              testID="settings-import-confirm"
            />
          )}
          <Button
            variant="secondary"
            label={t('common.cancel')}
            disabled={busy}
            onPress={() => {
              setPreview(null);
              setPanel('none');
            }}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        title={t('settings.clearTitle')}
        visible={panel === 'clear'}
        onClose={() => {
          if (busy) {
            return;
          }
          setClearError(null);
          setPanel('none');
        }}
        testID="settings-clear-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.sheetText}>{t('settings.clearSheetBody')}</Text>
          {clearError !== null && (
            <View style={styles.sheetError} accessibilityRole="alert">
              <AlertIcon size={16} color={theme.colors.danger} />
              <Text style={styles.sheetErrorText} testID="settings-clear-error">
                {clearError}
              </Text>
            </View>
          )}
          <Button
            variant="destructive"
            label={t('settings.clearConfirm')}
            onPress={() => {
              void onClear();
            }}
            disabled={busy}
            loading={busy}
            testID="settings-clear-confirm"
          />
        </View>
      </BottomSheet>

      {toast !== null && (
        <Toast
          visible={true}
          message={toast.message}
          variant={toast.variant}
          duration={4000}
          onDismiss={() => setToast(null)}
          testID="settings-toast"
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
    container: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[4],
      paddingBottom: theme.spacing[8],
    },
    content: {
      width: '100%',
      maxWidth: theme.layout.readMaxWidth,
      alignSelf: 'center',
      gap: theme.spacing[4],
    },
    card: {
      gap: theme.spacing[4],
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing[3],
    },
    sectionIcon: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    sectionCopy: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    sectionHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      lineHeight: 18,
    },
    group: {
      gap: theme.spacing[2],
    },
    groupLabel: {
      ...theme.typography.label,
      fontWeight: '600',
      color: theme.colors.onBg,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.outline,
    },
    fields: {
      gap: theme.spacing[4],
    },
    inlineFields: {
      flexDirection: 'row',
      gap: theme.spacing[3],
    },
    inlineFieldsColumn: {
      flexDirection: 'column',
    },
    inlineField: {
      flex: 1,
      minWidth: 0,
    },
    actions: {
      gap: 0,
      marginHorizontal: -theme.spacing[2],
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      paddingHorizontal: theme.spacing[2],
      paddingVertical: theme.spacing[3],
      borderRadius: theme.radius.md,
      cursor: 'pointer',
    },
    actionRowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
    },
    actionIcon: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    actionCopy: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    actionTitle: {
      ...theme.typography.bodyStrong,
      fontSize: 15,
    },
    actionHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    sheetBody: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[3],
    },
    sheetText: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      lineHeight: 18,
    },
    sheetError: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      padding: theme.spacing[3],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.dangerSoft,
    },
    sheetErrorText: {
      ...theme.typography.label,
      color: theme.colors.onDangerSoft,
      flex: 1,
    },
  });
