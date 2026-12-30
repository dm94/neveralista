import type {
  AppSettings,
  ExpiryStatus,
  NotificationPlanEntry,
  NotificationType,
  Product,
} from './types';
export const NOTIFICATION_HORIZON_DAYS = 7;
export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
export function localTimeOnDay(ms: number, hour: number): number {
  const d = new Date(ms);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}
export function daysBetweenDays(fromMs: number, targetMs: number): number {
  const from = startOfLocalDay(fromMs);
  const target = startOfLocalDay(targetMs);
  const MS_PER_DAY = 86_400_000;
  return Math.round((target - from) / MS_PER_DAY);
}
export function getExpiryStatus(
  product: Product,
  settings: AppSettings,
  nowMs: number,
): ExpiryStatus {
  const days = daysUntilExpiry(product, nowMs);
  if (days === null) {
    return 'none';
  }
  if (days < 0) {
    return 'expired';
  }
  if (days <= settings.warnDaysBefore) {
    return 'soon';
  }
  return 'ok';
}
export function daysUntilExpiry(product: Product, nowMs: number): number | null {
  if (product.expiresAt === undefined) {
    return null;
  }
  return daysBetweenDays(nowMs, product.expiresAt);
}
export function sortProductsByExpiry(
  products: readonly Product[],
  nowMs: number,
): readonly Product[] {
  const indexed = products.map((product, index) => ({
    product,
    index,
  }));
  const NONE = Number.MAX_SAFE_INTEGER;
  indexed.sort((a, b) => {
    const da = daysUntilExpiry(a.product, nowMs);
    const db = daysUntilExpiry(b.product, nowMs);
    const ka = da ?? NONE;
    const kb = db ?? NONE;
    if (ka !== kb) {
      return ka - kb;
    }
    return a.index - b.index;
  });
  return indexed.map(entry => entry.product);
}
export function buildNotificationPlan(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
  notifiedToday: readonly string[] = [],
): readonly NotificationPlanEntry[] {
  const MS_PER_DAY = 86_400_000;
  const alreadyNotified = new Set(notifiedToday);
  const seenProductIds = new Set<string>();
  const plan: NotificationPlanEntry[] = [];
  const todayAtHour = localTimeOnDay(nowMs, settings.notifyHour);
  const tomorrowAtHour = todayAtHour + MS_PER_DAY;
  const defaultSlot = todayAtHour > nowMs ? todayAtHour : tomorrowAtHour;
  for (const product of products) {
    if (product.expiresAt === undefined) {
      continue;
    }
    if (alreadyNotified.has(product.id)) {
      continue;
    }
    if (seenProductIds.has(product.id)) {
      continue;
    }
    const days = daysUntilExpiry(product, nowMs);
    if (days === null) {
      continue;
    }
    const isExpired = days < 0;
    const isSoon = !isExpired && days <= settings.warnDaysBefore;
    if (!isExpired && !isSoon) {
      const daysUntilWindow = days - settings.warnDaysBefore;
      if (daysUntilWindow > NOTIFICATION_HORIZON_DAYS) {
        continue;
      }
    }
    const type: NotificationType = isExpired ? 'expired' : 'expiring';
    const productName = product.name;
    let slot: number;
    if (isExpired || isSoon) {
      slot = todayAtHour > nowMs ? todayAtHour : tomorrowAtHour;
    } else {
      const offsetDays = days - settings.warnDaysBefore;
      const target = new Date(nowMs);
      target.setDate(target.getDate() + offsetDays);
      target.setHours(settings.notifyHour, 0, 0, 0);
      slot = target.getTime();
      if (slot <= nowMs) {
        slot = defaultSlot;
      }
    }
    seenProductIds.add(product.id);
    plan.push({
      productId: product.id,
      productName,
      type,
      scheduledAt: slot,
      daysLeft: days,
    });
  }
  return plan;
}
