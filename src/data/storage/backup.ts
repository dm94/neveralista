// ─── Copia de seguridad JSON versionada (NeveraLista) ────────────────────────
// Exporta inventario y BD de EAN sin la API key ni los ajustes de visión.
// La importación valida todo antes de aceptar nada.

import type {EanRecord, Product} from '../../domain/types';
import {isEanRecordMap, isProductArray} from './serializer';

/** Versión actual del formato de copia. */
export const BACKUP_VERSION = 1 as const;

/** Contenido validado de una copia de seguridad. */
export interface BackupData {
  readonly products: readonly Product[];
  readonly ean: Readonly<Record<string, EanRecord>>;
}

/** Resultado de parsear una copia. */
export type BackupParseResult =
  | {readonly ok: true; readonly value: BackupData}
  | {readonly ok: false; readonly error: string};

/** Crea el JSON de copia de seguridad. Nunca incluye la API key. */
export function createBackup(
  products: readonly Product[],
  ean: Readonly<Record<string, EanRecord>>,
  exportedAt: number = Date.now(),
): string {
  return JSON.stringify(
    {
      app: 'neveralista',
      version: BACKUP_VERSION,
      exportedAt,
      products,
      ean,
    },
    null,
    2,
  );
}

/** Valida y parsea una copia de seguridad. No lanza. */
export function parseBackup(raw: string): BackupParseResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return {ok: false, error: 'La copia está vacía.'};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {ok: false, error: 'La copia no es JSON válido.'};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {ok: false, error: 'La copia no tiene el formato esperado.'};
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== 'neveralista') {
    return {ok: false, error: 'La copia no pertenece a NeveraLista.'};
  }
  if (obj.version !== BACKUP_VERSION) {
    return {ok: false, error: `Versión de copia no soportada: ${String(obj.version)}.`};
  }
  if (!isProductArray(obj.products)) {
    return {ok: false, error: 'La lista de productos de la copia no es válida.'};
  }
  if (!isEanRecordMap(obj.ean)) {
    return {ok: false, error: 'La base de códigos de barras de la copia no es válida.'};
  }
  for (const record of Object.values(obj.ean)) {
    if (obj.ean[record.ean] !== record) {
      return {ok: false, error: 'La base de códigos de barras tiene claves incoherentes.'};
    }
  }
  return {ok: true, value: {products: obj.products, ean: obj.ean}};
}
