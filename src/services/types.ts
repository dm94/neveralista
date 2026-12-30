import type {Unit} from '../domain/types';
export interface OffProductLookup {
  readonly found: boolean;
  readonly name?: string;
  readonly brand?: string;
  readonly quantityText?: string;
  readonly category?: string;
}
export interface VisionSuggestion {
  readonly name: string;
  readonly expiryDate: number | null;
  readonly quantityNumber: number;
  readonly unit: Unit;
  readonly ean: string | null;
}
