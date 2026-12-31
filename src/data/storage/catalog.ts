import AsyncStorage from '@react-native-async-storage/async-storage';
import {KEY_TEMPLATES} from './keys';
import {decode, isTemplates} from './serializer';
import type {Product, Template} from '../../domain/types';
import {remember, catalogKey} from '../../domain/catalog';
export async function readCatalog(products: readonly Product[] = []): Promise<readonly Template[]> {
  const result = decode(await AsyncStorage.getItem(KEY_TEMPLATES), isTemplates);
  let entries = result.ok ? result.value : [];
  const known = new Set(entries.map(x => catalogKey(x.product.name)));
  for (const p of [...products].sort((a, b) => a.addedAt - b.addedAt)) {
    if (!known.has(catalogKey(p.name))) {
      entries = remember(entries, p, undefined, true, p.addedAt);
    }
  }
  return entries;
}
export async function saveCatalog(entries: readonly Template[]) {
  await AsyncStorage.setItem(KEY_TEMPLATES, JSON.stringify(entries));
}
