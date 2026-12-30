import {scheduleReminders} from '../../services/reminders';
// ─── SettingsScreen (NeveraLista) ───────────────────────────────────────────
// Ajustes de la app: visión IA (baseUrl, modelo, API key) y avisos
// (warnDaysBefore, notifyHour). Carga los ajustes persistidos, edita en el
// formulario y SOLO guarda si `validateSettings` (dominio) pasa. La lógica
// vive en settings.logic.ts (pura, testeada); aquí solo React.

import React, {useCallback, useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {repositories} from '../../data/repositories/repositoryFactory';
import {DEFAULT_APP_SETTINGS, type AppSettings} from '../../domain/types';
import {Header} from '../components/Header';
import {Button} from '../components/Button';
import {TextInput} from '../components/TextInput';
import {Toast} from '../components/Toast';
import {
  isSettingsFormValid,
  settingsFormFromSettings,
  settingsFromForm,
  validateSettingsForm,
  type SettingsFormState,
} from './settings.logic';

/** Pantalla de ajustes. */
export function SettingsScreen({navigation}: RootStackScreenProps<'Settings'>): React.JSX.Element {
  const {theme} = useTheme();
  const styles = makeStyles(theme);

  const [form, setForm] = useState<SettingsFormState>(
    settingsFormFromSettings(DEFAULT_APP_SETTINGS),
  );
  const [errors, setErrors] = useState(
    validateSettingsForm(settingsFormFromSettings(DEFAULT_APP_SETTINGS)),
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{message: string; variant: 'info' | 'error'} | null>(null);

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

  /** Toast efímero (auto-descarte con el propio Toast). */
  const showToast = useCallback((message: string, variant: 'info' | 'error') => {
    setToast({message, variant});
  }, []);

  /** Guarda solo si la validación pasa; feedback con toast. */
  const onSave = useCallback(async () => {
    const fieldErrors = validateSettingsForm(form);
    setErrors(fieldErrors);
    if (!isSettingsFormValid(form)) {
      showToast('Revisa los campos marcados', 'error');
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
          message: 'Ajustes guardados. No se pudieron actualizar los avisos.',
          variant: 'error',
        });
        return;
      }
      setToast({message: 'Ajustes guardados', variant: 'info'});
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudieron guardar los ajustes';
      setToast({message, variant: 'error'});
    } finally {
      setBusy(false);
    }
  }, [form, showToast]);

  return (
    <View style={styles.screen} testID="settings-screen">
      <Header
        title="Ajustes"
        showBack={true}
        onBack={() => navigation.navigate(ROUTES.HOME)}
        testID="settings-header"
      />
      <View style={styles.container}>
        <Text style={styles.section} accessibilityRole="header">
          Visión IA
        </Text>
        <TextInput
          label="URL base del servicio de visión"
          value={form.visionBaseUrl}
          onChangeText={text => patchField({visionBaseUrl: text})}
          error={errors.visionBaseUrl}
          placeholder="https://api.openai.com/v1"
          testID="settings-base-url-input"
        />
        <TextInput
          label="Modelo de visión"
          value={form.visionModel}
          onChangeText={text => patchField({visionModel: text})}
          error={errors.visionModel}
          placeholder="gpt-4o-mini"
          testID="settings-model-input"
        />
        <TextInput
          label="API key (opcional; no se muestra nunca)"
          value={form.visionApiKey}
          onChangeText={text => patchField({visionApiKey: text})}
          placeholder="sk-…"
          secure={true}
          testID="settings-api-key-input"
        />
        <Text style={styles.section} accessibilityRole="header">
          Avisos de caducidad
        </Text>
        <TextInput
          label="Avisar con días de antelación (0–30)"
          value={form.warnDaysBefore}
          onChangeText={text => patchField({warnDaysBefore: text})}
          error={errors.warnDaysBefore}
          type="numeric"
          testID="settings-warn-days-input"
        />
        <TextInput
          label="Hora del aviso (0–23)"
          value={form.notifyHour}
          onChangeText={text => patchField({notifyHour: text})}
          error={errors.notifyHour}
          type="numeric"
          testID="settings-notify-hour-input"
        />
        <View style={styles.saveRow}>
          <Button
            label="Guardar ajustes"
            onPress={() => {
              void onSave();
            }}
            disabled={busy}
            testID="settings-save-button"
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
      flex: 1,
      padding: theme.spacing[4],
      gap: theme.spacing[3],
    },
    section: {...theme.typography.h3, color: theme.colors.onBg},
    saveRow: {paddingTop: theme.spacing[2]},
  });
