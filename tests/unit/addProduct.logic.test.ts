// ─── Tests: addProduct.logic (mapeos, validación y construcción de Product) ──
// Lógica pura del formulario de alta: pre-relleno desde las 3 fuentes (IA de
// visión, Open Food Facts, BD local de EAN), validación por campo y barrera
// final del dominio (`validateProduct`).

import type {EanRecord, Product} from '../../src/domain/types';
import {setCustomIdGenerator} from '../../src/domain/ids';
import type {OffProductLookup, VisionSuggestion} from '../../src/services/types';
import {
  emptyProductForm,
  formFromEanRecord,
  formFromOff,
  formFromVision,
  formFromProduct,
  isProductFormValid,
  isoFromUtcNoon,
  parseFormQuantity,
  productFromForm,
  utcNoonFromIso,
  validateProductForm,
} from '../../src/ui/screens/addProduct.logic';

const NOW = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
const EAN_VALIDO = '4006381333931'; // checksum correcto

// ─── Conversiones ISO ↔ mediodía UTC ────────────────────────────────────────

describe('isoFromUtcNoon / utcNoonFromIso', () => {
  it('va y vuelve sin desplazarse por el huso horario', () => {
    const ms = utcNoonFromIso('2026-09-10');
    expect(ms).not.toBeNull();
    expect(isoFromUtcNoon(ms as number)).toBe('2026-09-10');
  });

  it('rechaza formatos y fechas imposibles', () => {
    expect(utcNoonFromIso('10/09/2026')).toBeNull();
    expect(utcNoonFromIso('2026-13-01')).toBeNull();
    expect(utcNoonFromIso('2026-02-30')).toBeNull();
    expect(utcNoonFromIso('')).toBeNull();
  });
});

// ─── Mapeos de fuentes → formulario ─────────────────────────────────────────

describe('mapeos al formulario', () => {
  it('formFromVision: pre-rellena nombre, cantidad, unidad, fecha y EAN', () => {
    const sugerencia: VisionSuggestion = {
      name: 'Yogur griego',
      expiryDate: utcNoonFromIso('2026-09-12'),
      quantityNumber: 4,
      unit: 'unit',
      ean: EAN_VALIDO,
    };
    const form = formFromVision(sugerencia);
    expect(form).toEqual({
      name: 'Yogur griego',
      quantity: '4',
      unit: 'unit',
      expiryDate: '12/09/2026',
      ean: EAN_VALIDO,
    });
  });

  it('formFromVision: sin fecha ni EAN reconocidos → campos vacíos', () => {
    const form = formFromVision({
      name: 'Queso',
      expiryDate: null,
      quantityNumber: 1,
      unit: 'g',
      ean: null,
    });
    expect(form.expiryDate).toBe('');
    expect(form.ean).toBe('');
  });

  it('formFromOff: nombre+marca unidos, cantidad por defecto 1', () => {
    const lookup: OffProductLookup = {
      found: true,
      name: 'Dacia',
      brand: 'Hacendado',
    };
    const form = formFromOff(lookup);
    expect(form.name).toBe('Dacia · Hacendado');
    expect(form.quantity).toBe('1');
    expect(form.unit).toBe('unit');
    expect(form.expiryDate).toBe('');
    // Sin EAN explícito (comportamiento histórico): campo vacío.
    expect(form.ean).toBe('');
  });

  it('formFromOff: conserva el EAN consultado si se pasa (escaneado o tecleado)', () => {
    const lookup: OffProductLookup = {
      found: true,
      name: 'Leche entera',
      brand: 'Pascual',
    };
    const form = formFromOff(lookup, '8412345678905');
    expect(form.name).toBe('Leche entera · Pascual');
    expect(form.ean).toBe('8412345678905');
  });

  it('formFromEanRecord: usa cantidad y unidad aprendidas, incluye el EAN', () => {
    const record: EanRecord = {
      ean: EAN_VALIDO,
      name: 'Leche entera Hacendado',
      defaultQuantity: {value: 6},
      unit: 'pack',
      lastSeenAt: NOW - 1000,
      timesUsed: 2,
    };
    const form = formFromEanRecord(record);
    expect(form.name).toBe('Leche entera Hacendado');
    expect(form.quantity).toBe('6');
    expect(form.unit).toBe('pack');
    expect(form.ean).toBe(EAN_VALIDO);
    expect(form.expiryDate).toBe('');
  });

  it('emptyProductForm: formulario vacío con cantidad 1', () => {
    expect(emptyProductForm()).toEqual({
      name: '',
      quantity: '1',
      unit: 'unit',
      expiryDate: '',
      ean: '',
    });
  });
});

