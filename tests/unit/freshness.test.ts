// ─── Tests: freshness (estado de caducidad, ordenación y plan de avisos) ─────
// Todos los casos fijan `nowMs` explícito: los tests no dependen de la hora
// real. nowMs = 2026-09-07 10:00 local (lunes), zona de tests = hora del host.

import type { AppSettings, Product } from '../../src/domain/types';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import {
  buildNotificationPlan,
  daysUntilExpiry,
  getExpiryStatus,
  sortProductsByExpiry,
  startOfLocalDay,
} from '../../src/domain/freshness';

const NOW = new Date(2026, 8, 7, 10, 0, 0, 0).getTime(); // 2026-09-07 10:00 local
const START_HOY = startOfLocalDay(NOW); // medianoche del 2026-09-07
const MS_DIA = 86_400_000;

/** Producto con expiresAt relativo al inicio de hoy: hoy + offsetDías. */
function productoConCaducidad(offsetDias: number, patch: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Leche',
    quantity: { value: 1 },
    unit: 'unit',
    addedAt: NOW - MS_DIA,
    expiresAt: START_HOY + offsetDias * MS_DIA,
    ...patch,
  };
}

function productoSinFecha(patch: Partial<Product> = {}): Product {
  return {
    id: 'p0',
    name: 'Sal',
    quantity: { value: 1 },
    unit: 'unit',
    addedAt: NOW - MS_DIA,
    ...patch,
  };
}

function settings(patch: Partial<AppSettings> = {}): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...patch };
}

// ─── getExpiryStatus / daysUntilExpiry ───────────────────────────────────────

describe('getExpiryStatus / daysUntilExpiry', () => {
  it('expired: caducado ayer (expiresAt < inicio de hoy)', () => {
    const p = productoConCaducidad(-1);
    expect(getExpiryStatus(p, settings(), NOW)).toBe('expired');
    expect(daysUntilExpiry(p, NOW)).toBe(-1);
  });

  it('expired: caducado hace una semana', () => {
    const p = productoConCaducidad(-7);
    expect(getExpiryStatus(p, settings(), NOW)).toBe('expired');
    expect(daysUntilExpiry(p, NOW)).toBe(-7);
  });

  it('soon: caduca hoy (0 días) y mañana (1 día) con warnDaysBefore=3', () => {
    expect(getExpiryStatus(productoConCaducidad(0), settings(), NOW)).toBe('soon');
    expect(getExpiryStatus(productoConCaducidad(1), settings(), NOW)).toBe('soon');
    expect(getExpiryStatus(productoConCaducidad(3), settings(), NOW)).toBe('soon');
  });

  it('ok: caduca en más de warnDaysBefore días', () => {
    expect(getExpiryStatus(productoConCaducidad(4), settings(), NOW)).toBe('ok');
    expect(getExpiryStatus(productoConCaducidad(30), settings(), NOW)).toBe('ok');
  });

  it('none: producto sin expiresAt', () => {
    const p = productoSinFecha();
    expect(getExpiryStatus(p, settings(), NOW)).toBe('none');
    expect(daysUntilExpiry(p, NOW)).toBeNull();
  });

  it('soon depende de warnDaysBefore (0 = solo caduca hoy avisa)', () => {
    const s = settings({ warnDaysBefore: 0 });
    expect(getExpiryStatus(productoConCaducidad(0), s, NOW)).toBe('soon');
    expect(getExpiryStatus(productoConCaducidad(1), s, NOW)).toBe('ok');
  });

  it('un expiresAt hoy a mediodía cuenta como 0 días (no se redondea al alza)', () => {
    const p = productoConCaducidad(0);
    const conHora = { ...p, expiresAt: START_HOY + 12 * 3_600_000 };
    expect(daysUntilExpiry(conHora, NOW)).toBe(0);
    expect(getExpiryStatus(conHora, settings(), NOW)).toBe('soon');
  });
});

// ─── sortProductsByExpiry ────────────────────────────────────────────────────

