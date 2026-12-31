import {shoppingKey} from '../../domain/shopping';
import type {ShoppingItem} from '../../domain/types';
import {isShoppingItemArray} from '../storage/serializer';
import type {ShoppingRepository} from './types';
export function buildShoppingRepository(
  read: () => Promise<readonly ShoppingItem[]>,
  write: (items: readonly ShoppingItem[]) => Promise<void>,
): ShoppingRepository {
  let tail = Promise.resolve();
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = tail.then(operation);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  async function persist(items: readonly ShoppingItem[]) {
    if (!isShoppingItemArray(items)) {
      throw new Error('Invalid shopping list');
    }
    await write(items);
  }
  return {
    list: () => enqueue(read),
    getById: id => enqueue(async () => (await read()).find(i => i.id === id) ?? null),
    save: item =>
      enqueue<'saved' | 'duplicate'>(async () => {
        const items = await read();
        const editing = items.some(i => i.id === item.id);
        const match = items.find(i => i.id !== item.id && shoppingKey(i) === shoppingKey(item));
        if (match && (editing || !match.purchased)) {
          return 'duplicate';
        }
        const next = match
          ? {
              ...item,
              id: match.id,
            }
          : item;
        await persist(
          editing || match ? items.map(i => (i.id === next.id ? next : i)) : [...items, next],
        );
        return 'saved';
      }),
    remove: id => enqueue(async () => persist((await read()).filter(i => i.id !== id))),
    removePurchased: snapshot =>
      enqueue(async () => {
        const items = await read();
        const selected = new Map(snapshot.map(item => [item.id, item]));
        await persist(
          items.filter(item => {
            const before = selected.get(item.id);
            return (
              !before?.purchased ||
              !item.purchased ||
              item.transferId !== before.transferId ||
              item.name !== before.name ||
              item.unit !== before.unit ||
              item.quantity.value !== before.quantity.value
            );
          }),
        );
      }),
    replaceAll: items => enqueue(() => persist(items)),
  };
}
