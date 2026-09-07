// ─── Tests: notifications (sync del plan, dedupe y banner de apertura) ───────
// Cubre: clave de día UTC, dedupe por día (no repetir avisos el mismo día),
// limpieza de `notifiedToday` al cambiar de día, `dueNow` con urgencias reales
// (caducados + por-caducar), banner más urgente primero, `openAppSync` con
// repos mock (validando load/save exactos y degradación ante errores).

import type { AppSettings, Product } from '../../src/domain/types';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import type { NotificationState } from '../../src/data/repositories/notificationStateRepository';
import {
  bannerMessage,
  openAppSync,
  pickBannerEntry,
  syncNotificationState,
  utcDayKey,
} from '../../src/services/notifications';
import type { NotificationStateRepository } from '../../src/data/repositories/repositoryFactory';

const MS_DIA = 86_400_000;
// 2026-09-07 10:00 UTC (lunes). Clave de día: '2026-09-07'.
const NOW = Date.UTC(2026, 8, 7, 10, 0, 0, 0);
const START_HOY = Date.UTC(2026, 8, 7, 0, 0, 0, 0);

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

function estadoPrevio(patch: Partial<NotificationState> = {}): NotificationState {
  return { notifiedToday: [], day: '', ...patch };
}

function mockRepo() {
  const calls: { loaded: number; saved: NotificationState[]; failLoad?: boolean } = {
    loaded: 0,
    saved: [],
  };
  return {
    calls,
    repo: {
      load: jest.fn(async () => {
        calls.loaded += 1;
        if (calls.failLoad) throw new Error('storage roto');
        return estadoPrevio();
      }),
      save: jest.fn(async (s: NotificationState) => {
        calls.saved.push(s);
      }),
    } as NotificationStateRepository,
  };
}

// ─── utcDayKey ───────────────────────────────────────────────────────────────

