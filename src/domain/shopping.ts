import {newId} from './ids';
import type {ShoppingItem, Unit} from './types';
export function normalizeShoppingName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}
export function shoppingKey(item: ShoppingItem): string {
  return normalizeShoppingName(item.name).toLowerCase() + ':' + item.unit;
}
export function createShoppingItem(input: {
  name: string;
  quantity: number;
  unit: Unit;
}): ShoppingItem {
  return {
    id: newId(),
    name: normalizeShoppingName(input.name),
    quantity: {
      value: input.quantity,
    },
    unit: input.unit,
    purchased: false,
    addedAt: Date.now(),
  };
}
