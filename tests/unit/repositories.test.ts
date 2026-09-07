// ─── Tests: repositorios sobre mockAsyncStorage ──────────────────────────────
// Cada test crea un mock fresco y repositorios construidos sobre él, sin tocar
// el AsyncStorage real ni el singleton del factory.

import type { AppSettings, EanRecord, Product } from '../../src/domain/types';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import { createMockAsyncStorage, populateMockStore } from './mockAsyncStorage';
import type { MockAsyncStorage } from './mockAsyncStorage';
import {
  createAsyncStorageRepositories,
  type AsyncStorageInterface,
} from '../../src/data/repositories/AsyncStorageRepository';
import {
  KEY_EAN,
  KEY_PRODUCTS,
  KEY_SETTINGS,
} from '../../src/data/storage/keys';

let mock: MockAsyncStorage;
let repos: ReturnType<typeof createAsyncStorageRepositories>;

beforeEach(() => {
  mock = createMockAsyncStorage();
  repos = createAsyncStorageRepositories(
    mock as unknown as AsyncStorageInterface,
  );
});

/** Producto válido de ejemplo. */
function makeProduct(patch: Record<string, unknown> = {}): Product {
  const base: Record<string, unknown> = {
    id: 'p-1',
    name: 'Leche entera',
    quantity: { value: 1 },
    unit: 'l',
    addedAt: 1_700_000_000_000,
    expiresAt: 1_700_100_000_000,
    location: 'fridge',
  };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete base[key];
    else base[key] = value;
  }
  return base as unknown as Product;
}

function makeRecord(patch: Record<string, unknown> = {}): EanRecord {
  const base: Record<string, unknown> = {
    ean: '4006381333931',
    name: 'Rotulador',
    defaultQuantity: { value: 1 },
    unit: 'unit',
    lastSeenAt: 1_700_000_000_000,
    timesUsed: 1,
  };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete base[key];
    else base[key] = value;
  }
  return base as unknown as EanRecord;
}

// ─── productRepository ───────────────────────────────────────────────────────

describe('productRepository (AsyncStorage mock)', () => {
  it('lista vacía cuando no hay nada guardado', async () => {
    await expect(repos.products.list()).resolves.toEqual([]);
  });

  it('save añade y getById lo recupera', async () => {
    const p = makeProduct();
    await repos.products.save(p);
    await expect(repos.products.getById('p-1')).resolves.toEqual(p);
    await expect(repos.products.list()).resolves.toEqual([p]);
  });

  it('save actualiza si el id ya existe (no duplica)', async () => {
    await repos.products.save(makeProduct());
    const editado = makeProduct({ name: 'Leche semidesnatada' });
    await repos.products.save(editado);
    const lista = await repos.products.list();
    expect(lista).toHaveLength(1);
    expect(lista[0]?.name).toBe('Leche semidesnatada');
  });

  it('getById devuelve null para un id desconocido', async () => {
    await repos.products.save(makeProduct());
    await expect(repos.products.getById('no-existe')).resolves.toBeNull();
  });

  it('remove elimina solo el producto indicado', async () => {
    await repos.products.save(makeProduct({ id: 'a' }));
    await repos.products.save(makeProduct({ id: 'b' }));
    await repos.products.remove('a');
    const lista = await repos.products.list();
    expect(lista.map((p: Product) => p.id)).toEqual(['b']);
  });

  it('escribe con la clave correcta y JSON legible', async () => {
    await repos.products.save(makeProduct());
    expect(mock.store.has(KEY_PRODUCTS)).toBe(true);
    const crudo = mock.store.get(KEY_PRODUCTS) ?? '';
    expect(() => JSON.parse(crudo)).not.toThrow();
    expect(JSON.parse(crudo)).toHaveLength(1);
  });

  it('degrada a lista vacía ante un blob corrupto (no lanza)', async () => {
    populateMockStore(mock, { [KEY_PRODUCTS]: '{{no es json' });
    await expect(repos.products.list()).resolves.toEqual([]);
  });

  it('degrada a lista vacía ante un blob con forma inválida', async () => {
    populateMockStore(mock, {
      [KEY_PRODUCTS]: JSON.stringify([{ id: 'x', name: '' }]),
    });
    await expect(repos.products.list()).resolves.toEqual([]);
  });

  it('degrada a lista vacía ante datos de la app anterior (gym)', async () => {
    populateMockStore(mock, {
      [KEY_PRODUCTS]: JSON.stringify([
        { id: 't1', name: 'Push', createdAt: 1, updatedAt: 2, exercises: [] },
      ]),
    });
    await expect(repos.products.list()).resolves.toEqual([]);
  });
});

