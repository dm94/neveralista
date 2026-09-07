// ─── Tests: settings.logic (mapeo AppSettings ↔ formulario y validación) ─────
// Lógica pura de la pantalla de ajustes: pre-relleno desde AppSettings,
// reensamblado desde el formulario y reparto de errores por campo con
// `validateSettings` del dominio.

import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import type { AppSettings } from '../../src/domain/types';
import {
  isSettingsFormValid,
  parseIntegerField,
  settingsFormFromSettings,
  settingsFromForm,
  validateSettingsForm,
} from '../../src/ui/screens/settings.logic';

const API_KEY = 'sk-test-123';

function settings(patch: Partial<AppSettings> = {}): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...patch };
}

function formValido(patch = {}) {
  return {
    visionBaseUrl: 'https://api.openai.com/v1',
    visionModel: 'gpt-4o-mini',
    visionApiKey: API_KEY,
    warnDaysBefore: '3',
    notifyHour: '9',
    ...patch,
  };
}

// ─── parseIntegerField ───────────────────────────────────────────────────────

describe('parseIntegerField', () => {
  it('enteros válidos (con signo y espacios)', () => {
    expect(parseIntegerField('3')).toBe(3);
    expect(parseIntegerField(' 12 ')).toBe(12);
    expect(parseIntegerField('-1')).toBe(-1);
  });

  it('no-enteros → null', () => {
    expect(parseIntegerField('3,5')).toBeNull();
    expect(parseIntegerField('')).toBeNull();
    expect(parseIntegerField('abc')).toBeNull();
  });
});

// ─── Mapeos AppSettings ↔ formulario ────────────────────────────────────────

describe('settingsFormFromSettings / settingsFromForm', () => {
  it('pre-rellena el formulario desde los ajustes (key vacía si no hay)', () => {
    const form = settingsFormFromSettings(settings());
    expect(form).toEqual({
      visionBaseUrl: 'https://api.openai.com/v1',
      visionModel: 'gpt-4o-mini',
      visionApiKey: '',
      warnDaysBefore: '3',
      notifyHour: '9',
    });
  });

  it('ida y vuelta sin API key: el AppSettings no la incluye', () => {
    const form = settingsFormFromSettings(settings());
    const reconstruido = settingsFromForm(form);
    expect('visionApiKey' in reconstruido).toBe(false);
    expect(reconstruido).toEqual({
      visionBaseUrl: 'https://api.openai.com/v1',
      visionModel: 'gpt-4o-mini',
      warnDaysBefore: 3,
      notifyHour: 9,
    });
  });

  it('ida y vuelta con API key: se conserva', () => {
    const form = settingsFormFromSettings(settings({ visionApiKey: API_KEY }));
    expect(settingsFromForm(form).visionApiKey).toBe(API_KEY);
  });
});

// ─── Validación por campo ────────────────────────────────────────────────────

describe('validateSettingsForm / isSettingsFormValid', () => {
  it('formulario válido → sin errores', () => {
    expect(validateSettingsForm(formValido())).toEqual({});
    expect(isSettingsFormValid(formValido())).toBe(true);
  });

  it('URL base vacía o no-http(s) → error en visionBaseUrl', () => {
    const vacia = validateSettingsForm(formValido({ visionBaseUrl: '' }));
    expect(vacia.visionBaseUrl).toBe('La URL base es obligatoria');
    const ftp = validateSettingsForm(formValido({ visionBaseUrl: 'ftp://x' }));
    expect(ftp.visionBaseUrl).toContain('http');
  });

  it('modelo vacío → error en visionModel', () => {
    const errors = validateSettingsForm(formValido({ visionModel: '' }));
    expect(errors.visionModel).toBe('El modelo de visión es obligatorio');
  });

  it('días de aviso fuera de rango o no-entero → error en warnDaysBefore', () => {
    expect(
      validateSettingsForm(formValido({ warnDaysBefore: '31' })).warnDaysBefore,
    ).toBeDefined();
    expect(
      validateSettingsForm(formValido({ warnDaysBefore: '-1' })).warnDaysBefore,
    ).toBeDefined();
    expect(
      validateSettingsForm(formValido({ warnDaysBefore: '2,5' })).warnDaysBefore,
    ).toBeDefined();
    expect(
      validateSettingsForm(formValido({ warnDaysBefore: '0' })).warnDaysBefore,
    ).toBeUndefined(); // 0 es válido
  });

  it('hora fuera de rango o no-entera → error en notifyHour', () => {
    expect(
      validateSettingsForm(formValido({ notifyHour: '24' })).notifyHour,
    ).toBeDefined();
    expect(
      validateSettingsForm(formValido({ notifyHour: 'x' })).notifyHour,
    ).toBeDefined();
    expect(
      validateSettingsForm(formValido({ notifyHour: '23' })).notifyHour,
    ).toBeUndefined(); // 23 es válido
  });

  it('API key vacía NO es error (es opcional)', () => {
    const errors = validateSettingsForm(formValido({ visionApiKey: '' }));
    expect(Object.values(errors)).toEqual([]);
  });
});
