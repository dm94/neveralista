import {normalizeScannedCode} from '../../src/ui/screens/scanBarcode.logic';
describe('normalizeScannedCode', () => {
  it('acepta un EAN-13 válido tal cual', () => {
    expect(normalizeScannedCode('4006381333931')).toBe('4006381333931');
  });
  it('limpia separadores y espacios del crudo del lector', () => {
    expect(normalizeScannedCode(' 8412345678905 ')).toBe('8412345678905');
    expect(normalizeScannedCode('8412345-6789-05')).toBe('8412345678905');
  });
  it('convierte UPC-A (12 dígitos) a EAN-13 prefijando 0', () => {
    expect(normalizeScannedCode('036000291452')).toBe('0036000291452');
  });
  it('convierte EAN-8 (8 dígitos) a EAN-13 con padding de 5 ceros', () => {
    expect(normalizeScannedCode('96385074')).toBe('0000096385074');
  });
  it('rechaza EAN-13 con checksum inválido', () => {
    expect(normalizeScannedCode('4006381333932')).toBeNull();
  });
  it('rechaza longitudes no soportadas', () => {
    expect(normalizeScannedCode('1234567890')).toBeNull();
    expect(normalizeScannedCode('12345678901234')).toBeNull();
    expect(normalizeScannedCode('')).toBeNull();
  });
  it('rechaza QR/URLs/basura aunque contengan dígitos', () => {
    expect(normalizeScannedCode('https://example.com/product/123')).toBeNull();
    expect(normalizeScannedCode('HELLO-12345678')).toBeNull();
  });
});
