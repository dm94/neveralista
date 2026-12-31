import {
  createInMemoryStore,
  createProductRepository,
  createShoppingRepository,
} from '../../src/data/repositories/InMemoryRepository';
import {remember, transfer, purchasedProduct} from '../../src/domain/catalog';
import type {ShoppingItem} from '../../src/domain/types';
import {createBackup, parseBackup} from '../../src/data/storage/backup';
import {
  productFromForm,
  formFromProduct,
  maskDate,
  isProductFormValid,
} from '../../src/ui/screens/addProduct.logic';
import {normalizeScannedCode, queueCode} from '../../src/ui/screens/scanBarcode.logic';
import {expiryLabel} from '../../src/services/notifications';
const item: ShoppingItem = {
  id: 'a',
  transferId: 'batch1',
  purchased: true,
  name: 'Arroz',
  unit: 'g',
  quantity: {value: 500},
};
const form = {
  name: 'Arroz',
  unit: 'g' as const,
  quantity: '500',
  expiryDate: '20/06/2030',
  ean: '',
  location: 'pantry' as const,
  notes: 'Integral',
  category: 'Cereales',
  opened: '12/03/2030',
  frozen: '15/03/2030',
  bestBefore: true,
};
const original = productFromForm(form, 100);
async function setup() {
  const store = createInMemoryStore();
  const shoppingRepository = createShoppingRepository(store);
  await shoppingRepository.save(item);
  return {shoppingRepository, productRepository: createProductRepository(store)};
}
test('transfer keeps unsaved purchases on disk and does not remove other rows', async () => {
  const deps = await setup();
  const pending = {...item, id: 'b', name: 'Leche', purchased: false};
  await deps.shoppingRepository.save(pending);
  jest.spyOn(deps.productRepository, 'save').mockRejectedValueOnce(new Error('disk'));
  await expect(transfer(item, original, deps)).rejects.toThrow('disk');
  expect(await deps.shoppingRepository.getById(item.id)).toEqual(item);
  await transfer(item, original, deps);
  expect(await deps.shoppingRepository.list()).toEqual([pending]);
  expect(await deps.productRepository.list()).toEqual([{...original, id: 'purchase-batch1'}]);
});
test('retry after interrupted cleanup keeps the first lot and a later purchase creates a different lot', async () => {
  const deps = await setup();
  jest
    .spyOn(deps.shoppingRepository, 'removePurchased')
    .mockRejectedValueOnce(new Error('interrupted'));
  await expect(transfer(item, original, deps)).rejects.toThrow('interrupted');
  await transfer(item, {...original, name: 'edited'}, deps);
  expect(await deps.productRepository.list()).toEqual([{...original, id: 'purchase-batch1'}]);
  const second = {...item, transferId: 'batch2'};
  await deps.shoppingRepository.save(second);
  await expect(transfer(item, original, deps)).rejects.toThrow();
  await transfer(second, original, deps);
  expect(await deps.productRepository.list()).toHaveLength(2);
});
test('remembers defaults, frequency and favorite independently of dates or notes', () => {
  const first = remember([], original, true);
  const next = remember(first, {...original, name: ' ARROZ ', quantity: {value: 750}});
  expect(next).toHaveLength(1);
  expect(next[0]).toMatchObject({favorite: true, uses: 2, product: {quantity: {value: 750}}});
  const draft = purchasedProduct(item, next);
  expect(draft).toMatchObject({quantity: {value: 500}, location: 'pantry', category: 'Cereales'});
  expect(draft.expiresAt).toBeUndefined();
  expect(draft.notes).toBeUndefined();
  expect(draft.openedAt).toBeUndefined();
  expect(draft.frozenAt).toBeUndefined();
  expect(remember(next, original, false, false)[0]).toMatchObject({favorite: false, uses: 2});
});
test('editing label, opening and freezing dates keeps them independent', () => {
  expect(formFromProduct(original)).toMatchObject(form);
  const edited = productFromForm(
    {...form, opened: '', frozen: '', notes: '', location: '', category: ''},
    123,
    original,
  );
  expect(edited.expiresAt).toEqual(original.expiresAt);
  expect(edited.openedAt).toBeUndefined();
  expect(edited.frozenAt).toBeUndefined();
  expect(edited.notes).toBeUndefined();
  expect(edited.location).toBeUndefined();
  expect(edited.category).toBeUndefined();
  expect(maskDate('29122030')).toBe('29/12/2030');
  expect(isProductFormValid({...form, frozen: '29/02/2030'})).toBe(false);
  expect(isProductFormValid({...form, opened: '01/13/2020'})).toBe(false);
  expect(expiryLabel(original, Date.UTC(2031, 1, 1)).text).toContain('preferente');
});
test('old backups remain readable, new backups validate all dates, suggestions and favorites', () => {
  const old = {name: 'Arroz', unit: 'g' as const, id: 'legacy', quantity: {value: 1}, addedAt: 1};
  expect(parseBackup(createBackup([old], {}))).toEqual({
    ok: true,
    value: {products: [old], ean: {}},
  });
  const templates = remember([], original, true);
  const json = createBackup([original], {}, [item], 100, templates);
  expect(parseBackup(json)).toEqual({
    ok: true,
    value: {products: [original], ean: {}, shopping: [item], templates},
  });
  for (const field of ['openedAt', 'frozenAt', 'bestBefore']) {
    const data = JSON.parse(json);
    data.products[0][field] = 'wrong';
    expect(parseBackup(JSON.stringify(data)).ok).toBe(false);
  }
  expect(parseBackup(json.replace('"favorite": true', '"favorite": 2')).ok).toBe(false);
});
test('camera repeats do not add duplicate codes to a review batch', () => {
  const first = '4006381333931';
  const second = '5901234123457';
  expect(normalizeScannedCode(first)).toBe(first);
  expect(normalizeScannedCode(second)).toBe(second);
  expect(queueCode(queueCode(queueCode([], first), first), second)).toEqual([first, second]);
});
test('clearing purchased rows preserves pending items and changes since confirmation', async () => {
  const {shoppingRepository} = await setup();
  const pending = {...item, id: 'pending', purchased: false, name: 'Milk'};
  const changed = {...item, id: 'changed', name: 'Tea'};
  await shoppingRepository.save(pending);
  await shoppingRepository.save(changed);
  const snapshot = await shoppingRepository.list();
  const updated = {...changed, quantity: {value: 200}};
  await Promise.all([
    shoppingRepository.save(updated),
    shoppingRepository.removePurchased(snapshot),
  ]);
  expect(await shoppingRepository.list()).toEqual([pending, updated]);
});
