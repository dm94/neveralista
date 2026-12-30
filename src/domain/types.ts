// ─── Domain types (NeveraLista) ──────────────────────────────────────────────
// Tipos puros del dominio: sin React, sin AsyncStorage, sin código de plataforma.
// Convenciones: TS estricto, sin `any`, `readonly` en todas las props y
// `exactOptionalPropertyTypes` respetado (los campos opcionales se omiten,
// nunca se asignan a `undefined` explícitamente).

// ─── Unidades y ubicaciones ──────────────────────────────────────────────────

/** Unidades admitidas para la cantidad de un producto. */
export type Unit = 'unit' | 'g' | 'kg' | 'ml' | 'l' | 'pack';

/** Todos los valores de `Unit`, para guards y deserialización. */
export const UNITS: readonly Unit[] = ['unit', 'g', 'kg', 'ml', 'l', 'pack'] as const;

/** Dónde guarda el usuario el producto. */
export type StorageLocation = 'fridge' | 'freezer' | 'pantry' | 'other';

/** Todos los valores de `StorageLocation`, para guards y deserialización. */
export const STORAGE_LOCATIONS: readonly StorageLocation[] = [
  'fridge',
  'freezer',
  'pantry',
  'other',
] as const;

// ─── Quantity ────────────────────────────────────────────────────────────────

/**
 * Cantidad de un producto. `value` debe ser un número finito > 0
 * (la validación vive en `validation.ts`).
 */
export interface Quantity {
  readonly value: number;
}

// ─── Shopping item (lista de la compra) ──────────────────────────────────────

/**
 * Artículo de la lista de la compra. Independiente del inventario: copia
 * nombre, cantidad y unidad; no caducidad ni ubicación.
 */
export interface ShoppingItem {
  readonly id: string;
  readonly name: string;
  readonly quantity: Quantity;
  readonly unit: Unit;
  /** Estado de compra: true = comprado. */
  readonly purchased: boolean;
  /** Marca de tiempo (ms) en la que se añadió a la lista. */
  readonly addedAt?: number;
}

// ─── Product ─────────────────────────────────────────────────────────────────

/** Un producto en el inventario del usuario (nevera / congelador / despensa). */
export interface Product {
  readonly id: string;
  readonly name: string;
  /** Código de barras EAN-13, si el producto lo tiene. */
  readonly ean?: string;
  readonly quantity: Quantity;
  readonly unit: Unit;
  /** Marca de tiempo (ms) en la que se añadió al inventario. */
  readonly addedAt: number;
  /** Marca de tiempo (ms) de caducidad; ausente = producto sin fecha. */
  readonly expiresAt?: number;
  readonly category?: string;
  readonly notes?: string;
  readonly location?: StorageLocation;
}

// ─── EanRecord (BD local aprendida de códigos de barras) ─────────────────────

/**
 * Registro aprendido localmente para un EAN: cuando el usuario escanea un
 * código ya conocido, el formulario se rellena al instante sin IA ni red.
 */
export interface EanRecord {
  /** EAN-13 validado (13 dígitos + checksum correcto). */
  readonly ean: string;
  readonly name: string;
  /** Cantidad por defecto aprendida (opcional). */
  readonly defaultQuantity?: Quantity;
  /** Unidad por defecto aprendida (opcional). */
  readonly unit?: Unit;
  readonly category?: string;
  /** Última vez que el usuario usó/confirmó este EAN (ms). */
  readonly lastSeenAt: number;
  /** Cuántas veces se ha reutilizado el registro. */
  readonly timesUsed: number;
}

// ─── AppSettings ─────────────────────────────────────────────────────────────

/** Ajustes de la app (1 usuario, sin backend). */
export interface AppSettings {
  /** Base URL de la API de visión compatible con OpenAI. */
  readonly visionBaseUrl: string;
  /** Modelo de visión a usar en {baseUrl}/chat/completions. */
  readonly visionModel: string;
  /** API key; nunca se loguea y nunca se serializa ajen a su clave. */
  readonly visionApiKey?: string;
  /** Avisar cuando falten ≤ warnDaysBefore días para caducar (0–30). */
  readonly warnDaysBefore: number;
  /** Hora local del día (0–23) a la que se calculan los avisos. */
  readonly notifyHour: number;
}

/** Valores por defecto de `AppSettings`. */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  visionBaseUrl: 'https://api.openai.com/v1',
  visionModel: 'gpt-4o-mini',
  warnDaysBefore: 3,
  notifyHour: 9,
} as const;

// ─── ExpiryStatus ────────────────────────────────────────────────────────────

/**
 * Estado de caducidad de un producto respecto a «hoy»:
 *  - 'expired': la fecha ya pasó (antes del inicio del día de hoy).
 *  - 'soon':    caduca en ≤ warnDaysBefore días.
 *  - 'ok':      caduca más tarde.
 *  - 'none':    no tiene fecha de caducidad.
 */
export type ExpiryStatus = 'expired' | 'soon' | 'ok' | 'none';

// ─── Plan de notificaciones (se calcula aquí; el scheduling nativo es fase UI) ─

/** Tipo de aviso: el producto entra en ventana de aviso ('expiring') o ya caducó ('expired'). */
export type NotificationType = 'expiring' | 'expired';

/** Una entrada del plan de avisos de caducidad. */
export interface NotificationPlanEntry {
  readonly productId: string;
  readonly productName: string;
  readonly type: NotificationType;
  /**
   * Marca de tiempo (ms) a la que debe dispararse el aviso:
   * {notifyHour}:00 del día correspondiente. Nunca en el pasado.
   */
  readonly scheduledAt: number;
  /** Días que faltan para caducar (negativo si ya caducó). */
  readonly daysLeft: number;
}

// ─── Validation (results compartidos por dominio/data/servicios) ─────────────

/** Códigos de problema de validación (mensajes en español). */
export type ValidationIssueCode =
  | 'PRODUCT_NAME_REQUIRED'
  | 'PRODUCT_QUANTITY_INVALID'
  | 'PRODUCT_EXPIRY_INVALID'
  | 'PRODUCT_EAN_INVALID'
  | 'SHOPPING_NAME_REQUIRED'
  | 'SHOPPING_QUANTITY_INVALID'
  | 'SETTINGS_WARN_DAYS_INVALID'
  | 'SETTINGS_NOTIFY_HOUR_INVALID'
  | 'SETTINGS_BASE_URL_INVALID'
  | 'EAN_FORMAT_INVALID'
  | 'EAN_CHECKSUM_INVALID';

/** Un problema concreto encontrado al validar. */
export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly message: string;
}

/** Resultado de una validación: válido si `issues` está vacío. */
export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}
