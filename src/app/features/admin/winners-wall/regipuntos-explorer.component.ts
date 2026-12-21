import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  CLIENT_TAG_LABELS,
  ClientDto,
  LoyaltyRewardDto,
  LoyaltySummaryDto,
  LoyaltyTransactionDto
} from '../../../core/models';

export interface ClientLoyaltyRow {
  clientId: number;
  name: string;
  phone?: string;
  tag: string;
  type: string;
  ordersCount: number;
  totalSpent: number;
  currentPoints: number;
  lifetimePoints: number;
  redeemedPoints: number;
  tier: string;
  tierKey: string;
  lastAccrual: string | null;
}

export interface DraftCategory {
  id: number;
  name: string;
  emoji: string;
  minPoints: number;
}

export interface CategorySummary extends DraftCategory {
  maxPoints: number | null;
  count: number;
  percentOfPointHolders: number;
  rangeLabel: string;
}

interface DistributionBucket {
  key: string;
  label: string;
  min: number;
  max: number | null;
  count: number;
  percent: number;
}

type MetricMode = 'lifetime' | 'current';
type SortKey = 'points' | 'current' | 'lifetime' | 'spent' | 'orders';

const BUCKET_DEFS: Array<{ key: string; label: string; min: number; max: number | null }> = [
  { key: '1000+', label: '1,000+ pts', min: 1000, max: null },
  { key: '500-999', label: '500 – 999 pts', min: 500, max: 999 },
  { key: '300-499', label: '300 – 499 pts', min: 300, max: 499 },
  { key: '200-299', label: '200 – 299 pts', min: 200, max: 299 },
  { key: '100-199', label: '100 – 199 pts', min: 100, max: 199 },
  { key: '50-99', label: '50 – 99 pts', min: 50, max: 99 },
  { key: '1-49', label: '1 – 49 pts', min: 1, max: 49 },
  { key: '0', label: '0 pts', min: 0, max: 0 }
];

const DEFAULT_CATEGORIES: DraftCategory[] = [
  { id: 1, name: 'Categoría 1 (Top)', emoji: '👑', minPoints: 500 },
  { id: 2, name: 'Categoría 2 (Diamante)', emoji: '💎', minPoints: 300 },
  { id: 3, name: 'Categoría 3 (Rose Gold)', emoji: '🌸', minPoints: 150 },
  { id: 4, name: 'Categoría 4 (Pink)', emoji: '🎀', minPoints: 50 }
];

const EMOJI_POOL = ['👑', '💎', '🌸', '🎀', '✨', '🌷', '🦋', '💖'];

