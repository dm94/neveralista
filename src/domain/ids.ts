export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let _generator: () => string = uuidV4;
function uuidV4(): string {
  try {
    const crypto = (globalThis as any).crypto;
    if (crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return fallbackUuidV4();
}
function fallbackUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    // eslint-disable-next-line no-bitwise
    const r = (Math.random() * 16) | 0;
    // eslint-disable-next-line no-bitwise
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
export function newId(): string {
  return _generator();
}
export function setCustomIdGenerator(fn: () => string): void {
  _generator = fn;
}
export function resetIdGenerator(): void {
  _generator = uuidV4;
}
