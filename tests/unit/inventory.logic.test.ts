// ─── Tests: inventory.logic (filas, consumir, quitar) ────────────────────────
// Lógica pura de la pantalla de Inventario: filas derivadas (estado, emoji,
// acento, etiqueta) y acciones con repositorio MOCKEADO (llamadas exactas).

import type { AppSettings, Product } from '../../src/domain/types';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import type { ProductRepository } from '../../src/data/repositories/types';
import {
  buildInventoryRows,
  consumeProduct,
  formatQuantity,
  removeProduct,
  statusAccent,
  statusEmoji,
} from '../../src/ui/screens/inventory.logic';

const NOW = new Date(2026, 8, 7, 10, 0, 0, 0).getTime(); // 2026-09-07 10:00 local
const START_HOY = new Date(2026, 8, 7, 0, 0, 0, 0).getTime();
const MS_DIA = 86_400_000;

function producto(
  offsetDias: number | null,
  patch: Partial<Product> = {},
): Product {
  return {
    id: patch.id ?? `p${Math.random().toString(36).slice(2, 8)}`,
    name: 'Leche',
    quantity: { value: 1 },
    unit: 'unit',
    addedAt: NOW - MS_DIA,
    ...(offsetDias !== null && { expiresAt: START_HOY + offsetDias * MS_DIA }),
    ...patch,
  };
}

function settings(patch: Partial<AppSettings> = {}): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...patch };
}

/** Repositorio de productos con mocks de jest y registro de llamadas. */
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

// ─── statusEmoji / statusAccent / formatQuantity ─────────────────────────────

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
    expect(formatQuantity(1, 'unit')).toBe('1 unit');
    expect(formatQuantity(2.5, 'kg')).toBe('2.5 kg');
    expect(formatQuantity(500, 'g')).toBe('500 g');
    expect(formatQuantity(0.999999, 'l')).toBe('1 l');
  });
});

// ─── buildInventoryRows ──────────────────────────────────────────────────────

describe('buildInventoryRows', () => {
  it('ordena: caducados primero, luego soon, ok, y sin fecha al final', () => {
    const filas = buildInventoryRows(
      [
        producto(10, { id: 'ok', name: 'Arroz' }),
        producto(1, { id: 'soon', name: 'Yogur' }),
        producto(-2, { id: 'expired', name: 'Pescado' }),
        producto(null, { id: 'none', name: 'Sal' }),
      ],
      settings({ warnDaysBefore: 3 }),
      NOW,
    );
    expect(filas.map((f) => f.product.id)).toEqual([
      'expired',
      'soon',
      'ok',
      'none',
    ]);
  });

  it('cada fila lleva estado, emoji, acento, etiqueta y cantidad', () => {
    const filas = buildInventoryRows(
      [producto(-1, { id: 'x', name: 'Pescado', quantity: { value: 2 }, unit: 'kg' })],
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
        producto(0, { id: 'hoy', name: 'H' }),
        producto(3, { id: 'tres', name: 'T' }),
        producto(null, { id: 'sin', name: 'S' }),
      ],
      settings({ warnDaysBefore: 3 }),
      NOW,
    );
    const porId = new Map(filas.map((f) => [f.product.id, f.expiryText]));
    expect(porId.get('hoy')).toBe('Caduca hoy');
    expect(porId.get('tres')).toBe('Caduca en 3d');
    expect(porId.get('sin')).toBe('Sin fecha');
  });

  it('no muta el array de entrada', () => {
    const entrada = [producto(1, { id: 'a' }), producto(-1, { id: 'b' })];
    buildInventoryRows(entrada, settings(), NOW);
    expect(entrada.map((p) => p.id)).toEqual(['a', 'b']);
  });
});

// ─── consumeProduct / removeProduct ──────────────────────────────────────────

describe('consumeProduct', () => {
  it('con value > 1: guarda con value − 1 y NO elimina', async () => {
    const repo = mockProductRepo();
    const p = producto(null, { id: 'p1', quantity: { value: 3 } });
    await consumeProduct(p, { productRepository: repo });
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.saved[0]).toEqual({ ...p, quantity: { value: 2 } });
    expect(repo.removed).toEqual([]);
  });

  it('con value = 1: elimina el producto (se agotó) y NO guarda', async () => {
    const repo = mockProductRepo();
    const p = producto(null, { id: 'p1', quantity: { value: 1 } });
    await consumeProduct(p, { productRepository: repo });
    expect(repo.remove).toHaveBeenCalledWith('p1');
    expect(repo.removed).toEqual(['p1']);
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('removeProduct', () => {
  it('elimina por id exacto', async () => {
    const repo = mockProductRepo();
    await removeProduct(producto(null, { id: 'p2' }), {
      productRepository: repo,
    });
    expect(repo.remove).toHaveBeenCalledTimes(1);
    expect(repo.removed).toEqual(['p2']);
  });
});
