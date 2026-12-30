import type {AppSettings} from '../../domain/types';
import {validateSettings, parseHttpUrl} from '../../domain/validation';
import {t} from '../../i18n';
export interface SettingsFormState {
  readonly visionBaseUrl: string;
  readonly visionModel: string;
  readonly visionApiKey: string;
  readonly warnDaysBefore: string;
  readonly notifyHour: string;
}
export function settingsFormFromSettings(settings: AppSettings): SettingsFormState {
  return {
    visionBaseUrl: settings.visionBaseUrl,
    visionModel: settings.visionModel,
    visionApiKey: settings.visionApiKey ?? '',
    warnDaysBefore: `${settings.warnDaysBefore}`,
    notifyHour: `${settings.notifyHour}`,
  };
}
export function parseIntegerField(raw: string): number | null {
  if (!/^-?\d+$/.test(raw.trim())) {
    return null;
  }
  return Number(raw.trim());
}
export interface SettingsFieldErrors {
  readonly visionBaseUrl?: string;
  readonly visionModel?: string;
  readonly warnDaysBefore?: string;
  readonly notifyHour?: string;
}
export function settingsFromForm(form: SettingsFormState): AppSettings {
  const apiKey = form.visionApiKey.trim();
  const warnDays = parseIntegerField(form.warnDaysBefore);
  const notifyHour = parseIntegerField(form.notifyHour);
  return {
    visionBaseUrl: form.visionBaseUrl.trim(),
    visionModel: form.visionModel.trim(),
    warnDaysBefore: warnDays ?? -1,
    notifyHour: notifyHour ?? -1,
    ...(apiKey.length > 0 && {
      visionApiKey: apiKey,
    }),
  };
}
function firstIssueMessage(
  issues: readonly {
    readonly code: string;
    readonly message: string;
  }[],
  code: string,
): string | undefined {
  const found = issues.find(i => i.code === code);
  return found?.message;
}
export function validateSettingsForm(form: SettingsFormState): SettingsFieldErrors {
  const candidate = settingsFromForm(form);
  const issues: {
    code: string;
    message: string;
  }[] = [];
  if (form.visionBaseUrl.trim().length === 0) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: t('settings.err.baseUrlRequired'),
    });
  } else if (parseHttpUrl(form.visionBaseUrl.trim()) === null) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: t('settings.err.baseUrlInvalid'),
    });
  } else if (!/^https:\/\//i.test(form.visionBaseUrl.trim())) {
    issues.push({
      code: 'SETTINGS_BASE_URL_INVALID',
      message: t('settings.err.baseUrlHttps'),
    });
  }
  if (form.visionModel.trim().length === 0) {
    issues.push({
      code: 'SETTINGS_MODEL_INVALID',
      message: t('settings.err.modelRequired'),
    });
  }
  if (parseIntegerField(form.warnDaysBefore) === null) {
    issues.push({
      code: 'SETTINGS_WARN_DAYS_INVALID',
      message: t('settings.err.warnDays'),
    });
  }
  if (parseIntegerField(form.notifyHour) === null) {
    issues.push({
      code: 'SETTINGS_NOTIFY_HOUR_INVALID',
      message: t('settings.err.notifyHour'),
    });
  }
  const result = validateSettings(candidate);
  issues.push(
    ...result.issues.map(i => ({
      code: i.code,
      message: i.message,
    })),
  );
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
    errors.visionModel = t('settings.err.modelRequired');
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
    ...(errors.visionBaseUrl !== undefined && {
      visionBaseUrl: errors.visionBaseUrl,
    }),
    ...(errors.visionModel !== undefined && {
      visionModel: errors.visionModel,
    }),
    ...(errors.warnDaysBefore !== undefined && {
      warnDaysBefore: errors.warnDaysBefore,
    }),
    ...(errors.notifyHour !== undefined && {
      notifyHour: errors.notifyHour,
    }),
  };
}
export function isSettingsFormValid(form: SettingsFormState): boolean {
  const errors = validateSettingsForm(form);
  return (
    errors.visionBaseUrl === undefined &&
    errors.visionModel === undefined &&
    errors.warnDaysBefore === undefined &&
    errors.notifyHour === undefined
  );
}
