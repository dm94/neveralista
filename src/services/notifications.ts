import {buildNotificationPlan, daysUntilExpiry} from '../domain/freshness';
import type {AppSettings, NotificationPlanEntry, Product} from '../domain/types';
import type {NotificationState} from '../data/repositories/notificationStateRepository';
import type {NotificationStateRepository} from '../data/repositories/repositoryFactory';
import {t} from '../i18n';

// ─── Clave de día natural (dedupe) ──────────────────────────────────────────

/**
 * Clave UTC «YYYY-MM-DD» de `ms`. Se usa para detectar el cambio de día
 * natural y limpiar `notifiedToday`. UTC (no local) para que la clave sea
 * estable en tests y no dependa del huso del host.
 */
export function utcDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = `${d.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${d.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ─── Sync del plan (pura) ───────────────────────────────────────────────────

/** Resultado de sincronizar el estado de notificaciones. */
export interface NotificationSyncResult {
  /** Estado persistido actualizado (guardar tras el sync). */
  readonly state: NotificationState;
  /** Avisos que toca entregar ahora (banner). Vacío si no hay nada. */
  readonly dueNow: readonly NotificationPlanEntry[];
  /**
   * Plan de scheduling con slots futuros (`buildNotificationPlan`), para la
   * fase de notificaciones nativas. Sus slots son SIEMPRE posteriores
   * a `nowMs` (el dominio nunca agenda en pasado), por eso NO sirven como
   * filtro de «vencido ahora»: eso lo calcula `dueNow`.
   */
  readonly plan: readonly NotificationPlanEntry[];
}

/**
 * Sincroniza el estado de notificaciones con el plan del dominio.
 *
 * Reglas:
 *  - Si cambió el día natural (`day` distinto de hoy), `notifiedToday` se
 *    limpia: el dedupe es por día.
 *  - `dueNow` = avisos URGENTES a entregar ahora en la app: caducados
 *    ('expired') y por-caducar ('soon'), que no estén ya notificados hoy.
 *    Se calcula directamente del estado de frescura (independiente de la
 *    hora de aviso) porque los slots del plan son SIEMPRE futuros.
 *  - Los ids de `dueNow` se marcan como notificados y se persisten.
 *  - `plan` = plan de scheduling futuro (slots posteriores a `nowMs`),
 *    excluyendo lo ya notificado hoy; se expone para la fase de
 *    notificaciones nativas (no se usa en el banner de la app abierta).
 *
 * No toca storage ni relojes: recibe todo inyectado (tests deterministas).
 */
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

  // Avisos urgentes de la app abierta: caducados y en ventana, sin repetir.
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
  return {state: next, dueNow, plan};
}
// ─── Banner ──────────────────────────────────────────────────────────────────

/**
 * Elige la entrada de aviso para el banner de apertura: la más urgente
 * (caducado antes que por-caducar; a igualdad, menos días restantes).
 * `null` si no hay avisos.
 */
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

/** Mensaje del banner para una entrada del plan (español, con emoji). */
export function bannerMessage(entry: NotificationPlanEntry): string {
  if (entry.type === 'expired') {
    return t('notif.expiredBanner', {name: entry.productName});
  }
  if (entry.daysLeft <= 0) {
    return t('notif.expiresTodayBanner', {name: entry.productName});
  }
  return t('notif.expiresIn', {name: entry.productName, count: entry.daysLeft});
}

// ─── Sync de apertura (async, la que llama App al arrancar) ─────────────────

/** Dependencias inyectables de `openAppSync` (tests sin storage ni red). */
export interface OpenAppSyncDeps {
  readonly notificationStateRepository: NotificationStateRepository;
  readonly nowMs?: number;
}

/**
 * Sync completo al abrir la app: carga estado → sincroniza con el plan del
 * dominio → persiste el nuevo estado → devuelve el banner a mostrar (o null).
 *
 * Errores de storage se tragan (fire-and-forget): un fallo de persistencia
 * nunca debe impedir abrir la app; como mucho se repetirá un aviso.
 */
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

// ─── Utilidades de presentación (hoy/días restantes) ────────────────────────

/**
 * Etiqueta de días restantes para las filas de inventario, en español.
 * Usa los días naturales del dominio (`daysUntilExpiry`).
 */
export function expiryLabel(
  product: Product,
  nowMs: number,
): {readonly text: string; readonly daysLeft: number | null} {
  const days = daysUntilExpiry(product, nowMs);
  if (days === null) {
    return {text: t('notif.noDate'), daysLeft: null};
  }
  if (days < 0) {
    return {text: t('notif.expiredAgo', {days: -days}), daysLeft: days};
  }
  if (days === 0) {
    return {text: t('notif.expiresToday'), daysLeft: 0};
  }
  return {text: t('notif.expiresInShort', {days}), daysLeft: days};
}
