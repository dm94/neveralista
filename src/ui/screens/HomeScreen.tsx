import React, {useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {InventoryScreen} from './InventoryScreen';
import {ShoppingListScreen} from './ShoppingListScreen';
import {useI18n} from '../i18n/useI18n';
import type {RootStackScreenProps} from '../../app/navigation/types';
type Props = RootStackScreenProps<'Home'>;
export function HomeScreen(props: Props): React.JSX.Element {
  const {navigation} = props;
  const {theme} = useTheme();
  const {t} = useI18n();
  const styles = makeStyles(theme);
  const [tab, setTab] = useState<'inventory' | 'shopping'>('inventory');
  return (
    <View style={styles.screen} testID="home-screen">
      <View style={styles.content}>
        {tab === 'inventory' ? (
          <InventoryScreen navigation={navigation} route={props.route} />
        ) : (
          <ShoppingListScreen />
        )}
      </View>
      <View style={styles.tabBar}>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{
            selected: tab === 'inventory',
          }}
          style={[styles.tab, tab === 'inventory' && styles.tabActive]}
          onPress={() => setTab('inventory')}
          testID="home-tab-inventory">
          <Text style={styles.tabText}>{t('nav.inventory')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{
            selected: tab === 'shopping',
          }}
          style={[styles.tab, tab === 'shopping' && styles.tabActive]}
          onPress={() => setTab('shopping')}
          testID="home-tab-shopping">
          <Text style={styles.tabText}>{t('shopping.title')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    content: {
      flex: 1,
    },
    tabBar: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: theme.colors.outline,
      backgroundColor: theme.colors.bg,
    },
    tab: {
      flex: 1,
      padding: 12,
      alignItems: 'center',
    },
    tabActive: {
      backgroundColor: theme.colors.surface ?? theme.colors.bg,
    },
    tabText: {
      ...theme.typography.label,
      color: theme.colors.onBg,
    },
  });
