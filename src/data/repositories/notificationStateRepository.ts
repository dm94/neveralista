import AsyncStorage from '@react-native-async-storage/async-storage';
import {decode, encode} from '../storage/serializer';
import {KEY_NOTIFICATIONS} from '../storage/keys';
export interface NotificationState {
  readonly notifiedToday: readonly string[];
  readonly day: string;
  readonly lastSyncAt?: number;
}
export const EMPTY_NOTIFICATION_STATE: NotificationState = {
  notifiedToday: [],
  day: '',
} as const;
export function isNotificationState(v: unknown): v is NotificationState {
  if (typeof v !== 'object' || v === null) {
    return false;
  }
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.notifiedToday)) {
    return false;
  }
  if (!o.notifiedToday.every((id): id is string => typeof id === 'string')) {
    return false;
  }
  if (typeof o.day !== 'string') {
    return false;
  }
  if (o.lastSyncAt !== undefined && typeof o.lastSyncAt !== 'number') {
    return false;
  }
  return true;
}
interface MinimalAsyncStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
function storage(): MinimalAsyncStorage {
  return AsyncStorage as unknown as MinimalAsyncStorage;
}
export async function loadNotificationState(): Promise<NotificationState> {
  const raw = await storage().getItem(KEY_NOTIFICATIONS);
  if (raw === null) {
    return EMPTY_NOTIFICATION_STATE;
  }
  const result = decode(raw, isNotificationState);
  return result.ok ? result.value : EMPTY_NOTIFICATION_STATE;
}
export async function saveNotificationState(state: NotificationState): Promise<void> {
  await storage().setItem(KEY_NOTIFICATIONS, encode(state));
}
