import {buildNotificationPlan, daysUntilExpiry} from '../domain/freshness';
import type {AppSettings, NotificationPlanEntry, Product} from '../domain/types';
import type {NotificationState} from '../data/repositories/notificationStateRepository';
import type {NotificationStateRepository} from '../data/repositories/repositoryFactory';
import {t, type TFunction} from '../i18n';
export function utcDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = `${d.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${d.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export interface NotificationSyncResult {
  readonly state: NotificationState;
  readonly dueNow: readonly NotificationPlanEntry[];
  readonly plan: readonly NotificationPlanEntry[];
}
export function syncNotificationState(
  previous: NotificationState,
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
): NotificationSyncResult {
  const todayKey = utcDayKey(nowMs);
  const sameDay = previous.day === todayKey;
  const notifiedToday = sameDay ? previous.notifiedToday : [];
  const already = new Set(notifiedToday);
  const dueNow = products
    .map(product => {
      const days = daysUntilExpiry(product, nowMs);
      if (days === null) {
        return null;
      }
      const isExpired = days < 0;
      const isSoon = !isExpired && days <= settings.warnDaysBefore;
      if (!isExpired && !isSoon) {
        return null;
      }
      if (already.has(product.id)) {
        return null;
      }
      const type = isExpired ? 'expired' : 'expiring';
      return {
        productId: product.id,
        productName: product.name,
        type,
        scheduledAt: nowMs,
        daysLeft: days,
      } satisfies NotificationPlanEntry;
    })
    .filter((entry): entry is NotificationPlanEntry => entry !== null);
  const next: NotificationState = {
    notifiedToday:
      dueNow.length === 0
        ? notifiedToday
        : [...notifiedToday, ...dueNow.map(entry => entry.productId)],
    day: todayKey,
    lastSyncAt: nowMs,
  };
  const plan = buildNotificationPlan(products, settings, nowMs, notifiedToday);
  return {
    state: next,
    dueNow,
    plan,
  };
}
export function pickBannerEntry(
  dueNow: readonly NotificationPlanEntry[],
): NotificationPlanEntry | null {
  if (dueNow.length === 0) {
    return null;
  }
  return [...dueNow].sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'expired' ? -1 : 1;
    }
    return a.daysLeft - b.daysLeft;
  })[0] as NotificationPlanEntry;
}
export function bannerMessage(entry: NotificationPlanEntry): string {
  if (entry.type === 'expired') {
    return t('notif.expiredBanner', {
      name: entry.productName,
    });
  }
  if (entry.daysLeft <= 0) {
    return t('notif.expiresTodayBanner', {
      name: entry.productName,
    });
  }
  return t('notif.expiresIn', {
    name: entry.productName,
    count: entry.daysLeft,
  });
}
export interface OpenAppSyncDeps {
  readonly notificationStateRepository: NotificationStateRepository;
  readonly nowMs?: number;
}
export async function openAppSync(
  products: readonly Product[],
  settings: AppSettings,
  deps: OpenAppSyncDeps,
): Promise<NotificationPlanEntry | null> {
  const nowMs = deps.nowMs ?? Date.now();
  try {
    const previous = await deps.notificationStateRepository.load();
    const {state, dueNow} = syncNotificationState(previous, products, settings, nowMs);
    await deps.notificationStateRepository.save(state);
    return pickBannerEntry(dueNow);
  } catch {
    return null;
  }
}
export function expiryLabel(
  product: Product,
  nowMs: number,
  translate: TFunction = t,
): {
  readonly text: string;
  readonly daysLeft: number | null;
} {
  const days = daysUntilExpiry(product, nowMs);
  if (days === null) {
    return {
      text: translate('notif.noDate'),
      daysLeft: null,
    };
  }
  if (product.bestBefore && days >= 0) {
    return {
      text: translate(days === 0 ? 'stock.bestToday' : 'stock.bestIn', {days}),
      daysLeft: days,
    };
  }
  if (days < 0) {
    return {
      text: product.bestBefore
        ? translate('stock.pastBest')
        : translate('notif.expiredAgo', {
            days: -days,
          }),
      daysLeft: days,
    };
  }
  if (days === 0) {
    return {
      text: translate('notif.expiresToday'),
      daysLeft: 0,
    };
  }
  return {
    text: translate('notif.expiresInShort', {
      days,
    }),
    daysLeft: days,
  };
}
