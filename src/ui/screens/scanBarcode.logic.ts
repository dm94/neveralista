import {validateEan} from '../../domain/validation';
const LENGTH_TO_PAD: Readonly<Record<number, string>> = {
  8: '00000',
  12: '0',
  13: '',
};
export function normalizeScannedCode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const pad = LENGTH_TO_PAD[digits.length];
  if (pad === undefined) {
    return null;
  }
  const candidate = `${pad}${digits}`;
  return validateEan(candidate).valid ? candidate : null;
}
export function queueCode(previous: string[], ean: string) {
  return previous.includes(ean) ? previous : [...previous, ean];
}
