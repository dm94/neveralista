import {translate, type TFunction} from '../../src/i18n';
import {formatQuantity, unitLabel} from '../../src/ui/i18n/units';

const es: TFunction = (key, params) => translate('es', key, params);
const en: TFunction = (key, params) => translate('en', key, params);

it('localiza las unidades y paquetes en singular y plural', () => {
  expect(unitLabel('unit', es)).toBe('unidad');
  expect(formatQuantity(2, 'unit', es)).toBe('2 unidades');
  expect(formatQuantity(1, 'pack', es)).toBe('1 paquete');
  expect(formatQuantity(3, 'pack', es)).toBe('3 paquetes');
  expect(formatQuantity(2, 'unit', en)).toBe('2 units');
  expect(formatQuantity(1, 'pack', en)).toBe('1 pack');
  expect(formatQuantity(3, 'pack', en)).toBe('3 packs');
});

it('mantiene la precisión y los símbolos de medida en la compra', () => {
  expect(formatQuantity(0.001, 'kg', es)).toBe('0.001 kg');
  expect(unitLabel('ml', en)).toBe('ml');
});

it('la etiqueta de edición se completa sin depender de un emoji', () => {
  const params = {name: 'Pan', expiry: '24/07/2026'};
  expect(es('inventory.editA11y', params)).toBe('Editar Pan, 24/07/2026');
  expect(en('inventory.editA11y', params)).toBe('Edit Pan, 24/07/2026');
});
