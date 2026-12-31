import {createBackup, parseBackup, restoreBackup} from '../../src/data/storage/backup';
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
import {
  KEY_SETTINGS,
  KEY_PRODUCTS,
  KEY_TEMPLATES,
  KEY_EAN,
  KEY_SHOPPING,
} from '../../src/data/storage/keys';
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

describe('file restore', () => {
  function setup() {
    const values = new Map<string, string>([
      [KEY_PRODUCTS, 'old products'],
      [KEY_SETTINGS, 'private'],
      [KEY_SHOPPING, 'old shopping'],
      [KEY_EAN, 'old codes'],
    ]);
    const storage = {
      multiSet: jest.fn(async (entries: [string, string][]) => {
        for (const [key, value] of entries) {
          values.set(key, value);
        }
      }),
      multiGet: jest.fn(async (keys: string[]) =>
        keys.map(key => [key, values.get(key) ?? null] as const),
      ),
      removeItem: jest.fn(async (key: string) => {
        values.delete(key);
      }),
    };
    return {values, storage};
  }
  const data = {products: [product], ean: {[ean.ean]: ean}};
  it('submits one transaction on Android and keeps shopping when absent', async () => {
    const {values, storage} = setup();
    await restoreBackup(data, storage, true);
    expect(storage.multiSet).toHaveBeenCalledTimes(1);
    expect(values.get(KEY_PRODUCTS)).toBe(JSON.stringify(data.products));
    expect(values.get(KEY_EAN)).toBe(JSON.stringify(data.ean));
    expect(values.get(KEY_TEMPLATES)).toBe('[]');
    expect(values.get(KEY_SHOPPING)).toBe('old shopping');
    expect(values.get(KEY_SETTINGS)).toBe('private');
  });
  it('rejects oversized UTF-8 rows before writing on Android', async () => {
    const {storage} = setup();
    await expect(
      restoreBackup({...data, products: [{...product, notes: 'ñ'.repeat(1000001)}]}, storage, true),
    ).rejects.toThrow();
    expect(storage.multiSet).not.toHaveBeenCalled();
  });
  it('restores previous values on a non-transactional write failure', async () => {
    const {values, storage} = setup();
    const previous = new Map(values);
    storage.multiSet.mockImplementationOnce(async entries => {
      for (const [key, value] of entries) {
        values.set(key, value);
      }
      throw new Error('full');
    });
    await expect(restoreBackup({...data, shopping: []}, storage, false)).rejects.toThrow('full');
    expect(values).toEqual(previous);
  });
  it('rejects duplicate ids, accepts a BOM and strips API secrets even from extended records', () => {
    const extra = {...product, visionApiKey: 'secret', apiKey: 'secret'};
    const json = createBackup([extra], {});
    expect(json).not.toContain('secret');
    expect(parseBackup('\uFEFF' + json).ok).toBe(true);
    expect(parseBackup(createBackup([product, product], {})).ok).toBe(false);
  });
});
