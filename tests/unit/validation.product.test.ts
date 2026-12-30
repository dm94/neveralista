import type {AppSettings, Product} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import {validateProduct, validateSettings} from '../../src/domain/validation';
function makeProduct(
  patch: Partial<Omit<Product, 'quantity'>> & {
    quantityValue?: number;
  } = {},
): Product {
  const {quantityValue = 1, ...rest} = patch;
  return {
    id: 'p-1',
    name: 'Yogur natural',
    quantity: {
      value: quantityValue,
    },
    unit: 'unit',
    addedAt: 1_700_000_000_000,
    ...rest,
  };
}
function makeSettings(patch: Partial<AppSettings> = {}): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    ...patch,
  };
}
describe('validateProduct', () => {
  it('acepta un producto válido sin campos opcionales', () => {
    const resultado = validateProduct(makeProduct());
    expect(resultado.valid).toBe(true);
    expect(resultado.issues).toHaveLength(0);
  });
  it('acepta un producto válido con todos los campos opcionales', () => {
    const resultado = validateProduct(
      makeProduct({
        ean: '4006381333931',
        expiresAt: 1_800_000_000_000,
        category: 'Lácteos',
        notes: 'Marca Lidl',
        location: 'fridge',
      }),
    );
    expect(resultado.valid).toBe(true);
  });
  it('rechaza nombre vacío o solo espacios', () => {
    expect(
      validateProduct(
        makeProduct({
          name: '',
        }),
      ).valid,
    ).toBe(false);
    const resultado = validateProduct(
      makeProduct({
        name: '   ',
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('PRODUCT_NAME_REQUIRED');
  });
  it('rechaza cantidad 0, negativa o no finita', () => {
    expect(
      validateProduct(
        makeProduct({
          quantityValue: 0,
        }),
      ).valid,
    ).toBe(false);
    expect(
      validateProduct(
        makeProduct({
          quantityValue: -2,
        }),
      ).valid,
    ).toBe(false);
    const resultado = validateProduct(
      makeProduct({
        quantityValue: Number.NaN,
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('PRODUCT_QUANTITY_INVALID');
  });
  it('rechaza expiresAt ≤ 0', () => {
    const resultado = validateProduct(
      makeProduct({
        expiresAt: 0,
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('PRODUCT_EXPIRY_INVALID');
  });
  it('rechaza un EAN inválido y reporta el código del dominio', () => {
    const resultado = validateProduct(
      makeProduct({
        ean: '4006381333930',
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('EAN_CHECKSUM_INVALID');
  });
  it('rechaza un EAN con formato incorrecto', () => {
    const resultado = validateProduct(
      makeProduct({
        ean: '1234',
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('EAN_FORMAT_INVALID');
  });
  it('acumula varios problemas a la vez', () => {
    const resultado = validateProduct(
      makeProduct({
        name: '',
        quantityValue: 0,
      }),
    );
    expect(resultado.issues.length).toBe(2);
  });
});
describe('validateSettings', () => {
  it('acepta los ajustes por defecto', () => {
    expect(validateSettings(DEFAULT_APP_SETTINGS).valid).toBe(true);
  });
  it('acepta rangos límite válidos (0/30 días, 0/23 horas)', () => {
    expect(
      validateSettings(
        makeSettings({
          warnDaysBefore: 0,
          notifyHour: 0,
        }),
      ).valid,
    ).toBe(true);
    expect(
      validateSettings(
        makeSettings({
          warnDaysBefore: 30,
          notifyHour: 23,
        }),
      ).valid,
    ).toBe(true);
  });
  it('rechaza warnDaysBefore fuera de [0, 30]', () => {
    expect(
      validateSettings(
        makeSettings({
          warnDaysBefore: -1,
        }),
      ).valid,
    ).toBe(false);
    const resultado = validateSettings(
      makeSettings({
        warnDaysBefore: 31,
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('SETTINGS_WARN_DAYS_INVALID');
  });
  it('rechaza warnDaysBefore no entero', () => {
    const resultado = validateSettings(
      makeSettings({
        warnDaysBefore: 2.5,
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('SETTINGS_WARN_DAYS_INVALID');
  });
  it('rechaza notifyHour fuera de [0, 23]', () => {
    const resultado = validateSettings(
      makeSettings({
        notifyHour: 24,
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('SETTINGS_NOTIFY_HOUR_INVALID');
  });
  it('rechaza una visionBaseUrl que no es http(s)', () => {
    expect(
      validateSettings(
        makeSettings({
          visionBaseUrl: 'ftp://api.openai.com/v1',
        }),
      ).valid,
    ).toBe(false);
    const resultado = validateSettings(
      makeSettings({
        visionBaseUrl: 'no-es-una-url',
      }),
    );
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('SETTINGS_BASE_URL_INVALID');
  });
  it('acepta URLs http y https', () => {
    expect(
      validateSettings(
        makeSettings({
          visionBaseUrl: 'https://api.openai.com/v1',
        }),
      ).valid,
    ).toBe(true);
    expect(
      validateSettings(
        makeSettings({
          visionBaseUrl: 'http://localhost:1234/v1',
        }),
      ).valid,
    ).toBe(true);
  });
});
