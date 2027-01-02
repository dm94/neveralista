import type {Product} from '../../domain/types';
import {readCatalog, saveCatalog} from '../../data/storage/catalog';
import {repositories} from '../../data/repositories/repositoryFactory';
import {consumeProduct} from './inventory.logic';
import type {TFunction} from '../../i18n';

export async function consumeFromStock(
  product: Product,
  products: readonly Product[],
  t: TFunction,
  value?: number,
) {
  if ((value ?? 1) >= product.quantity.value) {
    try {
      await saveCatalog(await readCatalog(products));
    } catch {
      console.warn(t('stock.catalogError'));
    }
  }
  await consumeProduct(product, repositories, value);
}
