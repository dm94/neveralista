// ─── Storage version migration (NeveraLista) ─────────────────────────────────
// Placeholder para futuras migraciones. Hoy no hay nada que migrar: los datos
// del esqueleto anterior (gym) NO se convierten, se descartan.
//
// Cuando cambie el formato en disco:
//   1. Bump de CURRENT_VERSION en keys.ts ('v1' → 'v2').
//   2. Añadir un paso aquí que lea las claves v1, transforme y escriba v2.
//   3. Mantener el lector v1 una release para no perder datos al actualizar.

import { CURRENT_VERSION } from './keys';

/** Un paso de migración concreto (from → to). */
export interface MigrationStep {
  readonly from: string;
  readonly to: string;
  readonly run: (storage: MigrationStorage) => Promise<void>;
}

/**
 * Superficie mínima de storage que necesita una migración. Coincide con el
 * subconjunto de AsyncStorage que usamos, así el harness de tests puede
 * manejarla sin RN.
 */
export interface MigrationStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Migraciones conocidas. Vacía en v1; extender este array cuando llegue v2.
 * El orden importa: el runner va de arriba a abajo.
 */
export const MIGRATIONS: readonly MigrationStep[] = [] as const;

/**
 * Ejecuta las migraciones que llevan el storage hasta CURRENT_VERSION.
 * Hoy es un no-op (MIGRATIONS está vacío); la función existe para que el
 * repositorio pueda llamarla sin condicionales.
 */
export async function runMigrations(storage: MigrationStorage): Promise<void> {
  for (const step of MIGRATIONS) {
    if (step.to === CURRENT_VERSION) {
      await step.run(storage);
    }
  }
}
