import type {AppSettings, EanRecord, Product} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import {
  decode,
  encode,
  isAppSettings,
  isEanRecord,
  isEanRecordMap,
  isProduct,
  isProductArray,
} from '../../src/data/storage/serializer';
function applyPatch<T>(base: Record<string, unknown>, patch: Record<string, unknown>): T {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      delete base[key];
    } else {
      base[key] = value;
    }
  }
  return base as T;
}
function makeProduct(patch: Record<string, unknown> = {}): Product {
  return applyPatch(
    {
      id: 'p-1',
      name: 'Yogur',
      quantity: {
        value: 4,
      },
      unit: 'unit',
      addedAt: 1_700_000_000_000,
      expiresAt: 1_800_000_000_000,
      category: 'Lácteos',
      location: 'fridge',
    },
    patch,
  );
}
function makeEanRecord(patch: Record<string, unknown> = {}): EanRecord {
  return applyPatch(
    {
      ean: '4006381333931',
      name: 'Rotulador Stabilo',
      defaultQuantity: {
        value: 1,
      },
      unit: 'unit',
      category: 'Papelería',
      lastSeenAt: 1_700_000_000_000,
      timesUsed: 2,
    },
    patch,
  );
}
function makeSettings(patch: Record<string, unknown> = {}): AppSettings {
  return applyPatch(
    {
      ...DEFAULT_APP_SETTINGS,
      visionApiKey: 'sk-secreto',
    },
    patch,
  );
}
describe('serializer: round-trip', () => {
  it('Product: encode → decode conserva el producto completo', () => {
    const product = makeProduct();
    const raw = encode(product);
    const result = decode(raw, isProduct);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(product);
    }
  });
  it('Product: round-trip sin campos opcionales', () => {
    const product = makeProduct({
      expiresAt: undefined,
      category: undefined,
      location: undefined,
    });
    const raw = encode(product);
    const result = decode(raw, isProduct);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.expiresAt).toBeUndefined();
      expect(result.value.location).toBeUndefined();
    }
  });
  it('Product array: round-trip completo', () => {
    const products = [
      makeProduct({
        id: 'a',
      }),
      makeProduct({
        id: 'b',
        expiresAt: undefined,
      }),
    ];
    const result = decode(encode(products), isProductArray);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(2);
      expect(result.value[0]?.id).toBe('a');
    }
  });
  it('EanRecord: round-trip conserva todos los campos', () => {
    const record = makeEanRecord();
    const result = decode(encode(record), isEanRecord);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(record);
    }
  });
  it('EanRecord: round-trip sin opcionales (defaultQuantity/unit/category ausentes)', () => {
    const record = makeEanRecord({
      defaultQuantity: undefined,
      unit: undefined,
      category: undefined,
    });
    const result = decode(encode(record), isEanRecord);
    expect(result.ok).toBe(true);
  });
  it('EanRecord map: round-trip del objeto { ean: registro }', () => {
    const map = {
      '4006381333931': makeEanRecord(),
    };
    const result = decode(encode(map), isEanRecordMap);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value['4006381333931']?.timesUsed).toBe(2);
    }
  });
  it('AppSettings: round-trip incluyendo visionApiKey', () => {
    const settings = makeSettings();
    const result = decode(encode(settings), isAppSettings);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.visionBaseUrl).toBe('https://api.openai.com/v1');
      expect(result.value.visionModel).toBe('gpt-4o-mini');
      expect(result.value.visionApiKey).toBe('sk-secreto');
      expect(result.value.warnDaysBefore).toBe(3);
      expect(result.value.notifyHour).toBe(9);
    }
  });
});
describe('serializer: rechazo de datos inválidos', () => {
  it('rechaza JSON roto con error de parse', () => {
    const result = decode('{not-json', isProduct);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.startsWith('parse:')).toBe(true);
    }
  });
  it('rechaza null/undefined con error "empty"', () => {
    expect(decode(null, isProduct).ok).toBe(false);
    expect(decode(undefined, isProduct).ok).toBe(false);
  });
  it('isProduct rechaza: nombre vacío, cantidad 0, unit inválida, addedAt no numérico', () => {
    expect(
      isProduct(
        makeProduct({
          name: '',
        }),
      ),
    ).toBe(false);
    expect(
      isProduct({
        ...makeProduct(),
        quantity: {
          value: 0,
        },
      }),
    ).toBe(false);
    expect(
      isProduct({
        ...makeProduct(),
        quantity: {
          value: -3,
        },
      }),
    ).toBe(false);
    expect(
      isProduct({
        ...makeProduct(),
        quantity: {
          value: Number.NaN,
        },
      }),
    ).toBe(false);
    expect(
      isProduct({
        ...makeProduct(),
        unit: 'litros',
      }),
    ).toBe(false);
    expect(
      isProduct({
        ...makeProduct(),
        addedAt: 'ayer',
      }),
    ).toBe(false);
    expect(isProduct('soy-un-string')).toBe(false);
    expect(isProduct(null)).toBe(false);
    expect(isProduct(42)).toBe(false);
  });
  it('isProduct rechaza un ean con checksum inválido', () => {
    expect(
      isProduct(
        makeProduct({
          ean: '4006381333930',
        }),
      ),
    ).toBe(false);
    expect(
      isProduct(
        makeProduct({
          ean: '12',
        }),
      ),
    ).toBe(false);
  });
  it('isProduct rechaza una location fuera del enum', () => {
    expect(
      isProduct(
        makeProduct({
          location: 'alacena' as Product['location'],
        }),
      ),
    ).toBe(false);
  });
  it('isProductArray rechaza arrays con algún elemento inválido', () => {
    const mezcla = [
      makeProduct(),
      {
        id: 'roto',
        name: '',
      },
    ];
    expect(isProductArray(mezcla)).toBe(false);
    expect(isProductArray('no-soy-array')).toBe(false);
  });
  it('isEanRecord rechaza: ean inválido, name vacío, timesUsed negativo o no entero', () => {
    expect(
      isEanRecord(
        makeEanRecord({
          ean: '4006381333930',
        }),
      ),
    ).toBe(false);
    expect(
      isEanRecord(
        makeEanRecord({
          name: '',
        }),
      ),
    ).toBe(false);
    expect(
      isEanRecord(
        makeEanRecord({
          timesUsed: -1,
        }),
      ),
    ).toBe(false);
    expect(
      isEanRecord(
        makeEanRecord({
          timesUsed: 1.5,
        }),
      ),
    ).toBe(false);
    expect(
      isEanRecord(
        makeEanRecord({
          defaultQuantity: {
            value: 0,
          },
        }),
      ),
    ).toBe(false);
    expect(isEanRecord([])).toBe(false);
  });
  it('isAppSettings rechaza: campos no string, warnDays/notifyHour no enteros', () => {
    expect(
      isAppSettings({
        ...makeSettings(),
        visionBaseUrl: '',
      }),
    ).toBe(false);
    expect(
      isAppSettings({
        ...makeSettings(),
        visionBaseUrl: 123,
      }),
    ).toBe(false);
    expect(
      isAppSettings({
        ...makeSettings(),
        visionModel: '',
      }),
    ).toBe(false);
    expect(
      isAppSettings({
        ...makeSettings(),
        warnDaysBefore: 1.5,
      }),
    ).toBe(false);
    expect(
      isAppSettings({
        ...makeSettings(),
        notifyHour: '9',
      }),
    ).toBe(false);
    expect(isAppSettings(null)).toBe(false);
    expect(isAppSettings([])).toBe(false);
  });
  it('rechaza un blob de la app anterior (gym) en lugar de migrarlo', () => {
    const legacyGym = encode({
      id: 't1',
      name: 'Push day',
      createdAt: 1,
      updatedAt: 2,
      exercises: [],
    });
    expect(decode(legacyGym, isProduct).ok).toBe(false);
    expect(decode(legacyGym, isProductArray).ok).toBe(false);
  });
});
