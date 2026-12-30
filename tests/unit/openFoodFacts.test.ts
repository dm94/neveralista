import {fetchProductByEan, OFF_BASE_URL, type FetchLike} from '../../src/services/openFoodFacts';
function fakeFetch(
  responder: () =>
    | {
        ok: boolean;
        status: number;
        text: string;
      }
    | Promise<never>,
): FetchLike & {
  calls: readonly string[];
} {
  const calls: string[] = [];
  const fn = (async (input: string) => {
    calls.push(input);
    const r = await responder();
    return {
      ok: r.ok,
      status: r.status,
      text: () => Promise.resolve(r.text),
    };
  }) as unknown as FetchLike & {
    calls: readonly string[];
  };
  Object.defineProperty(fn, 'calls', {
    value: calls,
  });
  return fn;
}
const PRODUCTO_OK = {
  status: 1,
  product: {
    product_name: 'Yogur natural',
    brands: 'Lidl',
    quantity: '500 g',
    categories_tags: ['dairy', 'yogurts'],
  },
};
describe('fetchProductByEan', () => {
  it('200 con producto → found:true y campos mapeados', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify(PRODUCTO_OK),
    }));
    const r = await fetchProductByEan('4006381333931', {
      fetchImpl,
    });
    expect(r).toEqual({
      found: true,
      name: 'Yogur natural',
      brand: 'Lidl',
      quantityText: '500 g',
      category: 'dairy, yogurts',
    });
    expect(fetchImpl.calls[0]).toBe(`${OFF_BASE_URL}/api/v2/product/4006381333931.json`);
  });
  it('200 con status 0 (no encontrado) → found:false, sin lanzar', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify({
        status: 0,
        status_verbose: 'product not found',
      }),
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('404 → found:false, sin lanzar', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: false,
      status: 404,
      text: 'not found',
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('500 → found:false, sin lanzar', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: false,
      status: 500,
      text: 'oops',
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('JSON roto → found:false, sin lanzar', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: '{{no-soy-json',
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('error de red / timeout (fetch rechaza) → found:false, sin lanzar', async () => {
    const fetchImpl = fakeFetch((): Promise<never> => Promise.reject(new Error('timeout')));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('producto sin nombre → found:false (no sirve para rellenar)', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify({
        status: 1,
        product: {
          brands: 'Sin nombre',
        },
      }),
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('respuesta no-objeto (array/numero) → found:false', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: '"hola"',
    }));
    await expect(
      fetchProductByEan('4006381333931', {
        fetchImpl,
      }),
    ).resolves.toEqual({
      found: false,
    });
  });
  it('nace con opcionales ausentes cuando OFF no los trae', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify({
        status: 1,
        product: {
          product_name: 'Pan de molde',
        },
      }),
    }));
    const r = await fetchProductByEan('4006381333931', {
      fetchImpl,
    });
    expect(r.found).toBe(true);
    expect(r.brand).toBeUndefined();
    expect(r.quantityText).toBeUndefined();
    expect(r.category).toBeUndefined();
  });
  it('acepta baseUrl inyectado (self-hosted OFF)', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify(PRODUCTO_OK),
    }));
    await fetchProductByEan('4006381333931', {
      fetchImpl,
      baseUrl: 'http://localhost:9999',
    });
    expect(fetchImpl.calls[0]).toContain('http://localhost:9999/api/v2/product/');
  });
  it('campos con espacios se recortan y vacíos se descartan', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify({
        status: 1,
        product: {
          product_name: '  Aquarius  ',
          brands: '   ',
        },
      }),
    }));
    const r = await fetchProductByEan('4006381333931', {
      fetchImpl,
    });
    expect(r.name).toBe('Aquarius');
    expect(r.brand).toBeUndefined();
  });
});
