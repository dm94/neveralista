// ─── Smoke test — verifica que Jest + ts-jest + el dominio funcionan ─────────
// Sin dependencias de React Native ni React DOM: TS puro.

import { newId, UUID_V4_REGEX } from '../../src/domain/ids';

describe('smoke', () => {
  it('suma dos números', () => {
    const result = 2 + 3;
    expect(result).toBe(5);
  });

  it('resta dos números', () => {
    const result = 10 - 4;
    expect(result).toBe(6);
  });

  it('newId() genera un UUID v4 válido (dominio accesible desde Jest)', () => {
    const id = newId();
    expect(id).toMatch(UUID_V4_REGEX);
  });
});