// ─── eanRepository ───────────────────────────────────────────────────────────

describe('eanRepository (AsyncStorage mock)', () => {
  it('getByEan devuelve null si el EAN es desconocido', async () => {
    await expect(repos.ean.getByEan('4006381333931')).resolves.toBeNull();
  });

  it('upsert guarda y getByEan lo devuelve', async () => {
    const r = makeRecord();
    await repos.ean.upsert(r);
    await expect(repos.ean.getByEan('4006381333931')).resolves.toEqual(r);
  });

  it('upsert reemplaza un registro existente', async () => {
    await repos.ean.upsert(makeRecord({ name: 'Viejo' }));
    await repos.ean.upsert(makeRecord({ name: 'Nuevo' }));
    const r = await repos.ean.getByEan('4006381333931');
    expect(r?.name).toBe('Nuevo');
  });

  it('incrementUsage suma timesUsed y refresca lastSeenAt', async () => {
    await repos.ean.upsert(makeRecord({ timesUsed: 2 }));
    const ahora = 1_800_000_000_000;
    const r = await repos.ean.incrementUsage('4006381333931', ahora);
    expect(r).not.toBeNull();
    expect(r?.timesUsed).toBe(3);
    expect(r?.lastSeenAt).toBe(ahora);
    const guardado = await repos.ean.getByEan('4006381333931');
    expect(guardado?.timesUsed).toBe(3);
  });

  it('incrementUsage usa Date.now() si no se pasa nowMs', async () => {
    await repos.ean.upsert(makeRecord());
    const antes = Date.now();
    const r = await repos.ean.incrementUsage('4006381333931');
    expect(r?.lastSeenAt).toBeGreaterThanOrEqual(antes);
  });

  it('incrementUsage devuelve null si el EAN no existe', async () => {
    await expect(repos.ean.incrementUsage('0000000000000')).resolves.toBeNull();
  });

  it('degrada a BD vacía ante un blob corrupto (no lanza)', async () => {
    populateMockStore(mock, { [KEY_EAN]: 'NO-JSON[' });
    await expect(repos.ean.getByEan('4006381333931')).resolves.toBeNull();
    // Y un upsert posterior reconstruye el mapa sin el blob roto.
    await repos.ean.upsert(makeRecord());
    await expect(repos.ean.getByEan('4006381333931')).resolves.not.toBeNull();
  });
});

// ─── settingsRepository ──────────────────────────────────────────────────────

describe('settingsRepository (AsyncStorage mock)', () => {
  it('get devuelve los defaults en la primera ejecución', async () => {
    await expect(repos.settings.get()).resolves.toEqual(DEFAULT_APP_SETTINGS);
  });

  it('save persiste y get lo devuelve', async () => {
    const settings: AppSettings = {
      visionBaseUrl: 'http://localhost:1234/v1',
      visionModel: 'mi-modelo',
      warnDaysBefore: 7,
      notifyHour: 20,
    };
    await repos.settings.save(settings);
    await expect(repos.settings.get()).resolves.toEqual(settings);
  });

  it('get cae a defaults ante un blob corrupto', async () => {
    populateMockStore(mock, { [KEY_SETTINGS]: 'no-soy-json' });
    await expect(repos.settings.get()).resolves.toEqual(DEFAULT_APP_SETTINGS);
  });

  it('get cae a defaults si el blob tiene forma inválida', async () => {
    populateMockStore(mock, {
      [KEY_SETTINGS]: JSON.stringify({ visionBaseUrl: 42 }),
    });
    await expect(repos.settings.get()).resolves.toEqual(DEFAULT_APP_SETTINGS);
  });

  it('get cae a defaults si los valores están fuera de rango', async () => {
    populateMockStore(mock, {
      [KEY_SETTINGS]: JSON.stringify({
        visionBaseUrl: 'https://api.openai.com/v1',
        visionModel: 'gpt-4o-mini',
        warnDaysBefore: 99,
        notifyHour: 9,
      }),
    });
    await expect(repos.settings.get()).resolves.toEqual(DEFAULT_APP_SETTINGS);
  });

  it('get conserva visionApiKey guardada', async () => {
    const settings: AppSettings = { ...DEFAULT_APP_SETTINGS, visionApiKey: 'sk-abc' };
    await repos.settings.save(settings);
    const leidos = await repos.settings.get();
    expect(leidos.visionApiKey).toBe('sk-abc');
  });
});
