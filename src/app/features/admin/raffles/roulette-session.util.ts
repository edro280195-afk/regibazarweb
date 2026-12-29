import { ClientDto, RaffleCandidatePreviewDto, TandaDto } from '../../../core/models';

export type WheelId = 'group-1' | 'group-2' | 'group-3' | 'tandas';

export interface WheelParticipant {
  clientId: number;
  name: string;
}

export interface DrawnEntry {
  clientId: number;
  name: string;
  drawnAt: string;
}

export interface RoulettePersistedState {
  version: 1;
  activeWheelId: WheelId;
  groupSize: number;
  minTandas: number;
  soundEnabled: boolean;
  discardedByWheel: Record<WheelId, DrawnEntry[]>;
  updatedAt: string;
}

export const ROULETTE_STORAGE_KEY = 'regibazar.roulettes.session.v1';
export const DEFAULT_GROUP_SIZE = 20;
export const MIN_GROUP_SIZE = 2;
export const MAX_GROUP_SIZE = 60;
export const DEFAULT_MIN_TANDAS = 2;
export const MIN_TANDAS_LIMIT = 1;
export const MAX_TANDAS_LIMIT = 20;

export const WHEEL_IDS: readonly WheelId[] = ['group-1', 'group-2', 'group-3', 'tandas'];

const EXCLUDED_CLIENT_IDS = new Set<number>([220, 130, 116, 143, 370, 384]);
const EXCLUDED_NORMALIZED_NAMES = new Set<string>([
  'bella lira',
  'diana cordova',
  'karla martinez',
  'jf flores',
  'edith mendoza',
  'ema xala'
]);

const GROUP_3_PINNED_PARTICIPANTS: readonly WheelParticipant[] = [
  { clientId: 457, name: 'Samara Ramirez' }
];

export function normalizeParticipantName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isExcludedFromRoulettes(clientId: number, name: string): boolean {
  return (
    EXCLUDED_CLIENT_IDS.has(clientId) ||
    EXCLUDED_NORMALIZED_NAMES.has(normalizeParticipantName(name))
  );
}

export const TAU = Math.PI * 2;
export const POINTER_ANGLE = -Math.PI / 2; // 12 en punto

export function clampGroupSize(value: unknown): number {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed < MIN_GROUP_SIZE) return DEFAULT_GROUP_SIZE;
  return Math.min(MAX_GROUP_SIZE, Math.max(MIN_GROUP_SIZE, parsed));
}

export function clampMinTandas(value: unknown): number {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed < MIN_TANDAS_LIMIT) return DEFAULT_MIN_TANDAS;
  return Math.min(MAX_TANDAS_LIMIT, Math.max(MIN_TANDAS_LIMIT, parsed));
}

export function createEmptyDiscardedMap(): Record<WheelId, DrawnEntry[]> {
  return {
    'group-1': [],
    'group-2': [],
    'group-3': [],
    tandas: []
  };
}

