// ─── Escáner de códigos de barras — lógica pura (NeveraLista) ───────────────
// Sin React ni RN: normalización del crudo que entrega el lector de la cámara
// hasta un EAN-13 válido. La validación de formato/checksum es del dominio
// (validateEan); aquí solo se limpia y se convierten formatos equivalentes.
//
// El lector puede entregar:
//  - EAN-13 (13 dígitos) → tal cual.
//  - UPC-A (12 dígitos, típico de producto importado de EE. UU.) → EAN-13
//    equivalente prefijando 0 (mismo GTIN, checksum compatible).
//  - EAN-8 (8 dígitos, códigos reducidos) → EAN-13 equivalente con padding
//    de 5 ceros (mismo GTIN).
//  - Cualquier otra cosa (QR, URL, basura de lectura) → null: no se inyecta
//    nunca en el formulario.

import { validateEan } from '../../domain/validation';

/** Digit count → prefijo de ceros para convertir a EAN-13 (null = no soportado). */
const LENGTH_TO_PAD: Readonly<Record<number, string>> = { 8: '00000', 12: '0', 13: '' };

/**
 * Normaliza el crudo del lector a EAN-13 válido, o `null` si lo leído no es
 * un código aceptable (longitud desconocida, no numérico, checksum inválido).
 */
export function normalizeScannedCode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const pad = LENGTH_TO_PAD[digits.length];
  if (pad === undefined) {
    return null;
  }
  const candidate = `${pad}${digits}`;
  return validateEan(candidate).valid ? candidate : null;
}
