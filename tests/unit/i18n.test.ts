import {
  detectDeviceLanguage,
  isLanguage,
  localeFor,
  setActiveLanguage,
  t,
  translate,
} from '../../src/i18n';
import {en} from '../../src/i18n/en';
import {es} from '../../src/i18n/es';
import {normalizePreferences} from '../../src/data/repositories/preferencesRepository';
afterEach(() => setActiveLanguage('es'));
describe('i18n', () => {
  it('todas las claves existen en español e inglés', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });
  it('traduce e interpola parámetros', () => {
    expect(
      translate('es', 'inventory.removeConfirm', {
        name: 'Leche',
      }),
    ).toBe('¿Quitar «Leche» del inventario?');
    expect(
      translate('en', 'inventory.removeConfirm', {
        name: 'Milk',
      }),
    ).toBe('Remove “Milk” from the inventory?');
  });
  it('usa plurales con count', () => {
    expect(
      translate('es', 'notif.expiresIn', {
        name: 'Leche',
        count: 1,
      }),
    ).toBe('🟡 Leche caduca en 1 día');
    expect(
      translate('es', 'notif.expiresIn', {
        name: 'Leche',
        count: 3,
      }),
    ).toBe('🟡 Leche caduca en 3 días');
    expect(
      translate('en', 'notif.expiresIn', {
        name: 'Milk',
        count: 3,
      }),
    ).toBe('🟡 Milk expires in 3 days');
  });
  it('t() sigue el idioma activo', () => {
    setActiveLanguage('en');
    expect(t('nav.settings')).toBe('Settings');
    setActiveLanguage('es');
    expect(t('nav.settings')).toBe('Ajustes');
  });
  it('valida y detecta idiomas', () => {
    expect(isLanguage('es')).toBe(true);
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(['es', 'en']).toContain(detectDeviceLanguage());
    expect(localeFor('es')).toBe('es-ES');
    expect(localeFor('en')).toBe('en-GB');
  });
});
describe('preferencias de idioma', () => {
  it('añade el idioma del dispositivo a preferencias antiguas', () => {
    const prefs = normalizePreferences({
      themeMode: 'dark',
    });
    expect(prefs.themeMode).toBe('dark');
    expect(['es', 'en']).toContain(prefs.language);
  });
  it('conserva el idioma guardado', () => {
    expect(
      normalizePreferences({
        themeMode: 'light',
        language: 'en',
      }),
    ).toEqual({
      themeMode: 'light',
      language: 'en',
    });
  });
  it('ignora un idioma guardado no soportado', () => {
    const prefs = normalizePreferences({
      themeMode: 'system',
      language: 'fr',
    });
    expect(['es', 'en']).toContain(prefs.language);
  });
});
