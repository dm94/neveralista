import type {Product, Template, ShoppingItem} from './types';
import {normalizeShoppingName} from './shopping';
import type {ProductRepository, ShoppingRepository} from '../data/repositories/types';
export function catalogKey(name: string) {
  return normalizeShoppingName(name).toLowerCase();
}
export function remember(
  entries: readonly Template[],
  item: Product,
  favorite?: boolean,
  increment = true,
  now = Date.now(),
): Template[] {
  const name = catalogKey(item.name);
  const previous = entries.find(x => catalogKey(x.product.name) === name);
  const product: Product = {
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    addedAt: now,
    ...(item.location && {location: item.location}),
    ...(item.category && {category: item.category}),
    ...(item.ean && {ean: item.ean}),
  };
  return [
    {
      product,
      uses: previous ? previous.uses + Number(increment) : 1,
      favorite: favorite ?? previous?.favorite ?? false,
    },
    ...entries.filter(x => catalogKey(x.product.name) !== name),
  ];
}
export function purchasedProduct(item: ShoppingItem, entries: readonly Template[]): Product {
  const previous = entries.find(x => catalogKey(x.product.name) === catalogKey(item.name))?.product;
  return {
    ...previous,
    id: 'purchase-' + (item.transferId || item.id),
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    addedAt: Date.now(),
  };
}
export async function transfer(
  item: ShoppingItem,
  product: Product,
  deps: {productRepository: ProductRepository; shoppingRepository: ShoppingRepository},
) {
  const {shoppingRepository, productRepository} = deps;
  const current = await shoppingRepository.getById(item.id);
  if (
    !current?.purchased ||
    current.transferId !== item.transferId ||
    current.name !== item.name ||
    current.unit !== item.unit ||
    current.quantity.value !== item.quantity.value
  ) {
    throw new Error('Shopping item changed');
  }
  const id = 'purchase-' + (item.transferId || item.id);
  const existing = await productRepository.getById(id);
  if (!existing) {
    await productRepository.save({...product, id});
  }
  await shoppingRepository.removePurchased([item]);
  return existing ?? {...product, id};
}
