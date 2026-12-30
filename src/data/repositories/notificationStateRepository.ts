// ─── Notification state repository (NeveraLista) ────────────────────────────
// Persistencia del estado de la fase de notificaciones:
//   - `notifiedToday`: ids de producto ya notificados hoy (dedupe por día
//     natural; `buildNotificationPlan` lo consume para no repetir avisos).
//   - `lastSyncAt`: marca de la última sincronización del plan.
//
// Es la única pieza nueva de estado persistente de la fase UI: el plan en sí
// se calcula en `src/services/notifications.ts` con las funciones puras del
// dominio (`buildNotificationPlan`) y nunca se persiste.

import AsyncStorage from '@react-native-async-storage/async-storage';
import {decode, encode} from '../storage/serializer';
import {KEY_NOTIFICATIONS} from '../storage/keys';

/** Estado persistido de las notificaciones locales. */
export interface NotificationState {
  /** Ids de producto ya notificados hoy (dedupe; se limpia al cambiar el día). */
  readonly notifiedToday: readonly string[];
  /** Día natural (clave UTC YYYY-MM-DD) al que pertenece `notifiedToday`. */
  readonly day: string;
  /** Última sincronización del plan (ms); ausente = nunca. */
  readonly lastSyncAt?: number;
}

/** Estado por defecto (sin notificaciones registradas). */
export const EMPTY_NOTIFICATION_STATE: NotificationState = {
  notifiedToday: [],
  day: '',
} as const;

/** Guard estructural del blob persistido (degrada a vacío si no cumple). */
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

/** Interfaz mínima de AsyncStorage (misma superficie que el resto de repos). */
interface MinimalAsyncStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

function storage(): MinimalAsyncStorage {
  return AsyncStorage as unknown as MinimalAsyncStorage;
}

/** Carga el estado persistido; blob ausente/corrupto → estado vacío. */
export async function loadNotificationState(): Promise<NotificationState> {
  const raw = await storage().getItem(KEY_NOTIFICATIONS);
  if (raw === null) {
    return EMPTY_NOTIFICATION_STATE;
  }
  const result = decode(raw, isNotificationState);
  return result.ok ? result.value : EMPTY_NOTIFICATION_STATE;
}

/** Guarda el estado completo (sobrescribe el blob). */
export async function saveNotificationState(state: NotificationState): Promise<void> {
  await storage().setItem(KEY_NOTIFICATIONS, encode(state));
}
