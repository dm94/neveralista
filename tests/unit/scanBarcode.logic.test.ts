// ─── Tests: scanBarcode.logic (normalización del crudo del lector) ──────────
// El lector de la cámara entrega strings crudos (EAN-13, UPC-A de 12,
// EAN-8 de 8, o basura tipo QR/URL). `normalizeScannedCode` debe devolver
// SIEMPRE un EAN-13 con checksum válido o null — nunca basura al formulario.

import { normalizeScannedCode } from '../../src/ui/screens/scanBarcode.logic';

describe('normalizeScannedCode', () => {
  it('acepta un EAN-13 válido tal cual', () => {
    // 4006381333931: checksum EAN-13 verificado.
    expect(normalizeScannedCode('4006381333931')).toBe('4006381333931');
  });

  it('limpia separadores y espacios del crudo del lector', () => {
    expect(normalizeScannedCode(' 8412345678905 ')).toBe('8412345678905');
    expect(normalizeScannedCode('8412345-6789-05')).toBe('8412345678905');
  });

  it('convierte UPC-A (12 dígitos) a EAN-13 prefijando 0', () => {
    // 036000291452: UPC-A válido; equivalente EAN-13 = 0036000291452.
    expect(normalizeScannedCode('036000291452')).toBe('0036000291452');
  });

  it('convierte EAN-8 (8 dígitos) a EAN-13 con padding de 5 ceros', () => {
    // 96385074: EAN-8 válido; equivalente EAN-13 = 0000096385074.
    expect(normalizeScannedCode('96385074')).toBe('0000096385074');
  });

  it('rechaza EAN-13 con checksum inválido', () => {
    // Último dígito alterado del EAN válido 4006381333931.
    expect(normalizeScannedCode('4006381333932')).toBeNull();
  });

  it('rechaza longitudes no soportadas', () => {
    expect(normalizeScannedCode('1234567890')).toBeNull(); // 10 dígitos
    expect(normalizeScannedCode('12345678901234')).toBeNull(); // 14 dígitos
    expect(normalizeScannedCode('')).toBeNull();
  });

  it('rechaza QR/URLs/basura aunque contengan dígitos', () => {
    // Los dígitos extraídos (123) no tienen longitud de GTIN conocido.
    expect(normalizeScannedCode('https://example.com/product/123')).toBeNull();
    // 8 dígitos pero checksum inválido: basura, no EAN-8.
    expect(normalizeScannedCode('HELLO-12345678')).toBeNull();
  });
});
