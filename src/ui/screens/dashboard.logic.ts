import {
  buildInventoryRows,
  countInventoryStatuses,
  type InventoryCounts,
  type InventoryRow,
} from './inventory.logic';
import type {AppSettings, Product} from '../../domain/types';
import type {TFunction} from '../../i18n';
import {t} from '../../i18n';

export interface DashboardSummary {
  readonly total: number;
  readonly expired: number;
  readonly soon: number;
  readonly ok: number;
  readonly none: number;
}

export function dashboardSummary(rows: readonly InventoryRow[]): DashboardSummary {
  const counts: InventoryCounts = countInventoryStatuses(rows);
  return {
    total: counts.all,
    expired: counts.expired,
    soon: counts.soon,
    ok: counts.ok,
    none: counts.none,
  };
}

export function nextToConsume(rows: readonly InventoryRow[], limit = 3): readonly InventoryRow[] {
  const dated = rows.filter(row => row.expiryStatus !== 'none');
  const undated = rows.filter(row => row.expiryStatus === 'none');
  return [...dated, ...undated].slice(0, Math.max(0, limit));
}

export function buildDashboard(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
  translate: TFunction = t,
): {
  readonly rows: readonly InventoryRow[];
  readonly summary: DashboardSummary;
  readonly next: readonly InventoryRow[];
} {
  const rows = buildInventoryRows(products, settings, nowMs, translate);
  return {
    rows,
    summary: dashboardSummary(rows),
    next: nextToConsume(rows),
  };
}
