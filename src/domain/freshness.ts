// ─── Freshness / caducidad (NeveraLista) ─────────────────────────────────────
// Cálculos puros sobre la fecha de caducidad de los productos:
// estado (expired/soon/ok/none), ordenación y plan de notificaciones.
// Sin React, sin storage, sin red. Toda función recibe `nowMs` inyectado para
// ser determinista en tests (nada de Date.now() oculto).

import type {
  AppSettings,
  ExpiryStatus,
  NotificationPlanEntry,
  NotificationType,
  Product,
} from './types';

/** Días de horizonte para planificar avisos futuros ('ok' que entrará en ventana). */
export const NOTIFICATION_HORIZON_DAYS = 7;

// ─── Day boundaries (locales) ────────────────────────────────────────────────

/**
 * Devuelve el timestamp (ms) del inicio del día local (00:00:00.000)
 * al que pertenece `ms`.
 */
export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Devuelve el timestamp (ms) de las `hour`:00:00.000 del día local
 * al que pertenece `ms`.
 */
export function localTimeOnDay(ms: number, hour: number): number {
  const d = new Date(ms);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

/**
 * Días naturales completos entre el inicio de hoy y `targetMs`.
 * Positivo = aún faltan días; 0 = caduca hoy; negativo = ya caducado.
 * Ejemplos (medianoche local como inicio de hoy):
 *   hoy=medianoche d5, target=medianoche d5 → 0
 *   hoy=medianoche d5, target=medianoche d6 → 1
 *   hoy=medianoche d5, target=medianoche d4 → −1
 */
export function daysBetweenDays(fromMs: number, targetMs: number): number {
  const from = startOfLocalDay(fromMs);
  const target = startOfLocalDay(targetMs);
  const MS_PER_DAY = 86_400_000;
  return Math.round((target - from) / MS_PER_DAY);
}

// ─── Estado de caducidad ─────────────────────────────────────────────────────

/**
 * Estado de un producto respecto a `nowMs`:
 *  - 'expired': `expiresAt` < inicio de hoy.
 *  - 'soon':    caduca dentro de ≤ `settings.warnDaysBefore` días.
 *  - 'ok':      caduca más tarde.
 *  - 'none':    sin fecha de caducidad.
 */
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

/**
 * Días naturales que faltan para que caduque el producto.
 * 0 = caduca hoy · negativo = caducado hace |n| días · `null` = sin fecha.
 */
export function daysUntilExpiry(product: Product, nowMs: number): number | null {
  if (product.expiresAt === undefined) {
    return null;
  }
  return daysBetweenDays(nowMs, product.expiresAt);
}

// ─── Ordenación ──────────────────────────────────────────────────────────────

/**
 * Ordena los productos por urgencia (no muta la entrada):
 *   1. Caducados primero, los más antiguos primero.
 *   2. Después los que caducan, de más urgente a más lejano.
 *   3. Sin fecha al final, orden estable por orden original.
 */
export function sortProductsByExpiry(
  products: readonly Product[],
  nowMs: number,
): readonly Product[] {
  const indexed = products.map((product, index) => ({product, index}));
  const NONE = Number.MAX_SAFE_INTEGER;
  indexed.sort((a, b) => {
    const da = daysUntilExpiry(a.product, nowMs);
    const db = daysUntilExpiry(b.product, nowMs);
    const ka = da ?? NONE;
    const kb = db ?? NONE;
    if (ka !== kb) {
      return ka - kb;
    }
    // Desempate estable: conserva el orden original.
    return a.index - b.index;
  });
  return indexed.map(entry => entry.product);
}

// ─── Plan de notificaciones ──────────────────────────────────────────────────

/**
 * Calcula el plan de avisos locales de caducidad.
 *
 * Reglas:
 *  - Productos con estado 'expired' → aviso hoy (o mañana si la hora de hoy
 *    ya pasó). Horizonte de planificación: NOTIFICATION_HORIZON_DAYS días.
 *  - Productos 'soon' (ya dentro de la ventana de aviso) → igual: hoy/mañana.
 *  - Productos 'ok' que ENTRARÁN en la ventana dentro del horizonte → un
 *    aviso el día en que entren en ventana (no dependemos de que el usuario
 *    abra la app ese día para enterarse). Fuera de horizonte: nada.
 *  - `scheduledAt` = {notifyHour}:00 del día correspondiente (hora local).
 *  - No se agenda nada en el pasado.
 *  - Sin duplicar productos ya notificados hoy (`notifiedToday`).
 *  - Máximo 1 aviso por producto en el plan.
 *
 * El plan se recalcula en cada apertura de la app (el scheduling nativo es de
 * la fase UI): aquí solo se calcula qué avisar y cuándo.
 */
export function buildNotificationPlan(
  products: readonly Product[],
  settings: AppSettings,
  nowMs: number,
  notifiedToday: readonly string[] = [],
): readonly NotificationPlanEntry[] {
  const MS_PER_DAY = 86_400_000;
  const alreadyNotified = new Set(notifiedToday);
  const seenProductIds = new Set<string>(); // 1 aviso máximo por producto
  const plan: NotificationPlanEntry[] = [];

  const todayAtHour = localTimeOnDay(nowMs, settings.notifyHour);
  const tomorrowAtHour = todayAtHour + MS_PER_DAY;
  // Hora por defecto cuando `scheduledAt` quedaría en el pasado: hoy a la hora
  // de aviso, o mañana si esa cita de hoy ya pasó.
  const defaultSlot = todayAtHour > nowMs ? todayAtHour : tomorrowAtHour;

  for (const product of products) {
    if (product.expiresAt === undefined) {
      continue;
    } // sin fecha → nunca avisa
    if (alreadyNotified.has(product.id)) {
      continue;
    } // ya avisado hoy
    if (seenProductIds.has(product.id)) {
      continue;
    } // duplicado en la entrada

    const days = daysUntilExpiry(product, nowMs);
    if (days === null) {
      continue;
    }

    const isExpired = days < 0;
    const isSoon = !isExpired && days <= settings.warnDaysBefore;
    if (!isExpired && !isSoon) {
      // Producto 'ok': aviso solo si entra en ventana dentro del horizonte.
      const daysUntilWindow = days - settings.warnDaysBefore; // > 0 aquí
      if (daysUntilWindow > NOTIFICATION_HORIZON_DAYS) {
        continue;
      } // fuera de horizonte
    }

    const type: NotificationType = isExpired ? 'expired' : 'expiring';
    const productName = product.name;

    // Día objetivo de la notificación (solo cambia el día, no la hora):
    let slot: number;
    if (isExpired || isSoon) {
      // Caducados y ya-en-ventana se avisan lo antes posible: hoy (o mañana
      // si la hora pasó).
      slot = todayAtHour > nowMs ? todayAtHour : tomorrowAtHour;
    } else {
      // 'ok' que entrará en ventana: el día en el que entra. La cita se
      // construye sobre un Date real (medianoche del día objetivo + notifyHour)
      // para no mezclar horas*ms con husos horarios con offset raro.
      const offsetDays = days - settings.warnDaysBefore;
      const target = new Date(nowMs);
      target.setDate(target.getDate() + offsetDays);
      target.setHours(settings.notifyHour, 0, 0, 0);
      slot = target.getTime();
      // Nunca en el pasado: si la cita ya pasó (p. ej. producto ya en ventana
      // con la hora de hoy consumida), cae al slot por defecto (hoy/mañana).
      if (slot <= nowMs) {
        slot = defaultSlot;
      }
    }

    seenProductIds.add(product.id); // 1 aviso máximo por producto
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