describe('sortProductsByExpiry', () => {
  it('ordena caducados primero (más antiguos primero), luego futuros, sin fecha al final', () => {
    const caducado = productoConCaducidad(-2, { id: 'caducado', name: 'Caducado' });
    const caducadoAyer = productoConCaducidad(-1, { id: 'caducado-ayer', name: 'Caducado ayer' });
    const manana = productoConCaducidad(1, { id: 'manana', name: 'Mañana' });
    const hoy = productoConCaducidad(0, { id: 'hoy', name: 'Hoy' });
    const lejos = productoConCaducidad(10, { id: 'lejos', name: 'Lejos' });
    const sinFecha = productoSinFecha({ id: 'sin-fecha', name: 'Sin fecha' });

    const orden = sortProductsByExpiry(
      [sinFecha, lejos, caducado, manana, hoy, caducadoAyer],
      NOW,
    );
    expect(orden.map((p) => p.id)).toEqual([
      'caducado', // −2 días: el más urgente
      'caducado-ayer', // −1 día
      'hoy', // 0
      'manana', // +1
      'lejos', // +10
      'sin-fecha', // sin fecha al final
    ]);
  });

  it('no muta el array de entrada y es estable con empates', () => {
    const a = productoConCaducidad(5, { id: 'a' });
    const b = productoConCaducidad(5, { id: 'b' });
    const entrada = [b, a];
    const salida = sortProductsByExpiry(entrada, NOW);
    expect(salida).not.toBe(entrada);
    expect(salida.map((p) => p.id)).toEqual(['b', 'a']); // orden original en empate
    expect(entrada.map((p) => p.id)).toEqual(['b', 'a']); // entrada intacta
  });
});

// ─── buildNotificationPlan ───────────────────────────────────────────────────

