import React, {useState} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import type {Product} from '../../domain/types';
import {useTheme} from '../theme/useTheme';
import {useI18n} from '../i18n/useI18n';
import {formatQuantity} from '../i18n/units';
import {BottomSheet} from '../components/BottomSheet';
import {Button} from '../components/Button';
import {Chip} from '../components/Chip';
import {TextInput} from '../components/TextInput';
import {parseConsumption, remainingQuantity} from './inventory.logic';

export function ConsumptionSheet({
  product: pending,
  onClose,
  onConfirm,
}: {
  product: Product;
  onClose: () => void;
  onConfirm: (amount: number) => void;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {t} = useI18n();
  const [amount, setAmount] = useState('');
  const styles = StyleSheet.create({
    choices: {flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[2]},
    confirm: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[4],
    },
    confirmText: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
  });
  const total = pending.quantity.value;
  const left = remainingQuantity(total, parseConsumption(amount));
  const presets = pending.unit === 'kg' || pending.unit === 'l' ? [0.1, 0.25, 0.5] : [50, 100, 250];
  return (
    <BottomSheet title={pending.name} visible onClose={() => onClose()}>
      <View style={styles.confirm}>
        <Text style={styles.confirmText}>
          {t('inventory.available', {value: formatQuantity(total, pending.unit, t)})}
        </Text>
        <View style={styles.choices}>
          {[...presets.filter(n => n < total), total].map(n => (
            <Chip
              key={n}
              label={n === total ? t('inventory.allAmount') : formatQuantity(n, pending.unit, t)}
              variant={parseConsumption(amount) === n ? 'selected' : 'default'}
              onPress={() => setAmount(String(n))}
            />
          ))}
        </View>
        <TextInput
          type="numeric"
          label={t('inventory.amount', {unit: pending.unit})}
          value={amount}
          onChangeText={setAmount}
          testID="inventory-amount"
        />
        <Text accessibilityLiveRegion="polite" style={styles.confirmText}>
          {left === null
            ? amount
              ? t('inventory.invalidAmount')
              : ''
            : t('inventory.left', {value: formatQuantity(left, pending.unit, t)})}
        </Text>
        <Button
          label={t('inventory.consume')}
          disabled={left === null}
          testID="inventory-confirm-consume"
          onPress={() => {
            if (left !== null) {
              onClose();
              onConfirm(parseConsumption(amount));
            }
          }}
        />
      </View>
    </BottomSheet>
  );
}
