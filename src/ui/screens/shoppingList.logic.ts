import type {ShoppingItem} from '../../domain/types';
export function sortShoppingItems(items: readonly ShoppingItem[]): readonly ShoppingItem[] {
  const pending = items.filter(i => !i.purchased);
  const purchased = items.filter(i => i.purchased);
  return [...pending, ...purchased];
}
export interface ShoppingRow {
  readonly item: ShoppingItem;
  readonly purchased: boolean;
}
export function buildShoppingRows(items: readonly ShoppingItem[]): readonly ShoppingRow[] {
  return sortShoppingItems(items).map(item => ({
    item,
    purchased: item.purchased,
  }));
}