export function createDefaultPersistedState(): RoulettePersistedState {
  return {
    version: 1,
    activeWheelId: 'group-1',
    groupSize: DEFAULT_GROUP_SIZE,
    minTandas: DEFAULT_MIN_TANDAS,
    soundEnabled: true,
    discardedByWheel: createEmptyDiscardedMap(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Ordena las clientas elegibles por monto total comprado descendente
 * y las reparte en 3 grupos consecutivos de tamaño `groupSize` (por defecto 3 x 20 = 60).
 */
export function buildPurchaseWheelGroups(
  clients: readonly ClientDto[],
  groupSize: number = DEFAULT_GROUP_SIZE
): Record<'group-1' | 'group-2' | 'group-3', WheelParticipant[]> {
  const size = clampGroupSize(groupSize);

  const ranked = clients
    .filter(client => {
      const tag = (client.tag ?? '').trim().toLowerCase();
      const name = (client.name ?? '').trim();
      return (
        tag !== 'blacklist' &&
        name.length > 0 &&
        Number(client.totalSpent) > 0 &&
        !isExcludedFromRoulettes(client.id, name)
      );
    })
    .sort((a, b) => {
      const spentDiff = Number(b.totalSpent || 0) - Number(a.totalSpent || 0);
      if (spentDiff !== 0) return spentDiff;
      const ordersDiff = Number(b.ordersCount || 0) - Number(a.ordersCount || 0);
      if (ordersDiff !== 0) return ordersDiff;
      return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    })
    .map<WheelParticipant>(client => ({
      clientId: client.id,
      name: client.name.trim()
    }));

  const group1 = ranked.slice(0, size);
  const group2 = ranked.slice(size, size * 2);
  const group3 = ranked.slice(size * 2, size * 3);

  if (clients.length > 0 && group3.length > 0) {
    const presentIds = new Set<number>([
      ...group1.map(p => p.clientId),
      ...group2.map(p => p.clientId),
      ...group3.map(p => p.clientId)
    ]);

    for (const pinned of GROUP_3_PINNED_PARTICIPANTS) {
      if (presentIds.has(pinned.clientId)) continue;
      if (group3.length >= size) {
        group3[size - 1] = pinned;
      } else {
        group3.push(pinned);
      }
      presentIds.add(pinned.clientId);
    }
  }

  return {
    'group-1': group1,
    'group-2': group2,
    'group-3': group3
  };
}

/**
 * Construye la lista de participantes de la ruleta de tandas a partir de `GET /api/tanda`
 * contando tandas distintas no canceladas por clienta (excluye Blacklist y clientas excluidas).
 */
export function buildTandaWheelParticipantsFromTandas(
  tandas: readonly TandaDto[],
  clients: readonly ClientDto[],
  minTandas: number = DEFAULT_MIN_TANDAS
): WheelParticipant[] {
  const requiredTandas = clampMinTandas(minTandas);
  const clientsById = new Map<number, ClientDto>();
  for (const client of clients) {
    clientsById.set(client.id, client);
  }

  const byCustomer = new Map<number, { name: string; tandaIds: Set<string> }>();

  for (const tanda of tandas) {
    if ((tanda.status ?? '').trim().toLowerCase() === 'cancelled') continue;
    for (const participant of tanda.participants ?? []) {
      const clientId = participant.customerId;
      const client = clientsById.get(clientId);
      if (client && (client.tag ?? '').trim().toLowerCase() === 'blacklist') continue;

      const resolvedName = (client?.name ?? participant.customerName ?? '').trim();
      if (!resolvedName || isExcludedFromRoulettes(clientId, resolvedName)) continue;

      let entry = byCustomer.get(clientId);
      if (!entry) {
        entry = { name: resolvedName, tandaIds: new Set<string>() };
        byCustomer.set(clientId, entry);
      }
      entry.tandaIds.add(tanda.id);
    }
  }

  return Array.from(byCustomer.entries())
    .filter(([, entry]) => entry.tandaIds.size >= requiredTandas)
    .sort((a, b) => {
      const countDiff = b[1].tandaIds.size - a[1].tandaIds.size;
      if (countDiff !== 0) return countDiff;
      return a[1].name.localeCompare(b[1].name, 'es', { sensitivity: 'base' });
    })
    .map<WheelParticipant>(([clientId, entry]) => ({
      clientId,
      name: entry.name
    }));
}

/**
 * Construye la lista limpia de participantes de la ruleta de tandas sin duplicados.
 */
export function buildTandaWheelParticipants(
  candidates: readonly RaffleCandidatePreviewDto[]
): WheelParticipant[] {
  const seen = new Set<number>();
  const result: WheelParticipant[] = [];

  for (const candidate of candidates) {
    const name = (candidate.name ?? '').trim();
    if (!name || seen.has(candidate.clientId) || isExcludedFromRoulettes(candidate.clientId, name)) {
      continue;
    }
    seen.add(candidate.clientId);
    result.push({
      clientId: candidate.clientId,
      name
    });
  }

  return result;
}

/**
 * Filtra los participantes que siguen activos en una ruleta excluyendo los ya descartados.
 */
export function getRemainingParticipants(
  allParticipants: readonly WheelParticipant[],
  discarded: readonly DrawnEntry[]
): WheelParticipant[] {
  if (discarded.length === 0) return [...allParticipants];
  const discardedIds = new Set(discarded.map(entry => entry.clientId));
  return allParticipants.filter(participant => !discardedIds.has(participant.clientId));
}

/**
 * Selecciona un índice uniforme entre [0, length - 1] usando Web Crypto cuando existe.
 */
export function pickUniformRandomIndex(
  length: number,
  randomUint32?: () => number
): number {
  if (length <= 0) return -1;
  if (length === 1) return 0;

  const nextUint32 = randomUint32 ?? getCryptoOrMathUint32;
  const maxUint32 = 0x100000000;
  const limit = maxUint32 - (maxUint32 % length);

  let sample = nextUint32();
  while (sample >= limit) {
    sample = nextUint32();
  }
  return sample % length;
}

function getCryptoOrMathUint32(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0];
  }
  return Math.floor(Math.random() * 0x100000000);
}

/**
 * Calcula qué rebanada está actualmente bajo la aguja (12 en punto) dada una rotación en radianes.
 */
export function getSliceIndexAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1;
  const sliceAngle = TAU / count;
  const local = (((POINTER_ANGLE - rotation) % TAU) + TAU) % TAU;
  return Math.floor(local / sliceAngle) % count;
}