describe('utcDayKey', () => {
  it('clave UTC YYYY-MM-DD estable', () => {
    expect(utcDayKey(NOW)).toBe('2026-09-07');
    expect(utcDayKey(Date.UTC(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('cambia al cambiar el día natural', () => {
    expect(utcDayKey(NOW + MS_DIA)).toBe('2026-09-08');
  });
});

// ─── syncNotificationState ───────────────────────────────────────────────────

describe('syncNotificationState', () => {
  it('dueNow: incluye caducados y por-caducar, excluye ok y sin fecha', () => {
    const { dueNow } = syncNotificationState(
      estadoPrevio(),
      [
        producto(-1, { id: 'caducado', name: 'Pescado' }),
        producto(1, { id: 'soon', name: 'Yogur' }),
        producto(10, { id: 'ok', name: 'Arroz' }),
        producto(null, { id: 'none', name: 'Sal' }),
      ],
      settings({ warnDaysBefore: 3 }),
      NOW,
    );
    expect(dueNow.map((e) => e.productId).sort()).toEqual(['caducado', 'soon']);
  });

  it('dueNow: tipo expired para caducados y expiring para por-caducar', () => {
    const { dueNow } = syncNotificationState(
      estadoPrevio(),
      [producto(-1, { id: 'c' }), producto(2, { id: 's' })],
      settings(),
      NOW,
    );
    const porId = new Map(dueNow.map((e) => [e.productId, e.type]));
    expect(porId.get('c')).toBe('expired');
    expect(porId.get('s')).toBe('expiring');
  });

  it('dedupe: un producto ya notificado hoy no vuelve a aparecer', () => {
    const { dueNow } = syncNotificationState(
      estadoPrevio({ notifiedToday: ['caducado'], day: utcDayKey(NOW) }),
      [producto(-1, { id: 'caducado' }), producto(1, { id: 'nuevo' })],
      settings(),
      NOW,
    );
    expect(dueNow.map((e) => e.productId)).toEqual(['nuevo']);
  });

  it('cambio de día: limpia notifiedToday y vuelve a avisar', () => {
    const ayer = utcDayKey(NOW - MS_DIA);
    const { dueNow } = syncNotificationState(
      estadoPrevio({ notifiedToday: ['caducado'], day: ayer }),
      [producto(-1, { id: 'caducado' })],
      settings(),
      NOW,
    );
    expect(dueNow.map((e) => e.productId)).toEqual(['caducado']);
  });

  it('estado resultante: marca notificados y guarda el día de hoy', () => {
    const { state } = syncNotificationState(
      estadoPrevio(),
      [producto(-1, { id: 'c1' }), producto(-2, { id: 'c2' })],
      settings(),
      NOW,
    );
    expect(state.day).toBe('2026-09-07');
    expect([...state.notifiedToday].sort()).toEqual(['c1', 'c2']);
    expect(state.lastSyncAt).toBe(NOW);
  });

  it('sin avisos: estado con día actualizado y notifiedToday intacto', () => {
    const { state, dueNow } = syncNotificationState(
      estadoPrevio({ notifiedToday: ['otro'], day: utcDayKey(NOW) }),
      [producto(30, { id: 'ok' })],
      settings(),
      NOW,
    );
    expect(dueNow).toEqual([]);
    expect(state.notifiedToday).toEqual(['otro']);
    expect(state.day).toBe('2026-09-07');
  });

  it('plan: los slots de scheduling son siempre futuros (nada en pasado)', () => {
    const { plan } = syncNotificationState(
      estadoPrevio(),
      [producto(-1, { id: 'c' }), producto(2, { id: 's' })],
      settings(),
      NOW,
    );
    expect(plan.length).toBeGreaterThan(0);
    for (const entry of plan) {
      expect(entry.scheduledAt).toBeGreaterThan(NOW);
    }
  });
});

// ─── pickBannerEntry / bannerMessage ─────────────────────────────────────────

describe('pickBannerEntry', () => {
  it('vacío → null', () => {
    expect(pickBannerEntry([])).toBeNull();
  });

  it('caducado gana a por-caducar aunque tenga más días', () => {
    const banner = pickBannerEntry([
      {
        productId: 's',
        productName: 'Yogur',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 1,
      },
      {
        productId: 'c',
        productName: 'Pescado',
        type: 'expired',
        scheduledAt: NOW,
        daysLeft: -3,
      },
    ]);
    expect(banner?.productId).toBe('c');
  });

  it('a igualdad de tipo, gana el menos días restantes', () => {
    const banner = pickBannerEntry([
      {
        productId: 's3',
        productName: 'A',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 3,
      },
      {
        productId: 's1',
        productName: 'B',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 1,
      },
    ]);
    expect(banner?.productId).toBe('s1');
  });
});

describe('bannerMessage', () => {
  it('mensajes en español con emoji por tipo', () => {
    expect(
      bannerMessage({
        productId: 'c',
        productName: 'Pescado',
        type: 'expired',
        scheduledAt: NOW,
        daysLeft: -1,
      }),
    ).toBe('⚠️ Pescado ya ha caducado');
    expect(
      bannerMessage({
        productId: 'h',
        productName: 'Yogur',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 0,
      }),
    ).toBe('⚠️ Yogur caduca hoy');
    expect(
      bannerMessage({
        productId: 's',
        productName: 'Yogur',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 2,
      }),
    ).toBe('🟡 Yogur caduca en 2 días');
    expect(
      bannerMessage({
        productId: 's1',
        productName: 'Leche',
        type: 'expiring',
        scheduledAt: NOW,
        daysLeft: 1,
      }),
    ).toBe('🟡 Leche caduca en 1 día');
  });
});

// ─── openAppSync ─────────────────────────────────────────────────────────────

describe('openAppSync', () => {
  it('carga estado, guarda el nuevo y devuelve el banner más urgente', async () => {
    const { repo, calls } = mockRepo();
    const banner = await openAppSync(
      [producto(-2, { id: 'c', name: 'Pescado' }), producto(1, { id: 's', name: 'Yogur' })],
      settings(),
      { notificationStateRepository: repo, nowMs: NOW },
    );
    expect(calls.loaded).toBe(1);
    expect(calls.saved).toHaveLength(1);
    expect(banner?.productId).toBe('c'); // caducado antes que por-caducar
    expect(banner?.productName).toBe('Pescado');
  });

  it('sin urgencias: guarda estado (día) y devuelve null', async () => {
    const { repo, calls } = mockRepo();
    const banner = await openAppSync(
      [producto(30, { id: 'ok' })],
      settings(),
      { notificationStateRepository: repo, nowMs: NOW },
    );
    expect(banner).toBeNull();
    expect(calls.saved).toHaveLength(1);
    expect(calls.saved[0]?.day).toBe('2026-09-07');
  });

  it('error de storage: degrada a null sin lanzar', async () => {
    const { repo, calls } = mockRepo();
    calls.failLoad = true;
    await expect(
      openAppSync([producto(-1, { id: 'c' })], settings(), {
        notificationStateRepository: repo,
        nowMs: NOW,
      }),
    ).resolves.toBeNull();
  });
});