@Component({
  selector: 'app-regipuntos-explorer',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CurrencyPipe, DatePipe, DecimalPipe],
  templateUrl: './regipuntos-explorer.component.html',
  styleUrl: './regipuntos-explorer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegipuntosExplorerComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  private readonly concurrency = 8;
  private scanToken = 0;
  private nextCategoryId = 5;
  private rowsById = new Map<number, ClientLoyaltyRow>();
  private clientsById = new Map<number, ClientDto>();

  // Carga general
  readonly loadingClients = signal(true);
  readonly clientsError = signal<string | null>(null);
  readonly allClients = signal<ClientDto[]>([]);
  readonly rewards = signal<LoyaltyRewardDto[]>([]);

  // Progreso de escaneo de /api/loyalty/{id}
  readonly scanning = signal(false);
  readonly scanPaused = signal(false);
  readonly scanTargetCount = signal(0);
  readonly scanCompletedCount = signal(0);
  readonly failedClientIds = signal<number[]>([]);
  readonly scannedZeroOrderClients = signal(false);

  // Datos cargados
  readonly rows = signal<ClientLoyaltyRow[]>([]);

  // Controles de análisis
  readonly metricMode = signal<MetricMode>('lifetime');
  readonly search = signal('');
  readonly onlyWithPoints = signal(true);
  readonly sortBy = signal<SortKey>('points');
  readonly activeBucketKey = signal<string | null>(null);
  readonly activeCategoryId = signal<number | null>(null);
  readonly visibleLimit = signal(50);

  // Simulador de categorías (borrador)
  readonly draftCategories = signal<DraftCategory[]>(DEFAULT_CATEGORIES.map(c => ({ ...c })));

  // Modal de historial por clienta
  readonly selectedRow = signal<ClientLoyaltyRow | null>(null);
  readonly historyLoading = signal(false);
  readonly historyItems = signal<LoyaltyTransactionDto[]>([]);
  readonly historyError = signal<string | null>(null);

  readonly clientsWithOrdersCount = computed(
    () => this.allClients().filter(c => c.ordersCount > 0).length
  );

  readonly clientsWithoutOrdersCount = computed(
    () => this.allClients().filter(c => c.ordersCount <= 0).length
  );

  readonly scanProgressPercent = computed(() => {
    const target = this.scanTargetCount();
    if (target <= 0) return 0;
    return Math.min(100, Math.round((this.scanCompletedCount() / target) * 100));
  });

  readonly rankedByMetric = computed(() => {
    const mode = this.metricMode();
    return [...this.rows()].sort((a, b) => {
      const pa = mode === 'lifetime' ? a.lifetimePoints : a.currentPoints;
      const pb = mode === 'lifetime' ? b.lifetimePoints : b.currentPoints;
      if (pb !== pa) return pb - pa;
      if (b.lifetimePoints !== a.lifetimePoints) return b.lifetimePoints - a.lifetimePoints;
      return b.totalSpent - a.totalSpent;
    });
  });

  readonly rankMap = computed(() => {
    const map = new Map<number, number>();
    const list = this.rankedByMetric();
    list.forEach((row, index) => map.set(row.clientId, index + 1));
    return map;
  });

  readonly stats = computed(() => {
    const list = this.rankedByMetric();
    const mode = this.metricMode();
    const values = list.map(r => (mode === 'lifetime' ? r.lifetimePoints : r.currentPoints));
    const positive = values.filter(v => v > 0);
    const positiveAsc = [...positive].sort((a, b) => a - b);

    const totalLifetime = list.reduce((acc, r) => acc + r.lifetimePoints, 0);
    const totalCurrent = list.reduce((acc, r) => acc + r.currentPoints, 0);
    const totalRedeemed = Math.max(0, totalLifetime - totalCurrent);
    const activeSum = mode === 'lifetime' ? totalLifetime : totalCurrent;

    const topRow = list.length > 0 && values[0] > 0 ? list[0] : null;
    const avg = positive.length > 0 ? Math.round(activeSum / positive.length) : 0;

    return {
      loadedCount: list.length,
      withPointsCount: positive.length,
      zeroPointsCount: list.length - positive.length,
      withPointsPercent: list.length > 0 ? Math.round((positive.length / list.length) * 100) : 0,
      totalPoints: activeSum,
      totalLifetime,
      totalCurrent,
      totalRedeemed,
      maxPoints: topRow ? (mode === 'lifetime' ? topRow.lifetimePoints : topRow.currentPoints) : 0,
      topClientName: topRow?.name ?? '—',
      avgPoints: avg,
      p50: this.percentile(positiveAsc, 0.5),
      p75: this.percentile(positiveAsc, 0.75),
      p90: this.percentile(positiveAsc, 0.9),
      p95: this.percentile(positiveAsc, 0.95),
      top10Cutoff: positive.length >= 10 ? positive[9] : (positive[positive.length - 1] ?? 0),
      top20Cutoff: positive.length >= 20 ? positive[19] : (positive[positive.length - 1] ?? 0),
      top50Cutoff: positive.length >= 50 ? positive[49] : (positive[positive.length - 1] ?? 0)
    };
  });

  readonly backendTierCounts = computed(() => {
    const list = this.rows();
    let diamante = 0;
    let rosegold = 0;
    let pinkWithPoints = 0;
    let pinkZero = 0;

    for (const r of list) {
      if (r.tierKey === 'diamante' || r.lifetimePoints >= 300) {
        diamante++;
      } else if (r.tierKey === 'rosegold' || r.lifetimePoints >= 100) {
        rosegold++;
      } else if (r.lifetimePoints > 0) {
        pinkWithPoints++;
      } else {
        pinkZero++;
      }
    }

    return { diamante, rosegold, pinkWithPoints, pinkZero };
  });

  readonly distributionBuckets = computed<DistributionBucket[]>(() => {
    const list = this.rows();
    const mode = this.metricMode();
    const total = list.length || 1;

    return BUCKET_DEFS.map(def => {
      const count = list.filter(r => {
        const pts = mode === 'lifetime' ? r.lifetimePoints : r.currentPoints;
        if (def.max === null) return pts >= def.min;
        return pts >= def.min && pts <= def.max;
      }).length;
      return {
        ...def,
        count,
        percent: Math.round((count / total) * 100)
      };
    });
  });

  readonly maxBucketCount = computed(() => {
    return Math.max(1, ...this.distributionBuckets().map(b => b.count));
  });

  readonly sortedCategories = computed<CategorySummary[]>(() => {
    const sorted = [...this.draftCategories()]
      .map(c => ({ ...c, minPoints: Math.max(0, Math.floor(Number(c.minPoints) || 0)) }))
      .sort((a, b) => b.minPoints - a.minPoints || a.id - b.id);

    const list = this.rows();
    const mode = this.metricMode();
    const pointHolders = list.filter(r => (mode === 'lifetime' ? r.lifetimePoints : r.currentPoints) > 0).length;

    return sorted.map((cat, idx) => {
      const upperExclusive = idx === 0 ? null : sorted[idx - 1].minPoints;
      const maxInclusive = upperExclusive !== null ? upperExclusive - 1 : null;

      const count = list.filter(r => {
        const pts = mode === 'lifetime' ? r.lifetimePoints : r.currentPoints;
        if (pts < cat.minPoints) return false;
        if (upperExclusive !== null && pts >= upperExclusive) return false;
        return true;
      }).length;

      const rangeLabel = maxInclusive !== null
        ? `${cat.minPoints.toLocaleString('es-MX')} – ${Math.max(cat.minPoints, maxInclusive).toLocaleString('es-MX')} pts`
        : `≥ ${cat.minPoints.toLocaleString('es-MX')} pts`;

      return {
        ...cat,
        maxPoints: maxInclusive,
        count,
        percentOfPointHolders: pointHolders > 0 ? Math.round((count / pointHolders) * 100) : 0,
        rangeLabel
      };
    });
  });

  readonly uncategorizedWithPointsCount = computed(() => {
    const cats = this.sortedCategories();
    if (cats.length === 0) return this.stats().withPointsCount;
    const lowestMin = cats[cats.length - 1].minPoints;
    const mode = this.metricMode();
    return this.rows().filter(r => {
      const pts = mode === 'lifetime' ? r.lifetimePoints : r.currentPoints;
      return pts > 0 && pts < lowestMin;
    }).length;
  });

  readonly filteredRows = computed(() => {
    const mode = this.metricMode();
    const q = this.search().trim().toLowerCase();
    const onlyPos = this.onlyWithPoints();
    const bucketKey = this.activeBucketKey();
    const catId = this.activeCategoryId();
    const sort = this.sortBy();

    const bucket = bucketKey ? BUCKET_DEFS.find(b => b.key === bucketKey) ?? null : null;
    const categories = this.sortedCategories();

    const filtered = this.rankedByMetric().filter(row => {
      const pts = mode === 'lifetime' ? row.lifetimePoints : row.currentPoints;

      if (onlyPos && !bucket && catId === null && pts <= 0) {
        return false;
      }

      if (q) {
        const matchName = row.name.toLowerCase().includes(q);
        const matchPhone = (row.phone ?? '').toLowerCase().includes(q);
        if (!matchName && !matchPhone) return false;
      }

      if (bucket) {
        if (pts < bucket.min) return false;
        if (bucket.max !== null && pts > bucket.max) return false;
      }

      if (catId !== null) {
        const assigned = this.resolveDraftCategory(pts, categories);
        if (!assigned || assigned.id !== catId) return false;
      }

      return true;
    });

    if (sort === 'points') return filtered;

    return [...filtered].sort((a, b) => {
      switch (sort) {
        case 'current':
          return b.currentPoints - a.currentPoints || b.lifetimePoints - a.lifetimePoints;
        case 'lifetime':
          return b.lifetimePoints - a.lifetimePoints || b.currentPoints - a.currentPoints;
        case 'spent':
          return b.totalSpent - a.totalSpent;
        case 'orders':
          return b.ordersCount - a.ordersCount || b.totalSpent - a.totalSpent;
        default:
          return 0;
      }
    });
  });

  readonly visibleRows = computed(() => this.filteredRows().slice(0, this.visibleLimit()));

  readonly historyByYear = computed(() => {
    const items = this.historyItems();
    const map = new Map<number, { earned: number; redeemed: number; count: number }>();
    for (const item of items) {
      const year = new Date(item.date).getFullYear();
      if (Number.isNaN(year)) continue;
      const entry = map.get(year) ?? { earned: 0, redeemed: 0, count: 0 };
      if (item.points > 0) entry.earned += item.points;
      else entry.redeemed += Math.abs(item.points);
      entry.count++;
      map.set(year, entry);
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, data]) => ({ year, ...data }));
  });

  ngOnInit(): void {
    this.loadRewards();
    this.loadClientsAndScan();
  }

  ngOnDestroy(): void {
    this.scanToken++;
  }

  private loadRewards(): void {
    this.api.getLoyaltyRewards().subscribe({
      next: list => this.rewards.set(list),
      error: () => {}
    });
  }

  reloadAll(): void {
    this.scanToken++;
    this.rowsById.clear();
    this.rows.set([]);
    this.failedClientIds.set([]);
    this.scannedZeroOrderClients.set(false);
    this.scanPaused.set(false);
    this.activeBucketKey.set(null);
    this.activeCategoryId.set(null);
    this.visibleLimit.set(50);
    this.loadRewards();
    this.loadClientsAndScan();
  }

  private loadClientsAndScan(): void {
    this.loadingClients.set(true);
    this.clientsError.set(null);

    this.api.getClients().subscribe({
      next: clients => {
        const sorted = [...clients].sort((a, b) => (b.totalSpent ?? 0) - (a.totalSpent ?? 0));
        this.allClients.set(sorted);
        this.clientsById.clear();
        for (const c of sorted) this.clientsById.set(c.id, c);
        this.loadingClients.set(false);

        const withOrders = sorted.filter(c => c.ordersCount > 0);
        const initialBatch = withOrders.length > 0 ? withOrders : sorted;
        if (withOrders.length === 0) {
          this.scannedZeroOrderClients.set(true);
        }
        void this.startQueueScan(initialBatch, false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadingClients.set(false);
        this.clientsError.set(err.error?.message || 'No se pudieron cargar las clientas. Revisa tu conexión.');
      }
    });
  }

  scanWithoutOrders(): void {
    if (this.scanning() || this.scannedZeroOrderClients()) return;
    const remaining = this.allClients().filter(c => c.ordersCount <= 0 && !this.rowsById.has(c.id));
    this.scannedZeroOrderClients.set(true);
    if (remaining.length === 0) {
      this.toast.info('Todas las clientas ya fueron consultadas.');
      return;
    }
    void this.startQueueScan(remaining, true);
  }

  retryFailed(): void {
    if (this.scanning()) return;
    const ids = this.failedClientIds();
    const clients = ids
      .map(id => this.clientsById.get(id))
      .filter((c): c is ClientDto => Boolean(c));
    this.failedClientIds.set([]);
    if (clients.length > 0) {
      void this.startQueueScan(clients, true);
    }
  }

  pauseScan(): void {
    if (!this.scanning()) return;
    this.scanToken++;
    this.scanning.set(false);
    this.scanPaused.set(true);
  }

  resumeScan(): void {
    if (this.scanning()) return;
    const includeZero = this.scannedZeroOrderClients();
    const remaining = this.allClients().filter(
      c => !this.rowsById.has(c.id) && (includeZero || c.ordersCount > 0)
    );
    this.scanPaused.set(false);
    if (remaining.length > 0) {
      void this.startQueueScan(remaining, true);
    }
  }

  private async startQueueScan(clientsToScan: ClientDto[], appendToTarget: boolean): Promise<void> {
    if (clientsToScan.length === 0) return;

    const token = ++this.scanToken;
    this.scanning.set(true);
    this.scanPaused.set(false);

    if (appendToTarget) {
      this.scanTargetCount.update(t => Math.max(t, this.rowsById.size + clientsToScan.length));
    } else {
      this.scanTargetCount.set(clientsToScan.length);
      this.scanCompletedCount.set(0);
    }

    const queue = [...clientsToScan];

    let completedSinceFlush = 0;
    let authFailed = false;

    const flush = () => {
      this.rows.set(Array.from(this.rowsById.values()));
      completedSinceFlush = 0;
    };

    const worker = async () => {
      while (queue.length > 0 && this.scanToken === token && !authFailed) {
        const client = queue.shift();
        if (!client) break;

        try {
          const summary: LoyaltySummaryDto = await firstValueFrom(this.api.getLoyaltySummary(client.id));
          if (this.scanToken !== token) return;

          const current = Number(summary.currentPoints ?? 0);
          const lifetime = Number(summary.lifetimePoints ?? 0);
          this.rowsById.set(client.id, {
            clientId: client.id,
            name: client.name,
            phone: client.phone,
            tag: client.tag,
            type: client.type || (client.ordersCount > 0 ? 'Frecuente' : 'Nueva'),
            ordersCount: client.ordersCount,
            totalSpent: client.totalSpent,
            currentPoints: current,
            lifetimePoints: lifetime,
            redeemedPoints: Math.max(0, lifetime - current),
            tier: summary.tier || this.fallbackTierLabel(lifetime),
            tierKey: summary.tierKey || this.fallbackTierKey(lifetime),
            lastAccrual: summary.lastAccrual ?? null
          });
        } catch (err) {
          if (err instanceof HttpErrorResponse && (err.status === 401 || err.status === 403)) {
            authFailed = true;
            this.scanToken++;
            return;
          }
          if (this.scanToken === token) {
            this.failedClientIds.update(ids => (ids.includes(client.id) ? ids : [...ids, client.id]));
          }
        }

        if (this.scanToken !== token) return;

        this.scanCompletedCount.set(this.rowsById.size + this.failedClientIds().length);
        completedSinceFlush++;
        if (completedSinceFlush >= 6) {
          flush();
        }
      }
    };

    const workersCount = Math.min(this.concurrency, queue.length);
    await Promise.all(Array.from({ length: workersCount }, () => worker()));

    if (this.scanToken === token) {
      flush();
      this.scanning.set(false);
    }
  }

  // ── Filtros y categorías ──

  setMetricMode(mode: MetricMode): void {
    this.metricMode.set(mode);
    this.visibleLimit.set(50);
  }

  toggleBucketFilter(key: string): void {
    this.activeCategoryId.set(null);
    this.activeBucketKey.update(curr => (curr === key ? null : key));
    this.visibleLimit.set(50);
  }

  toggleCategoryFilter(catId: number): void {
    this.activeBucketKey.set(null);
    this.activeCategoryId.update(curr => (curr === catId ? null : catId));
    this.visibleLimit.set(50);
  }

  clearQuickFilters(): void {
    this.activeBucketKey.set(null);
    this.activeCategoryId.set(null);
    this.search.set('');
  }

  showMoreRows(): void {
    this.visibleLimit.update(n => n + 50);
  }

  showAllRows(): void {
    this.visibleLimit.set(this.filteredRows().length);
  }

  updateCategoryName(id: number, name: string): void {
    this.draftCategories.update(list => list.map(c => (c.id === id ? { ...c, name } : c)));
  }

  updateCategoryMin(id: number, value: number | string): void {
    const parsed = Math.max(0, Math.floor(Number(value) || 0));
    this.draftCategories.update(list => list.map(c => (c.id === id ? { ...c, minPoints: parsed } : c)));
  }

  addDraftCategory(): void {
    const current = this.sortedCategories();
    const lowest = current.length > 0 ? current[current.length - 1].minPoints : 50;
    const suggestedMin = Math.max(10, Math.floor(lowest / 2));
    const idx = this.nextCategoryId++;
    this.draftCategories.update(list => [
      ...list,
      {
        id: idx,
        name: `Categoría ${list.length + 1}`,
        emoji: EMOJI_POOL[(list.length) % EMOJI_POOL.length],
        minPoints: suggestedMin
      }
    ]);
  }

  removeDraftCategory(id: number): void {
    if (this.draftCategories().length <= 1) return;
    if (this.activeCategoryId() === id) this.activeCategoryId.set(null);
    this.draftCategories.update(list => list.filter(c => c.id !== id));
  }

  autoSuggestThresholds(): void {
    const mode = this.metricMode();
    const positiveAsc = this.rows()
      .map(r => (mode === 'lifetime' ? r.lifetimePoints : r.currentPoints))
      .filter(v => v > 0)
      .sort((a, b) => a - b);

    if (positiveAsc.length < 4) {
      this.toast.warning('Aún hay muy pocas clientas con puntos cargadas para sugerir cortes.');
      return;
    }

    const roundNice = (n: number): number => {
      if (n >= 500) return Math.round(n / 50) * 50;
      if (n >= 100) return Math.round(n / 25) * 25;
      if (n >= 20) return Math.round(n / 10) * 10;
      return Math.max(1, Math.round(n));
    };

    const rawCuts = [
      roundNice(this.percentile(positiveAsc, 0.92)),
      roundNice(this.percentile(positiveAsc, 0.78)),
      roundNice(this.percentile(positiveAsc, 0.55)),
      roundNice(this.percentile(positiveAsc, 0.25))
    ];

    // Asegurar que los cortes sean estrictamente descendentes
    const cleanCuts: number[] = [];
    for (let i = 0; i < rawCuts.length; i++) {
      let val = Math.max(1, rawCuts[i]);
      if (i > 0 && val >= cleanCuts[i - 1]) {
        val = Math.max(1, cleanCuts[i - 1] - 10);
      }
      cleanCuts.push(val);
    }

    this.draftCategories.set([
      { id: 1, name: 'Categoría 1 (Top ~8%)', emoji: '👑', minPoints: cleanCuts[0] },
      { id: 2, name: 'Categoría 2 (Top ~22%)', emoji: '💎', minPoints: cleanCuts[1] },
      { id: 3, name: 'Categoría 3 (Top ~45%)', emoji: '🌸', minPoints: cleanCuts[2] },
      { id: 4, name: 'Categoría 4 (Participantes)', emoji: '🎀', minPoints: cleanCuts[3] }
    ]);
    this.nextCategoryId = 5;
    this.toast.success('Cortes sugeridos con base en los RegiPuntos reales ✨');
  }

  // ── Historial individual ──

  openHistory(row: ClientLoyaltyRow): void {
    this.selectedRow.set(row);
    this.historyItems.set([]);
    this.historyError.set(null);
    this.historyLoading.set(true);

    this.api.getLoyaltyHistory(row.clientId).subscribe({
      next: items => {
        this.historyItems.set(items);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyError.set('No se pudo cargar el historial de movimientos.');
        this.historyLoading.set(false);
      }
    });
  }

  closeHistory(): void {
    this.selectedRow.set(null);
    this.historyItems.set([]);
    this.historyError.set(null);
  }

  // ── Helpers de presentación ──

  activePoints(row: ClientLoyaltyRow): number {
    return this.metricMode() === 'lifetime' ? row.lifetimePoints : row.currentPoints;
  }

  getRowRank(clientId: number): number {
    return this.rankMap().get(clientId) ?? 0;
  }

  getAssignedCategory(row: ClientLoyaltyRow): CategorySummary | null {
    return this.resolveDraftCategory(this.activePoints(row), this.sortedCategories());
  }

  getTagLabel(tag: string): string {
    return CLIENT_TAG_LABELS[tag] || tag;
  }

  getBucketWidth(count: number): string {
    const pct = Math.round((count / this.maxBucketCount()) * 100);
    return `${count > 0 ? Math.max(4, pct) : 0}%`;
  }

  // ── Exportar / Copiar resumen ──

  async copySummary(): Promise<void> {
    const s = this.stats();
    const modeLabel = this.metricMode() === 'lifetime' ? 'Puntos Históricos (acumulados)' : 'Saldo Actual (disponibles)';
    const bucketsText = this.distributionBuckets()
      .map(b => `- ${b.label}: ${b.count} clientas (${b.percent}%)`)
      .join('\n');
    const catsText = this.sortedCategories()
      .map(c => `- ${c.emoji} ${c.name} (${c.rangeLabel}): ${c.count} ganadoras (${c.percentOfPointHolders}% de las que tienen pts)`)
      .join('\n');
    const top25 = this.rankedByMetric()
      .slice(0, 25)
      .map((r, i) => `${i + 1}. ${r.name} — Históricos: ${r.lifetimePoints} pts | Actuales: ${r.currentPoints} pts | Pedidos: ${r.ordersCount} | Invertido: $${Math.round(r.totalSpent).toLocaleString('es-MX')}`)
      .join('\n');

    const summary = [
      `📊 RESUMEN REGIPUNTOS — MURO DE GANADORAS`,
      `Métrica seleccionada: ${modeLabel}`,
      `Clientas consultadas: ${s.loadedCount} de ${this.allClients().length} totales (${s.withPointsCount} con puntos, ${s.zeroPointsCount} en 0)`,
      `Máximo: ${s.maxPoints} pts (${s.topClientName}) | Promedio (>0): ${s.avgPoints} pts | Mediana (p50): ${s.p50} pts`,
      `Percentiles (>0): p75=${s.p75} | p90=${s.p90} | p95=${s.p95}`,
      `Cortes por posición: Top 10 ≥ ${s.top10Cutoff} pts | Top 20 ≥ ${s.top20Cutoff} pts | Top 50 ≥ ${s.top50Cutoff} pts`,
      `Total históricos: ${s.totalLifetime} pts | Total actuales: ${s.totalCurrent} pts | Canjeados: ${s.totalRedeemed} pts`,
      ``,
      `Distribución por rangos:`,
      bucketsText,
      ``,
      `Simulación de categorías actual:`,
      catsText,
      ``,
      `Top 25:`,
      top25
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      this.toast.success('Resumen copiado al portapapeles 📋✨');
    } catch {
      this.toast.error('No se pudo copiar automáticamente. Usa el botón de CSV.');
    }
  }

  exportCsv(): void {
    const list = this.rankedByMetric();
    if (list.length === 0) return;

    const escapeCsv = (val: string | number | null | undefined): string => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const header = [
      'Posicion',
      'ClientId',
      'Nombre',
      'Telefono',
      'PuntosHistoricos',
      'PuntosActuales',
      'PuntosCanjeados',
      'NivelActual',
      'Pedidos',
      'TotalInvertido',
      'UltimoAbono'
    ].join(',');

    const lines = list.map((r, idx) => [
      idx + 1,
      r.clientId,
      escapeCsv(r.name),
      escapeCsv(r.phone ?? ''),
      r.lifetimePoints,
      r.currentPoints,
      r.redeemedPoints,
      escapeCsv(r.tier),
      r.ordersCount,
      r.totalSpent.toFixed(2),
      escapeCsv(r.lastAccrual ?? '')
    ].join(','));

    const csvContent = '\uFEFF' + [header, ...lines].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `regipuntos-muro-ganadoras-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    this.toast.success('CSV de RegiPuntos descargado ✨');
  }

  // ── Utilitarios internos ──

  private resolveDraftCategory(points: number, sortedCats: CategorySummary[]): CategorySummary | null {
    for (const cat of sortedCats) {
      if (points >= cat.minPoints) return cat;
    }
    return null;
  }

  private percentile(sortedAsc: number[], p: number): number {
    if (sortedAsc.length === 0) return 0;
    const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.floor((sortedAsc.length - 1) * p)));
    return sortedAsc[idx];
  }

  private fallbackTierKey(lifetimePoints: number): string {
    if (lifetimePoints >= 300) return 'diamante';
    if (lifetimePoints >= 100) return 'rosegold';
    return 'pink';
  }

  private fallbackTierLabel(lifetimePoints: number): string {
    if (lifetimePoints >= 300) return 'Clienta Diamante 💎';
    if (lifetimePoints >= 100) return 'Clienta Rose Gold 🌸';
    return 'Clienta Pink 🎀';
  }
}