describe('buildNotificationPlan', () => {
  it("incluye caducado y soon; 'ok' solo si entra en ventana dentro del horizonte; 'none' nunca", () => {
    const plan = buildNotificationPlan(
      [
        productoConCaducidad(-1, { id: 'caducado' }),
        productoConCaducidad(2, { id: 'soon' }),
        productoConCaducidad(11, { id: 'ok' }), // entra en ventana en 8 días → fuera del horizonte de 7
        productoConCaducidad(6, { id: 'ok-en-horizonte' }), // entra en 3 días → incluido
        productoSinFecha({ id: 'none' }),
      ],
      settings({ notifyHour: 18, warnDaysBefore: 3 }),
      NOW,
    );
    expect(plan.map((e) => e.productId).sort()).toEqual([
      'caducado',
      'ok-en-horizonte',
      'soon',
    ]);
  });

  it('marca el type correctamente: expiring para soon, expired para caducados', () => {
    const plan = buildNotificationPlan(
      [productoConCaducidad(-3, { id: 'x' }), productoConCaducidad(1, { id: 'y' })],
      settings(),
      NOW,
    );
    const porId = new Map(plan.map((e) => [e.productId, e.type]));
    expect(porId.get('x')).toBe('expired');
    expect(porId.get('y')).toBe('expiring');
  });

  it('expirado con notifyHour aún no pasado: se agenda HOY a esa hora', () => {
    // NOW = 10:00; notifyHour = 18 → cita de hoy a las 18:00.
    const plan = buildNotificationPlan(
      [productoConCaducidad(-1, { id: 'caducado' })],
      settings({ notifyHour: 18 }),
      NOW,
    );
    expect(plan).toHaveLength(1);
    const cita = plan[0]!;
    const esperado = new Date(NOW);
    esperado.setHours(18, 0, 0, 0);
    expect(cita.scheduledAt).toBe(esperado.getTime());
    expect(cita.scheduledAt).toBeGreaterThanOrEqual(NOW); // nunca en pasado
    expect(cita.daysLeft).toBe(-1);
  });

  it('expirado con notifyHour ya pasado: se agenda MAÑANA a esa hora', () => {
    // NOW = 10:00; notifyHour = 9 → la cita de hoy ya pasó → mañana 09:00.
    const plan = buildNotificationPlan(
      [productoConCaducidad(-1, { id: 'caducado' })],
      settings({ notifyHour: 9 }),
      NOW,
    );
    const cita = plan[0]!;
    const esperado = new Date(NOW);
    esperado.setDate(esperado.getDate() + 1);
    esperado.setHours(9, 0, 0, 0);
    expect(cita.scheduledAt).toBe(esperado.getTime());
    expect(cita.scheduledAt).toBeGreaterThan(NOW);
  });

  it("'soon' que ENTRARÁ en ventana: se agenda el día que entra (caduca en warn+2 días)", () => {
    // warn=3, producto caduca en 5 días → daysLeft=5 hoy; entra en ventana
    // cuando queden 3 días, es decir, pasado mañana → cita el día que entra.
    const plan = buildNotificationPlan(
      [productoConCaducidad(5, { id: 'soon' })],
      settings({ warnDaysBefore: 3, notifyHour: 18 }),
      NOW,
    );
    const cita = plan[0]!;
    const esperado = new Date(NOW);
    esperado.setDate(esperado.getDate() + 2); // día que entra en ventana
    esperado.setHours(18, 0, 0, 0);
    expect(cita.scheduledAt).toBe(esperado.getTime());
    expect(cita.type).toBe('expiring');
    expect(cita.daysLeft).toBe(5);
  });

  it("'soon' ya en ventana (entró antes de hoy): se agenda el slot por defecto de HOY", () => {
    // warn=3, producto caduca en 2 días → ya en ventana desde ayer; la cita
    // del "día que entró" es pasada → cae al slot por defecto (hoy 18:00, la
    // hora aún no ha pasado a las 10:00).
    const plan = buildNotificationPlan(
      [productoConCaducidad(2, { id: 'soon' })],
      settings({ warnDaysBefore: 3, notifyHour: 18 }),
      NOW,
    );
    const cita = plan[0]!;
    const esperado = new Date(NOW);
    esperado.setHours(18, 0, 0, 0);
    expect(cita.scheduledAt).toBe(esperado.getTime());
    expect(cita.scheduledAt).toBeGreaterThanOrEqual(NOW); // nunca en pasado
    expect(cita.type).toBe('expiring');
    expect(cita.daysLeft).toBe(2);
  });

  it("'soon' que ya está en ventana y la hora pasó: se agenda mañana", () => {
    // Producto caduca mañana (1 día ≤ 3): en ventana desde hace 2 días; la
    // cita de la hora de aviso de hoy (9:00) ya pasó → mañana 9:00.
    const plan = buildNotificationPlan(
      [productoConCaducidad(1, { id: 'soon' })],
      settings({ warnDaysBefore: 3, notifyHour: 9 }),
      NOW,
    );
    const cita = plan[0]!;
    const esperado = new Date(NOW);
    esperado.setDate(esperado.getDate() + 1);
    esperado.setHours(9, 0, 0, 0);
    expect(cita.scheduledAt).toBe(esperado.getTime());
    expect(cita.scheduledAt).toBeGreaterThan(NOW);
  });

  it("no duplica productos ya notificados hoy (notifiedToday)", () => {
    const caducado = productoConCaducidad(-1, { id: 'caducado' });
    const soon = productoConCaducidad(2, { id: 'soon' });
    const plan = buildNotificationPlan(
      [caducado, soon],
      settings(),
      NOW,
      ['caducado'],
    );
    expect(plan.map((e) => e.productId)).toEqual(['soon']);
  });

  it('genera un máximo de una entrada por producto', () => {
    const plan = buildNotificationPlan(
      [
        productoConCaducidad(-1, { id: 'x' }),
        productoConCaducidad(0, { id: 'x' }), // mismo id, distinta fecha
      ],
      settings(),
      NOW,
    );
    expect(plan.filter((e) => e.productId === 'x')).toHaveLength(1);
  });

  it('incluye el nombre del producto y ningún scheduledAt en pasado', () => {
    const plan = buildNotificationPlan(
      [
        productoConCaducidad(-5, { id: 'a', name: 'Queso' }),
        productoConCaducidad(3, { id: 'b', name: 'Jamón' }),
      ],
      settings({ notifyHour: 9 }),
      NOW,
    );
    for (const entrada of plan) {
      expect(entrada.productName.length).toBeGreaterThan(0);
      expect(entrada.scheduledAt).toBeGreaterThan(NOW);
    }
    expect(plan.find((e) => e.productId === 'a')?.productName).toBe('Queso');
  });
});