// ─── Validación por campo ────────────────────────────────────────────────────

describe('validateProductForm / isProductFormValid', () => {
  it('formulario válido no produce errores', () => {
    const form = {
      ...emptyProductForm(),
      name: 'Leche',
      expiryDate: '10/09/2026',
      ean: EAN_VALIDO,
    };
    expect(validateProductForm(form)).toEqual({});
    expect(isProductFormValid(form)).toBe(true);
  });

  it('nombre vacío → error en name', () => {
    const errors = validateProductForm(emptyProductForm());
    expect(errors.name).toBe('El nombre del producto es obligatorio');
    expect(isProductFormValid(emptyProductForm())).toBe(false);
  });

  it('cantidad inválida (0, negativa, texto, coma) → error en quantity', () => {
    for (const cantidad of ['0', '-1', 'abc', '']) {
      const errors = validateProductForm({
        ...emptyProductForm(),
        name: 'X',
        quantity: cantidad,
      });
      expect(errors.quantity).toBe('La cantidad debe ser mayor que 0');
    }
  });

  it('cantidad con coma decimal se parsea (2,5 → 2.5)', () => {
    expect(parseFormQuantity('2,5')).toBe(2.5);
  });

  it('fecha mal formada → error en expiryDate', () => {
    const errors = validateProductForm({
      ...emptyProductForm(),
      name: 'X',
      expiryDate: '32/12/2026',
    });
    expect(errors.expiryDate).toBe('La fecha de caducidad no es válida');
  });

  it('EAN con checksum inválido → error en ean', () => {
    const errors = validateProductForm({
      ...emptyProductForm(),
      name: 'X',
      ean: '4006381333930', // dígito de control incorrecto
    });
    expect(errors.ean).toBeDefined();
  });
});

// ─── Construcción del Product ────────────────────────────────────────────────

describe('productFromForm', () => {
  it('construye un Product completo y válido (fecha → mediodía UTC)', () => {
    setCustomIdGenerator(() => 'id-fijo');
    try {
      const form = {
        name: 'Leche entera',
        quantity: '2',
        unit: 'l' as const,
        expiryDate: '12/09/2026',
        ean: EAN_VALIDO,
      };
      const product = productFromForm(form, NOW);
      const esperado: Product = {
        id: 'id-fijo',
        name: 'Leche entera',
        quantity: {value: 2},
        unit: 'l',
        addedAt: NOW,
        expiresAt: utcNoonFromIso('2026-09-12') as number,
        ean: EAN_VALIDO,
      };
      expect(product).toEqual(esperado);
    } finally {
      setCustomIdGenerator(() => {
        throw new Error('generator not reset');
      });
    }
  });

  it('sin fecha ni EAN: omite los campos opcionales', () => {
    setCustomIdGenerator(() => 'id-2');
    try {
      const product = productFromForm({...emptyProductForm(), name: 'Sal'}, NOW);
      expect('expiresAt' in product).toBe(false);
      expect('ean' in product).toBe(false);
      expect(product.quantity.value).toBe(1);
    } finally {
      setCustomIdGenerator(() => {
        throw new Error('generator not reset');
      });
    }
  });

  it('lanza si la cantidad es inválida (contrato: llamar tras validar)', () => {
    expect(() => productFromForm({...emptyProductForm(), name: 'X', quantity: '0'}, NOW)).toThrow(
      'La cantidad debe ser mayor que 0',
    );
  });
});

it('edita sin duplicar, conserva metadatos y permite borrar fecha y EAN', () => {
  const product = {
    id: 'existing',
    name: 'Arroz',
    quantity: {value: 1},
    unit: 'unit' as const,
    expiresAt: Date.UTC(2028, 1, 29, 12),
    ean: '4006381333931',
    addedAt: 1700000000000,
    notes: 'Integral',
  };
  const form = formFromProduct(product);
  expect(form.expiryDate).toBe('29/02/2028');
  expect(validateProductForm({...form, expiryDate: '29/02/2027'}).expiryDate).toBeDefined();
  const updated = productFromForm(
    {
      ...form,
      quantity: '2,5',
      unit: 'kg',
      expiryDate: '',
      ean: '',
    },
    1800000000000,
    product,
  );
  expect(updated).toEqual({
    id: product.id,
    addedAt: product.addedAt,
    notes: 'Integral',
    quantity: {value: 2.5},
    unit: 'kg',
    name: 'Arroz',
  });
});
