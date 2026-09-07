// ─── Tipos compartidos de la capa de servicios ───────────────────────────────
// Los servicios usan `fetch` inyectable y no dependen de React ni storage.

import type { Unit } from '../domain/types';

/** Resultado de consultar Open Food Facts por un EAN. */
export interface OffProductLookup {
  /** true si OFF devolvió un producto usable. */
  readonly found: boolean;
  /** Nombre comercial del producto (requerido si found). */
  readonly name?: string;
  /** Marca(s), tal como vienen de OFF. */
  readonly brand?: string;
  /** Texto de cantidad de OFF (p. ej. «500 g»), sin parsear. */
  readonly quantityText?: string;
  /** Categorías unidas (p. ej. «Snacks, Salty snacks»). */
  readonly category?: string;
}

/** Sugerencia de la IA de visión lista para el formulario de confirmación. */
export interface VisionSuggestion {
  readonly name: string;
  /** Timestamp (ms, mediodía UTC) o `null` si la IA no vio fecha o es inválida. */
  readonly expiryDate: number | null;
  readonly quantityNumber: number;
  readonly unit: Unit;
  /** EAN-13 visible en la foto, o `null`. */
  readonly ean: string | null;
}
