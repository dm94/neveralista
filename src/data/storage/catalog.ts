import AsyncStorage from '@react-native-async-storage/async-storage';
import {KEY_TEMPLATES} from './keys';
import {decode, isTemplates} from './serializer';
import type {Product, Template} from '../../domain/types';
import {remember, catalogKey} from '../../domain/catalog';
export async function readCatalog(products: readonly Product[] = []): Promise<readonly Template[]> {
  const result = decode(await AsyncStorage.getItem(KEY_TEMPLATES), isTemplates);
  const entries = result.ok ? result.value : [];
  const known = new Set(entries.map(x => catalogKey(x.product.name)));
  const missing = new Map<string, Template>();
  for (const p of products) {
    const name = catalogKey(p.name);
    if (known.has(name)) {
      continue;
    }
    const old = missing.get(name);
    if (old && old.product.addedAt > p.addedAt) {
      missing.set(name, {...old, uses: old.uses + 1});
    } else {
      const [entry] = remember(old ? [old] : [], p, undefined, true, p.addedAt);
      if (entry) {
        missing.set(name, entry);
      }
    }
  }
  return [...entries, ...missing.values()];
}
export async function saveCatalog(entries: readonly Template[]) {
  await AsyncStorage.setItem(KEY_TEMPLATES, JSON.stringify(entries));
}
