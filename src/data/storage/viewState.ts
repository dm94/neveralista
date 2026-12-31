import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_INVENTORY_VIEW,
  normalizeInventoryView,
  type InventoryView,
} from '../../domain/inventoryView';
import {decode, encode} from './serializer';
import {KEY_INVENTORY_VIEW, KEY_ONBOARDING} from './keys';

export interface ViewStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseInventoryView(raw: string | null): InventoryView {
  const result = decode(raw, isRecord);
  return result.ok ? normalizeInventoryView(result.value) : DEFAULT_INVENTORY_VIEW;
}

export async function readInventoryView(
  storage: ViewStorage = AsyncStorage as unknown as ViewStorage,
): Promise<InventoryView> {
  try {
    return parseInventoryView(await storage.getItem(KEY_INVENTORY_VIEW));
  } catch {
    return DEFAULT_INVENTORY_VIEW;
  }
}

export async function saveInventoryView(
  view: InventoryView,
  storage: ViewStorage = AsyncStorage as unknown as ViewStorage,
): Promise<void> {
  await storage.setItem(KEY_INVENTORY_VIEW, encode(normalizeInventoryView(view)));
}

export function parseOnboardingDone(raw: string | null): boolean {
  const result = decode(raw, isRecord);
  return result.ok && result.value.done === true;
}

export async function readOnboardingDone(
  storage: ViewStorage = AsyncStorage as unknown as ViewStorage,
): Promise<boolean> {
  try {
    return parseOnboardingDone(await storage.getItem(KEY_ONBOARDING));
  } catch {
    return false;
  }
}

export async function saveOnboardingDone(
  done: boolean,
  storage: ViewStorage = AsyncStorage as unknown as ViewStorage,
): Promise<void> {
  await storage.setItem(KEY_ONBOARDING, encode({done}));
}