/**
 * Calcula la rotación final en radianes para caer limpiamente dentro de la rebanada `targetIndex`.
 * `offsetFraction` se acota al rango [0.2, 0.8] para quedar lejos de las fronteras entre nombres.
 */
export function computeSpinTargetRotation(
  currentRotation: number,
  targetIndex: number,
  count: number,
  extraTurns: number = 7,
  offsetFraction: number = 0.5
): number {
  if (count <= 0 || targetIndex < 0 || targetIndex >= count) {
    return currentRotation;
  }

  const safeOffset = Math.min(0.8, Math.max(0.2, offsetFraction));
  const sliceAngle = TAU / count;
  const targetLocal = (targetIndex + safeOffset) * sliceAngle;
  const desiredMod = (((POINTER_ANGLE - targetLocal) % TAU) + TAU) % TAU;
  const currentMod = ((currentRotation % TAU) + TAU) % TAU;

  let delta = desiredMod - currentMod;
  if (delta <= 0) delta += TAU;

  const turns = Math.max(1, Math.floor(extraTurns));
  return currentRotation + turns * TAU + delta;
}

export function loadPersistedSession(storage: Pick<Storage, 'getItem'> | null): RoulettePersistedState {
  const fallback = createDefaultPersistedState();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(ROULETTE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<RoulettePersistedState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const activeWheelId: WheelId = WHEEL_IDS.includes(parsed.activeWheelId as WheelId)
      ? (parsed.activeWheelId as WheelId)
      : 'group-1';

    const discardedByWheel = createEmptyDiscardedMap();
    const rawDiscarded = parsed.discardedByWheel as Record<string, unknown> | undefined;

    if (rawDiscarded && typeof rawDiscarded === 'object') {
      for (const wheelId of WHEEL_IDS) {
        const list = rawDiscarded[wheelId];
        if (!Array.isArray(list)) continue;
        const seen = new Set<number>();
        discardedByWheel[wheelId] = list
          .filter((item): item is DrawnEntry => {
            if (!item || typeof item !== 'object') return false;
            const candidate = item as Partial<DrawnEntry>;
            const id = Number(candidate.clientId);
            const name = typeof candidate.name === 'string' ? candidate.name.trim() : '';
            if (!Number.isFinite(id) || !name || seen.has(id)) return false;
            seen.add(id);
            return true;
          })
          .map(item => ({
            clientId: Number(item.clientId),
            name: item.name.trim(),
            drawnAt: typeof item.drawnAt === 'string' ? item.drawnAt : new Date().toISOString()
          }));
      }
    }

    return {
      version: 1,
      activeWheelId,
      groupSize: clampGroupSize(parsed.groupSize),
      minTandas: clampMinTandas(parsed.minTandas),
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      discardedByWheel,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt
    };
  } catch {
    return fallback;
  }
}

export function savePersistedSession(
  storage: Pick<Storage, 'setItem'> | null,
  state: RoulettePersistedState
): void {
  if (!storage) return;
  try {
    storage.setItem(ROULETTE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignorar errores de cuota o modo privado sin interrumpir la ruleta
  }
}
