import {createAsyncStorageRepositories} from '../../src/data/repositories/AsyncStorageRepository';
import {createShoppingItem} from '../../src/domain/shopping';
import {createBackup, parseBackup} from '../../src/data/storage/backup';
import {sortShoppingItems} from '../../src/ui/screens/shoppingList.logic';
import {KEY_SHOPPING, ALL_V1_KEYS} from '../../src/data/storage/keys';
import {createMockAsyncStorage} from './mockAsyncStorage';
const milk = createShoppingItem({
  name: 'Leche entera',
  quantity: 2,
  unit: 'l',
});
const bread = createShoppingItem({
  name: 'Pan',
  quantity: 1,
  unit: 'unit',
});
const other = {
  ...milk,
  id: 'other',
  name: ' leche   ENTERA ',
  quantity: {
    value: 3,
  },
};
it('serializes rapid purchases, preserves pending quantities and survives reopening', async () => {
  const store = createMockAsyncStorage();
  const {shopping} = createAsyncStorageRepositories(store);
  expect(
    await Promise.all([shopping.save(milk), shopping.save(bread), shopping.save(other)]),
  ).toEqual(['saved', 'saved', 'duplicate']);
  expect(await createAsyncStorageRepositories(store).shopping.list()).toEqual([milk, bread]);
  expect(
    await shopping.save({
      ...other,
      id: bread.id,
    }),
  ).toBe('duplicate');
  expect(
    await shopping.save({
      ...other,
      unit: 'ml',
    }),
  ).toBe('saved');
  expect(await shopping.list()).toHaveLength(3);
});
it('sorts purchased items last and reactivates them with the new quantity', async () => {
  const {shopping} = createAsyncStorageRepositories(createMockAsyncStorage());
  const bought = {
    ...milk,
    purchased: true,
  };
  await shopping.replaceAll([bought, bread]);
  expect(sortShoppingItems(await shopping.list())).toEqual([bread, bought]);
  await shopping.save(other);
  expect(await shopping.list()).toEqual([
    {
      ...other,
      id: milk.id,
    },
    bread,
  ]);
  await shopping.remove(milk.id);
  expect(await shopping.list()).toEqual([bread]);
});
it('rejects invalid writes without blocking later saves', async () => {
  const {shopping} = createAsyncStorageRepositories(createMockAsyncStorage());
  for (const value of [0, -1, Infinity, NaN]) {
    await expect(
      shopping.save({
        ...milk,
        quantity: {
          value,
        },
      }),
    ).rejects.toThrow();
  }
  await expect(
    shopping.save({
      ...bread,
      name: ' ',
    }),
  ).rejects.toThrow();
  await shopping.save(bread);
  expect(await shopping.list()).toEqual([bread]);
});
it('protects stored data after failed reads and recovers after write failures', async () => {
  const store = createMockAsyncStorage();
  const {shopping} = createAsyncStorageRepositories(store);
  await store.setItem(KEY_SHOPPING, 'broken');
  await expect(shopping.save(milk)).rejects.toThrow();
  expect(await store.getItem(KEY_SHOPPING)).toBe('broken');
  await store.removeItem(KEY_SHOPPING);
  jest.spyOn(store, 'setItem').mockRejectedValueOnce(new Error('disk'));
  await expect(shopping.save(milk)).rejects.toThrow('disk');
  await shopping.save(bread);
  expect(await shopping.list()).toEqual([bread]);
});
it('supports legacy backups, round trips and rejects duplicate entries', () => {
  expect(ALL_V1_KEYS).toContain(KEY_SHOPPING);
  expect(parseBackup(createBackup([], {}))).toEqual({
    ok: true,
    value: {
      products: [],
      ean: {},
    },
  });
  expect(parseBackup(createBackup([], {}, [milk]))).toEqual({
    ok: true,
    value: {
      products: [],
      ean: {},
      shopping: [milk],
    },
  });
  expect(parseBackup(createBackup([], {}, [milk, other])).ok).toBe(false);
});
