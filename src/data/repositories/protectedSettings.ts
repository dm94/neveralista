// ─── Ajustes con API key protegida ───────────────────────────────────────────
// En Android la API key se cifra con Android Keystore (NeveraSecrets) y se
// guarda como `encryptedVisionKey`. En web no se persiste: vive solo en
// memoria mientras la página está abierta.
// Las claves antiguas en claro (`visionApiKey`) se migran al leerlas.

import {DEFAULT_APP_SETTINGS, type AppSettings} from '../../domain/types';
import {validateSettings} from '../../domain/validation';
import {KEY_SETTINGS} from '../storage/keys';
import {decode, encode, isAppSettings} from '../storage/serializer';
import type {AsyncStorageInterface} from './AsyncStorageRepository';
import type {SettingsRepository} from './types';

export interface ApiKeyCipher {
  encrypt(value: string, endpoint: string): Promise<string>;
  decrypt(value: string, endpoint: string): Promise<string>;
}

/** Endpoint normalizado usado como dato asociado del cifrado (AAD). */
export function visionEndpoint(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

export function createProtectedSettings(
  store: AsyncStorageInterface,
  cipher: ApiKeyCipher | null,
): SettingsRepository {
  let pageKey: {endpoint: string; value: string} | null = null;

  // Una migración lenta nunca pisa un guardado o borrado posterior.
  let pending = Promise.resolve();
  function run<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function save(settings: AppSettings): Promise<void> {
    const {visionApiKey, ...preferences} = settings;
    const endpoint = visionEndpoint(settings.visionBaseUrl);
    const encryptedVisionKey =
      cipher && visionApiKey ? await cipher.encrypt(visionApiKey, endpoint) : undefined;
    await store.setItem(
      KEY_SETTINGS,
      encode({...preferences, ...(encryptedVisionKey !== undefined && {encryptedVisionKey})}),
    );
    pageKey = !cipher && visionApiKey ? {endpoint, value: visionApiKey} : null;
  }

  async function get(): Promise<AppSettings> {
    const raw = await store.getItem(KEY_SETTINGS);
    const result = decode(raw, isAppSettings);
    if (!result.ok) {
      pageKey = null;
      return DEFAULT_APP_SETTINGS;
    }

    const {encryptedVisionKey, ...preferences} = result.value as AppSettings & {
      encryptedVisionKey?: unknown;
    };
    const endpoint = visionEndpoint(preferences.visionBaseUrl);
    let visionApiKey = '';
    try {
      if (typeof encryptedVisionKey === 'string' && cipher) {
        visionApiKey = await cipher.decrypt(encryptedVisionKey, endpoint);
      } else if (preferences.visionApiKey) {
        // Migración: la clave en claro se vuelve a guardar cifrada (o fuera del disco en web).
        await save(preferences);
        visionApiKey = cipher ? preferences.visionApiKey : '';
      } else if (!cipher && pageKey?.endpoint === endpoint) {
        visionApiKey = pageKey.value;
      }
    } catch {
      // El resto de ajustes sigue usable; la migración se reintenta al leer.
      visionApiKey = '';
    }
    if (!validateSettings(preferences).valid) {
      return DEFAULT_APP_SETTINGS;
    }
    return visionApiKey.length > 0 ? {...preferences, visionApiKey} : preferences;
  }

  return {get: () => run(get), save: next => run(() => save(next))};
}
