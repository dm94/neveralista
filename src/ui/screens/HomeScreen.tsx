import React, {useState} from 'react';
import {Platform, Pressable, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import type {Theme} from '../theme/tokens';
import {focusRing, useInteraction, useResponsive} from '../theme/interaction';
import {ROUTES, type RootStackScreenProps} from '../../app/navigation/types';
import {InventoryScreen} from './InventoryScreen';
import {ShoppingListScreen} from './ShoppingListScreen';
import {useI18n} from '../i18n/useI18n';
import {BagIcon, FridgeIcon, SlidersIcon} from '../components/icons';
type HomeTab = 'inventory' | 'shopping';
type NavIcon = 'inventory' | 'shopping';
type Props = RootStackScreenProps<'Home'>;
function NavButton({
  active,
  icon,
  label,
  onPress,
  testID,
  compact,
}: {
  readonly active: boolean;
  readonly icon: NavIcon;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly compact?: boolean;
}): React.JSX.Element {
  const {theme} = useTheme();
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const styles = makeStyles(theme);
  const color = active ? theme.colors.primary : theme.colors.onBgMuted;
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={hoverHandlers.onHoverIn}
      onHoverOut={hoverHandlers.onHoverOut}
      onFocus={focusHandlers.onFocus}
      onBlur={focusHandlers.onBlur}
      accessibilityRole="tab"
      accessibilityState={{
        selected: active,
      }}
      testID={testID}
      style={[
        compact ? styles.tab : styles.sideNavItem,
        {
          backgroundColor: active
            ? theme.colors.primarySoft
            : hovered
            ? theme.colors.surfaceMuted
            : 'transparent',
        },
        focusRing(focused, theme.colors.primary),
      ]}>
      {icon === 'inventory' ? (
        <FridgeIcon size={20} color={color} />
      ) : (
        <BagIcon size={20} color={color} />
      )}
      <Text
        style={[
          compact ? styles.tabText : styles.sideNavText,
          {
            color: active ? theme.colors.onPrimarySoft : theme.colors.onBgMuted,
            fontWeight: active ? '700' : '500',
          },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function HomeScreen(props: Props): React.JSX.Element {
  const {navigation} = props;
  const {theme} = useTheme();
  const {t} = useI18n();
  const {isWide} = useResponsive();
  const {height: windowHeight} = useWindowDimensions();
  const styles = makeStyles(theme);
  const webViewport =
    Platform.OS === 'web'
      ? {
          height: windowHeight,
          flexGrow: 0,
          flexShrink: 0,
          flexBasis: 'auto' as const,
        }
      : null;
  const [tab, setTab] = useState<HomeTab>('inventory');
  const {hovered, focused, hoverHandlers, focusHandlers} = useInteraction();
  const content = (
    <View key="content" style={styles.content}>
      {tab === 'inventory' ? (
        <InventoryScreen navigation={navigation} route={props.route} />
      ) : (
        <ShoppingListScreen navigation={navigation} />
      )}
    </View>
  );
  if (isWide) {
    return (
      <View style={[styles.screen, styles.screenWide, webViewport]} testID="home-screen">
        <View style={styles.sidebar}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <FridgeIcon size={22} color={theme.colors.onPrimary} />
            </View>
            <Text style={styles.brandName}>NeveraLista</Text>
          </View>
          <View style={styles.sideNav}>
            <NavButton
              active={tab === 'inventory'}
              icon="inventory"
              label={t('nav.inventory')}
              onPress={() => setTab('inventory')}
              testID="home-tab-inventory"
            />
            <NavButton
              active={tab === 'shopping'}
              icon="shopping"
              label={t('shopping.title')}
              onPress={() => setTab('shopping')}
              testID="home-tab-shopping"
            />
          </View>
          <Pressable
            onPress={() => navigation.navigate(ROUTES.SETTINGS)}
            onHoverIn={hoverHandlers.onHoverIn}
            onHoverOut={hoverHandlers.onHoverOut}
            onFocus={focusHandlers.onFocus}
            onBlur={focusHandlers.onBlur}
            accessibilityRole="button"
            accessibilityLabel={t('inventory.openSettings')}
            style={[
              styles.sideFooter,
              {
                backgroundColor: hovered ? theme.colors.surfaceMuted : 'transparent',
              },
              focusRing(focused, theme.colors.primary),
            ]}>
            <SlidersIcon size={18} color={theme.colors.onBgMuted} />
            <Text style={styles.sideFooterText}>{t('nav.settings')}</Text>
          </Pressable>
        </View>
        {content}
      </View>
    );
  }
  return (
    <View style={[styles.screen, webViewport]} testID="home-screen">
      {content}
      <View style={styles.tabBar}>
        <NavButton
          active={tab === 'inventory'}
          icon="inventory"
          label={t('nav.inventory')}
          onPress={() => setTab('inventory')}
          testID="home-tab-inventory"
          compact={true}
        />
        <NavButton
          active={tab === 'shopping'}
          icon="shopping"
          label={t('shopping.title')}
          onPress={() => setTab('shopping')}
          testID="home-tab-shopping"
          compact={true}
        />
      </View>
    </View>
  );
}
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      minHeight: 0,
      width: '100%',
      backgroundColor: theme.colors.bg,
    },
    screenWide: {
      flexDirection: 'row',
    },
    sidebar: {
      width: theme.layout.sidebarWidth,
      backgroundColor: theme.colors.surface,
      borderRightWidth: 1,
      borderRightColor: theme.colors.outline,
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing[5],
      gap: theme.spacing[5],
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      paddingHorizontal: theme.spacing[1],
    },
    brandMark: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
    },
    brandName: {
      ...theme.typography.h3,
      fontWeight: '700',
      color: theme.colors.onBg,
    },
    sideNav: {
      gap: theme.spacing[1],
      flex: 1,
    },
    sideNavItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      minHeight: 44,
      paddingHorizontal: theme.spacing[3],
      borderRadius: theme.radius.md,
      cursor: 'pointer',
    },
    sideNavText: {
      ...theme.typography.label,
      fontSize: 15,
    },
    sideFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      minHeight: 44,
      paddingHorizontal: theme.spacing[3],
      borderRadius: theme.radius.md,
      cursor: 'pointer',
    },
    sideFooterText: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    content: {
      flex: 1,
      minWidth: 0,
      minHeight: 0,
    },
    tabBar: {
      flexDirection: 'row',
      gap: theme.spacing[2],
      borderTopWidth: 1,
      borderTopColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: theme.spacing[3],
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[2],
    },
    tab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing[2],
      minHeight: 46,
      borderRadius: theme.radius.md,
      cursor: 'pointer',
    },
    tabText: {
      ...theme.typography.caption,
      fontSize: 13,
    },
  });
