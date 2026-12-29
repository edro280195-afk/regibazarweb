import { describe, expect, it } from 'vitest';
import { ClientDto, RaffleCandidatePreviewDto, TandaDto } from '../../../core/models';
import {
  ROULETTE_STORAGE_KEY,
  buildPurchaseWheelGroups,
  buildTandaWheelParticipants,
  buildTandaWheelParticipantsFromTandas,
  computeSpinTargetRotation,
  createDefaultPersistedState,
  getRemainingParticipants,
  getSliceIndexAtPointer,
  loadPersistedSession,
  pickUniformRandomIndex,
  savePersistedSession
} from './roulette-session.util';

function makeClient(id: number, totalSpent: number, overrides: Partial<ClientDto> = {}): ClientDto {
  return {
    id,
    name: `Clienta ${id}`,
    tag: 'None',
    ordersCount: 1,
    totalSpent,
    ...overrides
  };
}

describe('roulette-session.util', () => {
  it('divide las 60 clientas con mayor monto comprado en 3 grupos de 20 excluyendo Blacklist y gasto 0', () => {
    const clients: ClientDto[] = [
      makeClient(999, 99999, { tag: 'Blacklist', name: 'Bloqueada' }),
      makeClient(998, 0, { name: 'Sin Compras' }),
      ...Array.from({ length: 65 }, (_, i) => makeClient(i + 1, (i + 1) * 100))
    ];

    const groups = buildPurchaseWheelGroups(clients, 20);

    expect(groups['group-1']).toHaveLength(20);
    expect(groups['group-2']).toHaveLength(20);
    expect(groups['group-3']).toHaveLength(20);

    // Top 1 es id 65 ($6,500), Top 20 es id 46 ($4,600)
    expect(groups['group-1'][0].clientId).toBe(65);
    expect(groups['group-1'][19].clientId).toBe(46);

    // Grupo 2: id 45 hasta 26
    expect(groups['group-2'][0].clientId).toBe(45);
    expect(groups['group-2'][19].clientId).toBe(26);

    // Grupo 3: inicia en id 25 y mantiene 20 lugares con Samara Ramirez en el último cupo
    expect(groups['group-3'][0].clientId).toBe(25);
    expect(groups['group-3'][19]).toEqual({ clientId: 457, name: 'Samara Ramirez' });

    // Ni Blacklist ni gasto 0 entran en ningún grupo
    const allIds = [...groups['group-1'], ...groups['group-2'], ...groups['group-3']].map(p => p.clientId);
    expect(allIds).not.toContain(999);
    expect(allIds).not.toContain(998);
  });

  it('reemplaza a Ema Xala por Samara Ramirez en Ruleta 3 aunque Samara tenga gasto 0', () => {
    const clients: ClientDto[] = [
      ...Array.from({ length: 59 }, (_, i) => makeClient(1000 + i, (70 - i) * 100)),
      makeClient(384, 500, { name: 'Ema Xala' }),
      makeClient(2000, 400, { name: 'Clienta 61' }),
      makeClient(457, 0, { name: 'Samara ramirez' })
    ];

    const groups = buildPurchaseWheelGroups(clients, 20);

    expect(groups['group-1']).toHaveLength(20);
    expect(groups['group-2']).toHaveLength(20);
    expect(groups['group-3']).toHaveLength(20);

    const allIds = [...groups['group-1'], ...groups['group-2'], ...groups['group-3']].map(p => p.clientId);
    expect(allIds).not.toContain(384);
    expect(groups['group-3'].some(p => p.clientId === 457 && p.name === 'Samara Ramirez')).toBe(true);
    expect(groups['group-3'].filter(p => p.clientId === 457)).toHaveLength(1);
  });

  it('excluye a las 5 clientas indicadas (sin importar mayúsculas ni acentos) manteniendo grupos completos de 20', () => {
    const clients: ClientDto[] = [
      makeClient(220, 9000, { name: 'Bella lira' }),
      makeClient(130, 8900, { name: 'Diana Córdova' }),
      makeClient(116, 8800, { name: 'Karla Martinez' }),
      makeClient(143, 8700, { name: 'JF Flores' }),
      makeClient(370, 8600, { name: 'Edith Mendoza' }),
      makeClient(9001, 8500, { name: '  diana   cordova ' }),
      ...Array.from({ length: 65 }, (_, i) => makeClient(1000 + i, (i + 1) * 100))
    ];

    const groups = buildPurchaseWheelGroups(clients, 20);
    expect(groups['group-1']).toHaveLength(20);
    expect(groups['group-2']).toHaveLength(20);
    expect(groups['group-3']).toHaveLength(20);

    const allIds = [...groups['group-1'], ...groups['group-2'], ...groups['group-3']].map(p => p.clientId);
    for (const excludedId of [220, 130, 116, 143, 370, 9001]) {
      expect(allIds).not.toContain(excludedId);
    }

    const tandaFiltered = buildTandaWheelParticipants([
      { clientId: 220, name: 'Bella lira', qualifyingCount: 3, totalSpots: 3, totalSpent: 0, tickets: 1, tandaNames: [] },
      { clientId: 130, name: 'Diana Córdova', qualifyingCount: 2, totalSpots: 2, totalSpent: 0, tickets: 1, tandaNames: [] },
      { clientId: 10, name: 'Saldaña Maru', qualifyingCount: 6, totalSpots: 6, totalSpent: 0, tickets: 1, tandaNames: [] }
    ]);
    expect(tandaFiltered).toEqual([{ clientId: 10, name: 'Saldaña Maru' }]);
  });

  it('soporta cambiar N (tamaño por grupo)', () => {
    const clients = Array.from({ length: 40 }, (_, i) => makeClient(i + 1, (i + 1) * 50));
    const groups = buildPurchaseWheelGroups(clients, 10);

    expect(groups['group-1']).toHaveLength(10);
    expect(groups['group-2']).toHaveLength(10);
    expect(groups['group-3']).toHaveLength(10);
    expect(groups['group-1'][0].clientId).toBe(40);
    expect(groups['group-2'][0].clientId).toBe(30);
    expect(groups['group-3'][0].clientId).toBe(20);
  });

  it('deduplica candidatas de tandas y conserva su orden', () => {
    const candidates: RaffleCandidatePreviewDto[] = [
      { clientId: 10, name: 'Saldaña Maru', qualifyingCount: 6, totalSpots: 6, totalSpent: 0, tickets: 1, tandaNames: [] },
      { clientId: 11, name: 'Wendy Garcia', qualifyingCount: 5, totalSpots: 5, totalSpent: 0, tickets: 1, tandaNames: [] },
      { clientId: 10, name: 'Saldaña Maru', qualifyingCount: 6, totalSpots: 6, totalSpent: 0, tickets: 1, tandaNames: [] }
    ];

    const list = buildTandaWheelParticipants(candidates);
    expect(list).toEqual([
      { clientId: 10, name: 'Saldaña Maru' },
      { clientId: 11, name: 'Wendy Garcia' }
    ]);
  });

  it('arma la ruleta de tandas desde GET /api/tanda contando tandas distintas no canceladas', () => {
    const makeTanda = (id: string, status: TandaDto['status'], customerIds: number[]): TandaDto => ({
      id,
      productId: 'p1',
      name: `Tanda ${id}`,
      totalWeeks: 10,
      weeklyAmount: 100,
      penaltyAmount: 0,
      startDate: '2026-01-01',
      status,
      createdAt: '2026-01-01',
      currentWeek: 1,
      participantCount: customerIds.length,
      availablePlaces: 0,
      paidInstallments: 0,
      totalInstallments: 0,
      expectedAmount: 0,
      collectedAmount: 0,
      balanceDue: 0,
      progressPercentage: 0,
      participants: customerIds.map((customerId, idx) => ({
        id: `${id}-${idx}`,
        tandaId: id,
        customerId,
        customerName: `Clienta ${customerId}`,
        assignedTurn: idx + 1,
        isDelivered: false,
        status: 'Active',
        expectedAmount: 0,
        collectedAmount: 0,
        balanceDue: 0,
        paidInstallments: 0,
        items: []
      }))
    });

    const clients: ClientDto[] = [
      makeClient(10, 5000, { name: 'Saldaña Maru' }),
      makeClient(11, 3000, { name: 'Wendy Garcia' }),
      makeClient(12, 2000, { name: 'Bloqueada', tag: 'Blacklist' }),
      makeClient(13, 1500, { name: 'Solo Una Tanda (2 lugares)' })
    ];

    const tandas: TandaDto[] = [
      makeTanda('t1', 'Active', [10, 11, 12, 13, 13]),
      makeTanda('t2', 'Completed', [10, 11, 12]),
      makeTanda('t3', 'Active', [10]),
      makeTanda('t4', 'Cancelled', [11, 13])
    ];

    const result = buildTandaWheelParticipantsFromTandas(tandas, clients, 2);
    expect(result).toEqual([
      { clientId: 10, name: 'Saldaña Maru' },
      { clientId: 11, name: 'Wendy Garcia' }
    ]);
  });

  it('descarta correctamente los nombres que ya salieron', () => {
    const all = [
      { clientId: 1, name: 'Ana' },
      { clientId: 2, name: 'Sofía' },
      { clientId: 3, name: 'Valentina' }
    ];
    const remaining = getRemainingParticipants(all, [
      { clientId: 2, name: 'Sofía', drawnAt: '2026-12-27T00:00:00.000Z' }
    ]);
    expect(remaining.map(p => p.name)).toEqual(['Ana', 'Valentina']);
  });

  it('cae matemáticamente exacto en la rebanada ganadora para cualquier conteo y rotación inicial', () => {
    for (const count of [1, 2, 5, 19, 20, 24, 30]) {
      for (let target = 0; target < count; target++) {
        const startRot = (target * 1.37) % (Math.PI * 2);
        const endRot = computeSpinTargetRotation(startRot, target, count, 7, 0.5);
        expect(endRot).toBeGreaterThan(startRot + Math.PI * 2 * 6);
        expect(getSliceIndexAtPointer(endRot, count)).toBe(target);
      }
    }
  });

  it('genera índices uniformes válidos en el rango [0, length - 1]', () => {
    expect(pickUniformRandomIndex(0)).toBe(-1);
    expect(pickUniformRandomIndex(1)).toBe(0);
    expect(pickUniformRandomIndex(20, () => 47)).toBe(7);
  });

  it('persiste y recupera el estado de sesión desde storage y tolera JSON corrupto', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      }
    };

    const state = createDefaultPersistedState();
    state.activeWheelId = 'tandas';
    state.groupSize = 20;
    state.discardedByWheel['group-1'] = [
      { clientId: 7, name: 'Camila', drawnAt: '2026-12-27T12:00:00.000Z' }
    ];

    savePersistedSession(fakeStorage, state);
    const loaded = loadPersistedSession(fakeStorage);

    expect(loaded.activeWheelId).toBe('tandas');
    expect(loaded.groupSize).toBe(20);
    expect(loaded.discardedByWheel['group-1']).toHaveLength(1);
    expect(loaded.discardedByWheel['group-1'][0].name).toBe('Camila');

    store.set(ROULETTE_STORAGE_KEY, '{invalid-json');
    const recovered = loadPersistedSession(fakeStorage);
    expect(recovered.activeWheelId).toBe('group-1');
    expect(recovered.groupSize).toBe(20);
  });
});
