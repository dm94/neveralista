import type {Product} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import {
  DEFAULT_INVENTORY_VIEW,
  normalizeInventoryView,
  isInInventoryViewDefault,
} from '../../src/domain/inventoryView';
import {KEY_INVENTORY_VIEW, KEY_ONBOARDING} from '../../src/data/storage/keys';
import {
  parseInventoryView,
  readInventoryView,
  saveInventoryView,
  parseOnboardingDone,
  readOnboardingDone,
  saveOnboardingDone,
} from '../../src/data/storage/viewState';
import {buildInventoryRows, sortInventoryRows} from '../../src/ui/screens/inventory.logic';
import {
  buildDashboard,
  dashboardSummary,
  nextToConsume,
} from '../../src/ui/screens/dashboard.logic';
import {createMockAsyncStorage} from './mockAsyncStorage';

const NOW = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
const START = new Date(2026, 8, 7, 0, 0, 0, 0).getTime();
const DAY = 86_400_000;
function product(id: string, offsetDays: number | null, patch: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    quantity: {value: 1},
    unit: 'unit',
    addedAt: NOW - DAY,
    ...(offsetDays !== null && {expiresAt: START + offsetDays * DAY}),
    ...patch,
  };
}
describe('dashboard logic', () => {
  const settings = DEFAULT_APP_SETTINGS;
  const products = [
    product('Bread', -1, {location: 'pantry'}),
    product('Apple', 1, {location: 'fridge'}),
    product('Yogurt', 10),
    product('Salt', null),
  ];
  it('counts total, expired, soon, ok and undated products', () => {
    const rows = buildInventoryRows(products, settings, NOW);
    expect(dashboardSummary(rows)).toEqual({
      total: 4,
      expired: 1,
      soon: 1,
      ok: 1,
      none: 1,
    });
  });
  it('only suggests dated products that have not expired, in urgency order', () => {
    const rows = buildInventoryRows(products, settings, NOW);
    expect(nextToConsume(rows).map(row => row.product.id)).toEqual(['Apple', 'Yogurt']);
    expect(nextToConsume(rows, 1).map(row => row.product.id)).toEqual(['Apple']);
    expect(
      nextToConsume(
        rows.filter(row => row.expiryStatus === 'expired' || row.expiryStatus === 'none'),
      ),
    ).toEqual([]);
    expect(nextToConsume(rows, 0)).toEqual([]);
  });
  it('retains today and distinguishes best before dates without suggesting past dates', () => {
    const {next, summary} = buildDashboard(
      [
        product('Past', -1, {bestBefore: true}),
        product('Today', 0, {bestBefore: true}),
        product('Tomorrow', 1),
      ],
      settings,
      NOW,
    );
    expect(summary.expired).toBe(1);
    expect(next.map(row => row.product.id)).toEqual(['Today', 'Tomorrow']);
    expect(next[0]?.expiryText).toBe('Consumo preferente hoy');
  });
  it('keeps quantity, location and expiry text for the quick list', () => {
    const {next} = buildDashboard(
      [
        product('Milk', 2, {
          quantity: {value: 2},
          unit: 'l',
          location: 'fridge',
        }),
      ],
      settings,
      NOW,
    );
    expect(next[0]?.quantityText).toBe('2 l');
    expect(next[0]?.product.location).toBe('fridge');
    expect(next[0]?.expiryText).toBe('Caduca en 2d');
  });
});
describe('inventory sorting and saved view', () => {
  const rows = buildInventoryRows(
    [
      product('Milk', 5),
      product('apple', 1),
      product('Bread', null),
      product('Yogurt', 9, {addedAt: NOW}),
    ],
    DEFAULT_APP_SETTINGS,
    NOW,
  );
  it('sorts by name without changing the expiry order', () => {
    expect(sortInventoryRows(rows, 'expiry')).toBe(rows);
    expect(sortInventoryRows(rows, 'name').map(row => row.product.name)).toEqual([
      'apple',
      'Bread',
      'Milk',
      'Yogurt',
    ]);
  });
  it('sorts recent products by added date', () => {
    expect(sortInventoryRows(rows, 'recent').map(row => row.product.name)).toEqual([
      'Yogurt',
      'apple',
      'Milk',
      'Bread',
    ]);
  });
  it('normalizes saved views and falls back to defaults', () => {
    expect(normalizeInventoryView(null)).toEqual(DEFAULT_INVENTORY_VIEW);
    expect(
      normalizeInventoryView({
        filter: 'soon',
        location: 'freezer',
        sort: 'name',
      }),
    ).toEqual({
      filter: 'soon',
      location: 'freezer',
      sort: 'name',
    });
    expect(
      normalizeInventoryView({
        filter: 'bad',
        location: 'garage',
        sort: 'random',
      }),
    ).toEqual(DEFAULT_INVENTORY_VIEW);
    expect(isInInventoryViewDefault(DEFAULT_INVENTORY_VIEW)).toBe(true);
    expect(
      isInInventoryViewDefault({
        ...DEFAULT_INVENTORY_VIEW,
        sort: 'recent',
      }),
    ).toBe(false);
  });
  it('reads and writes the view and onboarding flag in storage', async () => {
    const storage = createMockAsyncStorage();
    expect(await readInventoryView(storage)).toEqual(DEFAULT_INVENTORY_VIEW);
    await saveInventoryView(
      {
        filter: 'expired',
        location: 'pantry',
        sort: 'recent',
      },
      storage,
    );
    expect(parseInventoryView(storage.store.get(KEY_INVENTORY_VIEW) ?? null)).toEqual({
      filter: 'expired',
      location: 'pantry',
      sort: 'recent',
    });
    expect(await readInventoryView(storage)).toEqual({
      filter: 'expired',
      location: 'pantry',
      sort: 'recent',
    });
    storage.store.set(KEY_INVENTORY_VIEW, '{broken');
    expect(await readInventoryView(storage)).toEqual(DEFAULT_INVENTORY_VIEW);
    expect(parseInventoryView(null)).toEqual(DEFAULT_INVENTORY_VIEW);
    storage.store.set(KEY_INVENTORY_VIEW, '{"filter":"soon","sort":"old"}');
    expect(await readInventoryView(storage)).toEqual({
      ...DEFAULT_INVENTORY_VIEW,
      filter: 'soon',
    });
  });
  it('stores the onboarding dismissal and tolerates old or broken values', async () => {
    const storage = createMockAsyncStorage();
    expect(await readOnboardingDone(storage)).toBe(false);
    await saveOnboardingDone(true, storage);
    expect(await readOnboardingDone(storage)).toBe(true);
    expect(parseOnboardingDone(storage.store.get(KEY_ONBOARDING) ?? null)).toBe(true);
    expect(parseOnboardingDone('{"done":false}')).toBe(false);
    expect(parseOnboardingDone('not json')).toBe(false);
    expect(parseOnboardingDone(null)).toBe(false);
  });
});
