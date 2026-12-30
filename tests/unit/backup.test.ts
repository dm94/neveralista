import {createBackup, parseBackup} from '../../src/data/storage/backup';
import {
  createProtectedSettings,
  visionEndpoint,
} from '../../src/data/repositories/protectedSettings';
import type {ApiKeyCipher} from '../../src/data/repositories/protectedSettings';
import type {AppSettings, EanRecord, Product} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import {createMockAsyncStorage} from './mockAsyncStorage';
import type {MockAsyncStorage} from './mockAsyncStorage';
import type {AsyncStorageInterface} from '../../src/data/repositories/AsyncStorageRepository';
import {KEY_SETTINGS} from '../../src/data/storage/keys';
const product: Product = {
  id: 'p-1',
  name: 'Leche',
  quantity: {
    value: 1,
  },
  unit: 'l',
  addedAt: 1_700_000_000_000,
};
const ean: EanRecord = {
  ean: '4006381333931',
  name: 'Rotulador',
  lastSeenAt: 1_700_000_000_000,
  timesUsed: 1,
};
describe('backup', () => {
  it('exporta e importa productos y EAN', () => {
    const raw = createBackup(
      [product],
      {
        [ean.ean]: ean,
      },
      123,
    );
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.products).toEqual([product]);
      expect(parsed.value.ean).toEqual({
        [ean.ean]: ean,
      });
    }
  });
  it('rechaza JSON roto, versión desconocida y productos inválidos', () => {
    expect(parseBackup('{').ok).toBe(false);
    expect(parseBackup('').ok).toBe(false);
    expect(
      parseBackup(
        JSON.stringify({
          version: 99,
          products: [],
          ean: {},
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseBackup(
        JSON.stringify({
          version: 1,
          products: [
            {
              id: 'x',
            },
          ],
          ean: {},
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseBackup(
        JSON.stringify({
          version: 1,
          products: [],
          ean: [],
        }),
      ).ok,
    ).toBe(false);
  });
  it('no incluye la API key', () => {
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      visionApiKey: 'sk-secret',
    };
    const raw = createBackup([product], {});
    expect(raw).not.toContain('sk-secret');
    expect(settings.visionApiKey).toBe('sk-secret');
  });
});
function fakeCipher(): ApiKeyCipher {
  return {
    async encrypt(value, endpoint) {
      return `enc:${endpoint}:${value.split('').reverse().join('')}`;
    },
    async decrypt(value, endpoint) {
      const prefix = `enc:${endpoint}:`;
      if (!value.startsWith(prefix)) {
        throw new Error('bad');
      }
      return value.slice(prefix.length).split('').reverse().join('');
    },
  };
}
describe('protectedSettings', () => {
  let mock: MockAsyncStorage;
  let store: AsyncStorageInterface;
  beforeEach(() => {
    mock = createMockAsyncStorage();
    store = mock as unknown as AsyncStorageInterface;
  });
  it('cifra la API key y no la escribe en claro', async () => {
    const repo = createProtectedSettings(store, fakeCipher());
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      visionApiKey: 'sk-abc',
    };
    await repo.save(settings);
    const raw = mock.store.get(KEY_SETTINGS) ?? '';
    expect(raw).not.toContain('sk-abc');
    await expect(repo.get()).resolves.toEqual(settings);
  });
  it('migra una API key antigua en claro al leerla', async () => {
    mock.store.set(
      KEY_SETTINGS,
      JSON.stringify({
        ...DEFAULT_APP_SETTINGS,
        visionApiKey: 'sk-vieja',
      }),
    );
    const repo = createProtectedSettings(store, fakeCipher());
    const settings = await repo.get();
    expect(settings.visionApiKey).toBe('sk-vieja');
    expect(mock.store.get(KEY_SETTINGS) ?? '').not.toContain('sk-vieja');
  });
  it('en web guarda la key solo en memoria', async () => {
    const repo = createProtectedSettings(store, null);
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      visionApiKey: 'sk-web',
    };
    await repo.save(settings);
    expect(mock.store.get(KEY_SETTINGS) ?? '').not.toContain('sk-web');
    expect((await repo.get()).visionApiKey).toBe('sk-web');
  });
  it('normaliza el endpoint', () => {
    expect(visionEndpoint(' https://api.openai.com/v1/// ')).toBe('https://api.openai.com/v1');
  });
});
