// ─── Tests: checksum y formato EAN-13 ────────────────────────────────────────
// Casos válidos reales: 4006381333931 (Stabilo), 1234567890128 (ejemplo GS1),
// 9780201379624 (ISBN-13, mismo algoritmo).

import { validateEan, EAN_LENGTH } from '../../src/domain/validation';

describe('validateEan (EAN-13)', () => {
  it('acepta un EAN-13 válido con checksum correcto', () => {
    expect(validateEan('4006381333931').valid).toBe(true);
    expect(validateEan('4006381333931').issues).toHaveLength(0);
  });

  it('acepta otros EAN-13 válidos conocidos', () => {
    expect(validateEan('1234567890128').valid).toBe(true);
    expect(validateEan('9780201379624').valid).toBe(true);
    expect(validateEan('8412345678905').valid).toBe(true);
  });

  it('rechaza un EAN con dígito de control incorrecto', () => {
    const resultado = validateEan('4006381333930'); // último dígito cambiado
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('EAN_CHECKSUM_INVALID');
  });

  it('rechaza un EAN con formato inválido (longitud incorrecta)', () => {
    expect(validateEan('400638133393').valid).toBe(false); // 12 dígitos
    expect(validateEan('40063813339311').valid).toBe(false); // 14 dígitos
    const resultado = validateEan('400638133393');
    expect(resultado.issues[0]?.code).toBe('EAN_FORMAT_INVALID');
  });

  it('rechaza un EAN con caracteres no numéricos', () => {
    const resultado = validateEan('40063813339xa');
    expect(resultado.valid).toBe(false);
    expect(resultado.issues[0]?.code).toBe('EAN_FORMAT_INVALID');
  });

  it('rechaza cadenas vacías y valores no string', () => {
    expect(validateEan('').valid).toBe(false);
    // @ts-expect-error comprobamos el comportamiento en runtime con basura
    expect(validateEan(null).valid).toBe(false);
    // @ts-expect-error comprobamos el comportamiento en runtime con basura
    expect(validateEan(undefined).valid).toBe(false);
    // @ts-expect-error comprobamos el comportamiento en runtime con basura
    expect(validateEan(1234567890128).valid).toBe(false);
  });

  it('calcula el dígito de control con los pesos 1/3 reales', () => {
    // Base «400638133393» → suma ponderada 89 → dígito de control 1.
    // Base «841234567890» → suma ponderada 105 → dígito de control 5.
    expect(validateEan(`400638133393${1}`).valid).toBe(true);
    expect(validateEan(`841234567890${5}`).valid).toBe(true);
    // El mismo base con otro dígito de control no pasa el checksum.
    expect(validateEan('8412345678904').valid).toBe(false);
  });

  it('exporta la longitud esperada de 13 dígitos', () => {
    expect(EAN_LENGTH).toBe(13);
  });
});
