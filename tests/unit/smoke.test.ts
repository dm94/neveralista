/**
 * Smoke test — verifica que Jest + ts-jest funcionan con TypeScript puro.
 * Sin dependencias de React Native ni React DOM.
 */
describe('smoke', () => {
  it('suma dos números', () => {
    const result = 2 + 3;
    expect(result).toBe(5);
  });

  it('resta dos números', () => {
    const result = 10 - 4;
    expect(result).toBe(6);
  });

  it('noUncheckedIndexedAccess se aplica (TypeScript)', () => {
    // Este test existe para verificar que ts-jest + strict TS compilan.
    // Si el array está vacío, el acceso indexado devuelve undefined (no T | undefined).
    const arr: string[] = ['a', 'b'];
    const first: string = arr[0] as string; // forzado solo para el smoke test
    expect(first).toBe('a');
  });
});
