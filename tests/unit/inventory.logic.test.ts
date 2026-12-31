import type {AppSettings, Product} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import type {ProductRepository} from '../../src/data/repositories/types';
import {
  buildInventoryRows,
  formatQuantity,
  consumeProduct,
  parseConsumption,
  remainingQuantity,
  restoreProduct,
  removeProduct,
  statusAccent,
  statusEmoji,
} from '../../src/ui/screens/inventory.logic';
import {
  createInMemoryStore,
  createProductRepository,
} from '../../src/data/repositories/InMemoryRepository';
const NOW = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
const START_HOY = new Date(2026, 8, 7, 0, 0, 0, 0).getTime();
const MS_DIA = 86_400_000;
function producto(offsetDias: number | null, patch: Partial<Product> = {}): Product {
  return {
    id: patch.id ?? `p${Math.random().toString(36).slice(2, 8)}`,
    name: 'Leche',
    quantity: {
      value: 1,
    },
    unit: 'unit',
    addedAt: NOW - MS_DIA,
    ...(offsetDias !== null && {
      expiresAt: START_HOY + offsetDias * MS_DIA,
    }),
    ...patch,
  };
}
function settings(patch: Partial<AppSettings> = {}): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    ...patch,
  };
}
function mockProductRepo(): ProductRepository & {
  saved: Product[];
  removed: string[];
} {
  const saved: Product[] = [];
  const removed: string[] = [];
  return {
    list: jest.fn(async () => []),
    getById: jest.fn(async () => null),
    save: jest.fn(async (p: Product) => {
      saved.push(p);
    }),
    remove: jest.fn(async (id: string) => {
      removed.push(id);
    }),
    saved,
    removed,
  };
}
describe('statusEmoji / statusAccent / formatQuantity', () => {
  it('emoji por estado: 🟢 ok · 🟡 soon · 🔴 expired · ⚪ none', () => {
    expect(statusEmoji('ok')).toBe('🟢');
    expect(statusEmoji('soon')).toBe('🟡');
    expect(statusEmoji('expired')).toBe('🔴');
    expect(statusEmoji('none')).toBe('⚪');
  });
  it('acento por estado: ok→primary, soon→accent, expired→danger, none→none', () => {
    expect(statusAccent('ok')).toBe('primary');
    expect(statusAccent('soon')).toBe('accent');
    expect(statusAccent('expired')).toBe('danger');
    expect(statusAccent('none')).toBe('none');
  });
  it('formatQuantity: número compacto + unidad', () => {
    expect(formatQuantity(1, 'unit')).toBe('1 unidad');
    expect(formatQuantity(2.5, 'kg')).toBe('2.5 kg');
    expect(formatQuantity(500, 'g')).toBe('500 g');
    expect(formatQuantity(0.999999, 'l')).toBe('1 l');
  });
});
describe('buildInventoryRows', () => {
  it('ordena: caducados primero, luego soon, ok, y sin fecha al final', () => {
    const filas = buildInventoryRows(
      [
        producto(10, {
          id: 'ok',
          name: 'Arroz',
        }),
        producto(1, {
          id: 'soon',
          name: 'Yogur',
        }),
        producto(-2, {
          id: 'expired',
          name: 'Pescado',
        }),
        producto(null, {
          id: 'none',
          name: 'Sal',
        }),
      ],
      settings({
        warnDaysBefore: 3,
      }),
      NOW,
    );
    expect(filas.map(f => f.product.id)).toEqual(['expired', 'soon', 'ok', 'none']);
  });
  it('cada fila lleva estado, emoji, acento, etiqueta y cantidad', () => {
    const filas = buildInventoryRows(
      [
        producto(-1, {
          id: 'x',
          name: 'Pescado',
          quantity: {
            value: 2,
          },
          unit: 'kg',
        }),
      ],
      settings(),
      NOW,
    );
    const fila = filas[0]!;
    expect(fila.expiryStatus).toBe('expired');
    expect(fila.emoji).toBe('🔴');
    expect(fila.accent).toBe('danger');
    expect(fila.expiryText).toBe('Caducado hace 1d');
    expect(fila.quantityText).toBe('2 kg');
  });
  it('etiquetas de caducidad: hoy, en N días y sin fecha', () => {
    const filas = buildInventoryRows(
      [
        producto(0, {
          id: 'hoy',
          name: 'H',
        }),
        producto(3, {
          id: 'tres',
          name: 'T',
        }),
        producto(null, {
          id: 'sin',
          name: 'S',
        }),
      ],
      settings({
        warnDaysBefore: 3,
      }),
      NOW,
    );
    const porId = new Map(filas.map(f => [f.product.id, f.expiryText]));
    expect(porId.get('hoy')).toBe('Caduca hoy');
    expect(porId.get('tres')).toBe('Caduca en 3d');
    expect(porId.get('sin')).toBe('Sin fecha');
  });
  it('no muta el array de entrada', () => {
    const entrada = [
      producto(1, {
        id: 'a',
      }),
      producto(-1, {
        id: 'b',
      }),
    ];
    buildInventoryRows(entrada, settings(), NOW);
    expect(entrada.map(p => p.id)).toEqual(['a', 'b']);
  });
});
describe('consumeProduct', () => {
  it('restores a full dated product after partial consumption, depletion or deletion', async () => {
    const productRepository = createProductRepository(createInMemoryStore());
    const deps = {productRepository};
    const p = producto(2, {
      unit: 'g',
      quantity: {value: 500},
      notes: 'original',
      location: 'pantry',
    });
    await productRepository.save(p);
    await consumeProduct(p, deps, 150);
    expect(await productRepository.getById(p.id)).toEqual({...p, quantity: {value: 350}});
    await restoreProduct(p, deps);
    expect(await productRepository.getById(p.id)).toEqual(p);
    await consumeProduct(p, deps, 500);
    expect(await productRepository.getById(p.id)).toBeNull();
    await restoreProduct(p, deps);
    expect(await productRepository.getById(p.id)).toEqual(p);
    await removeProduct(p, deps);
    await restoreProduct(p, deps);
    expect(await productRepository.getById(p.id)).toEqual(p);
  });
  it('accepts both decimal separators without floating point residue', () => {
    expect(remainingQuantity(0.3, parseConsumption('0,1'))).toBe(0.2);
    expect(remainingQuantity(1, parseConsumption('.25'))).toBe(0.75);
  });
  it.each(['', '-1', '1,2.3', '0', '1e2', 'NaN', '501'])('rejects %s', async text => {
    const repo = mockProductRepo();
    await expect(
      consumeProduct(
        producto(null, {quantity: {value: 500}}),
        {productRepository: repo},
        parseConsumption(text),
      ),
    ).rejects.toThrow(RangeError);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });
  it('con value > 1: guarda con value − 1 y NO elimina', async () => {
    const repo = mockProductRepo();
    const p = producto(null, {
      id: 'p1',
      quantity: {
        value: 3,
      },
    });
    await consumeProduct(p, {
      productRepository: repo,
    });
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.saved[0]).toEqual({
      ...p,
      quantity: {
        value: 2,
      },
    });
    expect(repo.removed).toEqual([]);
  });
  it('con value = 1: elimina el producto (se agotó) y NO guarda', async () => {
    const repo = mockProductRepo();
    const p = producto(null, {
      id: 'p1',
      quantity: {
        value: 1,
      },
    });
    await consumeProduct(p, {
      productRepository: repo,
    });
    expect(repo.remove).toHaveBeenCalledWith('p1');
    expect(repo.removed).toEqual(['p1']);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
describe('removeProduct', () => {
  it('elimina por id exacto', async () => {
    const repo = mockProductRepo();
    await removeProduct(
      producto(null, {
        id: 'p2',
      }),
      {
        productRepository: repo,
      },
    );
    expect(repo.remove).toHaveBeenCalledTimes(1);
    expect(repo.removed).toEqual(['p2']);
  });
});
