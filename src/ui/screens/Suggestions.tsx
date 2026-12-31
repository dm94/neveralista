import React, {useState} from 'react';
import {ScrollView, View, StyleSheet} from 'react-native';
import type {Product, Template} from '../../domain/types';
import {Chip} from '../components/Chip';
import {useI18n} from '../i18n/useI18n';
import {normalizeSearchText} from './inventory.logic';
import {formatQuantity} from '../i18n/units';
const tabs = ['recent', 'frequent', 'favorites'] as const;
export function Suggestions({
  entries,
  query,
  onSelect,
}: {
  entries: readonly Template[];
  query: string;
  onSelect: (p: Product) => void;
}) {
  const {t} = useI18n();
  const [tab, setTab] = useState<(typeof tabs)[number]>('recent');
  if (!entries.length) {
    return null;
  }
  const search = normalizeSearchText(query.trim());
  const options = entries.filter(x =>
    search
      ? normalizeSearchText(x.product.name).includes(search)
      : tab !== 'favorites' || x.favorite,
  );
  options.sort((a, b) =>
    tab === 'frequent' ? b.uses - a.uses : b.product.addedAt - a.product.addedAt,
  );
  return (
    <View style={styles.group}>
      {!search && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.group}>
          {tabs.map(key => (
            <Chip
              key={key}
              label={t(`stock.${key}`)}
              variant={tab === key ? 'selected' : 'default'}
              onPress={() => setTab(key)}
            />
          ))}
        </ScrollView>
      )}
      {options.length > 0 && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.group}>
          {options.slice(0, 12).map(({product: p, favorite}) => (
            <Chip
              key={p.name}
              label={`${favorite ? '★ ' : ''}${p.name} · ${formatQuantity(
                p.quantity.value,
                p.unit,
                t,
              )}`}
              onPress={() => onSelect(p)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
const styles = StyleSheet.create({group: {gap: 8}});
