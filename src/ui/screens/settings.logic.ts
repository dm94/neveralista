// ─── Ajustes — lógica pura (NeveraLista) ────────────────────────────────────
// Sin React: mapeo AppSettings ↔ formulario, validación por campo con
// `validateSettings` (dominio) y construcción del AppSettings final.

import type {AppSettings} from '../../domain/types';
import {validateSettings, parseHttpUrl} from '../../domain/validation';

// ─── Estado del formulario ───────────────────────────────────────────────────

/** Campos editables de la pantalla de ajustes (inputs = strings). */
export interface SettingsFormState {
  readonly visionBaseUrl: string;
  readonly visionModel: string;
  /** Vacío = sin key (no se guarda nada en su ausencia). */
  readonly visionApiKey: string;
  /** Días de aviso como texto del input numérico. */
  readonly warnDaysBefore: string;
  /** Hora de aviso como texto del input numérico. */
  readonly notifyHour: string;
}

/** Formulario inicial a partir de los ajustes cargados. */
export function settingsFormFromSettings(settings: AppSettings): SettingsFormState {
  return {
    visionBaseUrl: settings.visionBaseUrl,
    visionModel: settings.visionModel,
    visionApiKey: settings.visionApiKey ?? '',
    warnDaysBefore: `${settings.warnDaysBefore}`,
    notifyHour: `${settings.notifyHour}`,
  };
}

// ─── Parseo de campos numéricos ──────────────────────────────────────────────

/** Entero de un texto de input; `null` si no es un entero. */
export function parseIntegerField(raw: string): number | null {
  if (!/^-?\d+$/.test(raw.trim())) {
    return null;
  }
  return Number(raw.trim());
}

// ─── Errores por campo ───────────────────────────────────────────────────────

/** Errores por campo de la pantalla de ajustes (vacío = todo válido). */
export interface SettingsFieldErrors {
  readonly visionBaseUrl?: string;
  readonly visionModel?: string;
  readonly warnDaysBefore?: string;
  readonly notifyHour?: string;
}

/** Reensambla el `AppSettings` a partir del formulario (sin validar). */
export function settingsFromForm(form: SettingsFormState): AppSettings {
  const apiKey = form.visionApiKey.trim();
  const warnDays = parseIntegerField(form.warnDaysBefore);
  const notifyHour = parseIntegerField(form.notifyHour);
  return {
    visionBaseUrl: form.visionBaseUrl.trim(),
    visionModel: form.visionModel.trim(),
    warnDaysBefore: warnDays ?? -1, // inválido; validateSettings lo detecta
    notifyHour: notifyHour ?? -1, // inválido; validateSettings lo detecta
    ...(apiKey.length > 0 && {visionApiKey: apiKey}),
  };
}

/** Mensaje del primer issue de un código concreto, o undefined. */
function firstIssueMessage(
  issues: readonly {readonly code: string; readonly message: string}[],
  code: string,
): string | undefined {
  const found = issues.find(i => i.code === code);
  return found?.message;
}

/**
 * Valida el formulario con `validateSettings` del dominio y reparte los
 * issues por campo:
 *  - baseUrl/model no vacíos y baseUrl http(s) válida;
 *  - warnDaysBefore entero en [0, 30];
 *  - notifyHour entero en [0, 23].
 */
export function validateSettingsForm(form: SettingsFormState): SettingsFieldErrors {
  const candidate = settingsFromForm(form);
  const issues: {code: string; message: string}[] = [];
  if (form.visionBaseUrl.trim().length === 0) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: 'La URL base es obligatoria',
    });
  } else if (parseHttpUrl(form.visionBaseUrl.trim()) === null) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: 'La URL base debe ser una URL http(s) válida',
    });
  } else if (!/^https:\/\//i.test(form.visionBaseUrl.trim())) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: 'La URL base debe usar HTTPS',
    });
  }
  if (form.visionModel.trim().length === 0) {
    issues.push({
      code: 'SETTINGS_MODEL_INVALID',
      message: 'El modelo de visión es obligatorio',
    });
  }
  if (parseIntegerField(form.warnDaysBefore) === null) {
    issues.push({
      code: 'SETTINGS_WARN_DAYS_INVALID',
      message: 'Los días de aviso deben ser un entero entre 0 y 30',
    });
  }
  if (parseIntegerField(form.notifyHour) === null) {
    issues.push({
      code: 'SETTINGS_NOTIFY_HOUR_INVALID',
      message: 'La hora de aviso debe ser un entero entre 0 y 23',
    });
  }
  // Los rangos exactos y la validez estructural los fija el dominio:
  const result = validateSettings(candidate);
  issues.push(...result.issues.map(i => ({code: i.code, message: i.message})));

  const errors: {
    visionBaseUrl?: string;
    visionModel?: string;
    warnDaysBefore?: string;
    notifyHour?: string;
  } = {};

  const baseUrlMessage = firstIssueMessage(issues, 'SETTINGS_BASE_URL_INVALID');
  if (baseUrlMessage !== undefined) {
    errors.visionBaseUrl = baseUrlMessage;
  }
  if (form.visionModel.trim().length === 0) {
    errors.visionModel = 'El modelo de visión es obligatorio';
  }
  const warnMessage = firstIssueMessage(issues, 'SETTINGS_WARN_DAYS_INVALID');
  if (warnMessage !== undefined) {
    errors.warnDaysBefore = warnMessage;
  }
  const hourMessage = firstIssueMessage(issues, 'SETTINGS_NOTIFY_HOUR_INVALID');
  if (hourMessage !== undefined) {
    errors.notifyHour = hourMessage;
  }

  return {
    ...(errors.visionBaseUrl !== undefined && {visionBaseUrl: errors.visionBaseUrl}),
    ...(errors.visionModel !== undefined && {visionModel: errors.visionModel}),
    ...(errors.warnDaysBefore !== undefined && {warnDaysBefore: errors.warnDaysBefore}),
    ...(errors.notifyHour !== undefined && {notifyHour: errors.notifyHour}),
  };
}

/** `true` si el formulario de ajustes no tiene errores. */
export function isSettingsFormValid(form: SettingsFormState): boolean {
  const errors = validateSettingsForm(form);
  return (
    errors.visionBaseUrl === undefined &&
    errors.visionModel === undefined &&
    errors.warnDaysBefore === undefined &&
    errors.notifyHour === undefined
  );
}
