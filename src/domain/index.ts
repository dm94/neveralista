// ─── Public API of the domain layer (NeveraLista) ────────────────────────────
// Domain is pure: zero React, zero AsyncStorage, zero platform code.
// Safe to import from UI, data, or any test environment (Jest + Node).

export * from './types';
export { newId, resetIdGenerator, setCustomIdGenerator, UUID_V4_REGEX } from './ids';
export {
  validateEan,
  validateProduct,
  validateSettings,
  parseHttpUrl,
  EAN_LENGTH,
  WARN_DAYS_MIN,
  WARN_DAYS_MAX,
  NOTIFY_HOUR_MIN,
  NOTIFY_HOUR_MAX,
} from './validation';
export {
  buildNotificationPlan,
  daysBetweenDays,
  daysUntilExpiry,
  getExpiryStatus,
  localTimeOnDay,
  sortProductsByExpiry,
  startOfLocalDay,
} from './freshness';
