import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import confetti from 'canvas-confetti';
import { ApiService } from '../../../core/services/api.service';
import { RaffleService } from '../../../core/services/raffle.service';
import { ToastService } from '../../../core/services/toast.service';
import { ClientDto, RaffleCandidatePreviewDto } from '../../../core/models';
import {
  DrawnEntry,
  MAX_GROUP_SIZE,
  MAX_TANDAS_LIMIT,
  MIN_GROUP_SIZE,
  MIN_TANDAS_LIMIT,
  WHEEL_IDS,
  WheelId,
  WheelParticipant,
  buildPurchaseWheelGroups,
  buildTandaWheelParticipants,
  clampGroupSize,
  clampMinTandas,
  createEmptyDiscardedMap,
  getRemainingParticipants,
  loadPersistedSession,
  savePersistedSession
} from './roulette-session.util';
import { RouletteWheelComponent, WheelAccent } from './roulette-wheel/roulette-wheel.component';

interface WheelMeta {
  id: WheelId;
  label: string;
  icon: string;
  accent: WheelAccent;
}

interface WheelViewModel extends WheelMeta {
  allParticipants: WheelParticipant[];
  remainingParticipants: WheelParticipant[];
  drawnEntries: DrawnEntry[];
  totalCount: number;
  remainingCount: number;
  drawnCount: number;
  loading: boolean;
  error: string | null;
}

interface PendingReveal {
  wheelId: WheelId;
  wheelLabel: string;
  entry: DrawnEntry;
}

const WHEEL_CATALOG: readonly WheelMeta[] = [
  { id: 'group-1', label: 'Ruleta 1', icon: '👑', accent: 'pink' },
  { id: 'group-2', label: 'Ruleta 2', icon: '💎', accent: 'rose' },
  { id: 'group-3', label: 'Ruleta 3', icon: '🌸', accent: 'lilac' },
  { id: 'tandas', label: 'Tandas', icon: '🎡', accent: 'tandas' }
];

@Component({
  selector: 'app-raffles',
  standalone: true,
  imports: [CommonModule, FormsModule, RouletteWheelComponent],
  templateUrl: './raffles.component.html',
  styleUrl: './raffles.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RafflesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly raffleService = inject(RaffleService);
  private readonly toast = inject(ToastService);

  readonly minGroupSize = MIN_GROUP_SIZE;
  readonly maxGroupSize = MAX_GROUP_SIZE;
  readonly minTandasLimit = MIN_TANDAS_LIMIT;
  readonly maxTandasLimit = MAX_TANDAS_LIMIT;
  readonly groupSizePresets = [15, 20, 25, 30];

  @ViewChild('mainWheel') private mainWheel?: RouletteWheelComponent;
  @ViewChild('liveWheel') private liveWheel?: RouletteWheelComponent;

  // Datos crudos desde servidor
  private readonly allClients = signal<ClientDto[]>([]);
  private readonly tandaCandidates = signal<RaffleCandidatePreviewDto[]>([]);

  readonly loadingClients = signal(true);
  readonly loadingTandas = signal(true);
  readonly clientsError = signal<string | null>(null);
  readonly tandasError = signal<string | null>(null);

  // Estado persistido en localStorage
  readonly activeWheelId = signal<WheelId>('group-1');
  readonly groupSize = signal<number>(20);
  readonly minTandas = signal<number>(2);
  readonly soundEnabled = signal<boolean>(true);
  readonly discardedByWheel = signal<Record<WheelId, DrawnEntry[]>>(createEmptyDiscardedMap());

  // Estado de interfaz
  readonly settingsOpen = signal(false);
  readonly rosterTab = signal<'drawn' | 'remaining'>('drawn');
  readonly rosterSearch = signal('');
  readonly isSpinning = signal(false);
  readonly liveMode = signal(false);
  readonly liveDrawnOpen = signal(false);
  readonly pendingReveal = signal<PendingReveal | null>(null);

  readonly loadingInitial = computed(
    () => this.loadingClients() && this.allClients().length === 0
  );

  private readonly purchaseGroups = computed(() =>
    buildPurchaseWheelGroups(this.allClients(), this.groupSize())
  );

  private readonly tandaParticipants = computed(() =>
    buildTandaWheelParticipants(this.tandaCandidates())
  );

  readonly wheels = computed<WheelViewModel[]>(() => {
    const groups = this.purchaseGroups();
    const tandaList = this.tandaParticipants();
    const discardedMap = this.discardedByWheel();

    return WHEEL_CATALOG.map(meta => {
      const allParticipants = meta.id === 'tandas' ? tandaList : groups[meta.id];
      const drawnEntries = discardedMap[meta.id] ?? [];
      const remainingParticipants = getRemainingParticipants(allParticipants, drawnEntries);

      return {
        ...meta,
        allParticipants,
        remainingParticipants,
        drawnEntries,
        totalCount: allParticipants.length,
        remainingCount: remainingParticipants.length,
        drawnCount: drawnEntries.length,
        loading: meta.id === 'tandas' ? this.loadingTandas() : this.loadingClients(),
        error: meta.id === 'tandas' ? this.tandasError() : this.clientsError()
      };
    });
  });

  readonly activeWheel = computed<WheelViewModel>(() => {
    const id = this.activeWheelId();
    return this.wheels().find(w => w.id === id) ?? this.wheels()[0];
  });

  readonly nextWheel = computed<WheelViewModel | null>(() => {
    const idx = WHEEL_IDS.indexOf(this.activeWheelId());
    if (idx < 0 || idx >= WHEEL_IDS.length - 1) return null;
    const nextId = WHEEL_IDS[idx + 1];
    return this.wheels().find(w => w.id === nextId) ?? null;
  });

  /**
   * Mantiene visible el gajo recién premiado detrás del modal de celebración hasta pulsar "Continuar",
   * aunque el descarte ya se guardó en localStorage al instante de detenerse.
   */
  readonly wheelDisplayParticipants = computed<WheelParticipant[]>(() => {
    const wheel = this.activeWheel();
    const reveal = this.pendingReveal();
    if (!reveal || reveal.wheelId !== wheel.id) {
      return wheel.remainingParticipants;
    }

    const alreadyIncluded = wheel.remainingParticipants.some(
      p => p.clientId === reveal.entry.clientId
    );
    if (alreadyIncluded) return wheel.remainingParticipants;

    const discardedWithoutReveal = wheel.drawnEntries.filter(
      e => e.clientId !== reveal.entry.clientId
    );
    return getRemainingParticipants(wheel.allParticipants, discardedWithoutReveal);
  });

  readonly activeDrawnReversed = computed(() => {
    const list = this.activeWheel().drawnEntries;
    return list
      .map((entry, idx) => ({ entry, order: idx + 1 }))
      .reverse();
  });

  readonly filteredRemainingParticipants = computed(() => {
    const query = this.rosterSearch().trim().toLowerCase();
    const list = this.activeWheel().remainingParticipants;
    if (!query) return list;
    return list.filter(person => person.name.toLowerCase().includes(query));
  });

  readonly totalDiscardedCount = computed(() =>
    WHEEL_IDS.reduce((sum, id) => sum + (this.discardedByWheel()[id]?.length ?? 0), 0)
  );

  ngOnInit(): void {
    this.restoreSession();
    this.loadClients();
    this.loadTandaCandidates();
  }

  @HostListener('window:keydown.escape')
  onEscapeKey(): void {
    if (this.pendingReveal()) {
      this.confirmReveal();
      return;
    }
    if (this.liveMode() && !this.isSpinning()) {
      this.exitLiveMode();
    }
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement && this.liveMode() && this.enteredNativeFullscreen) {
      this.enteredNativeFullscreen = false;
      this.liveMode.set(false);
    }
  }

  private enteredNativeFullscreen = false;

  // ── Carga de datos ──

  private loadClients(): void {
    this.loadingClients.set(true);
    this.clientsError.set(null);
    this.api.getClients().subscribe({
      next: clients => {
        this.allClients.set(clients);
        this.loadingClients.set(false);
      },
      error: () => {
        this.clientsError.set('Revisa tu conexión e intenta nuevamente.');
        this.loadingClients.set(false);
      }
    });
  }

  private loadTandaCandidates(): void {
    this.loadingTandas.set(true);
    this.tandasError.set(null);
    this.raffleService
      .getTandaCandidates({
        minTandas: this.minTandas(),
        useWeightedRandom: false
      })
      .subscribe({
        next: res => {
          this.tandaCandidates.set(res.candidates ?? []);
          this.loadingTandas.set(false);
        },
        error: () => {
          this.tandasError.set('No se pudo consultar la lista de tandas.');
          this.loadingTandas.set(false);
        }
      });
  }

  refreshAllData(): void {
    if (this.isSpinning()) return;
    this.loadClients();
    this.loadTandaCandidates();
    this.toast.info('Actualizando listas...');
  }

  retryActiveWheelLoad(): void {
    if (this.activeWheelId() === 'tandas') {
      this.loadTandaCandidates();
    } else {
      this.loadClients();
    }
  }

  // ── Navegación entre las 4 ruletas ──

  selectWheel(id: WheelId): void {
    if (this.isSpinning() || this.activeWheelId() === id) return;
    this.pendingReveal.set(null);
    this.activeWheelId.set(id);
    this.rosterSearch.set('');
    this.persistSession();
  }

  toggleSettings(): void {
    this.settingsOpen.update(open => !open);
  }

  toggleSound(): void {
    this.soundEnabled.update(on => !on);
    this.persistSession();
  }

  // ── Ajustes de N y mínimo de tandas ──

  adjustGroupSize(delta: number): void {
    this.setGroupSize(this.groupSize() + delta);
  }

  onGroupSizeChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.setGroupSize(Number(input.value));
    input.value = String(this.groupSize());
  }

  setGroupSize(nextValue: number): void {
    if (this.isSpinning()) return;
    const clamped = clampGroupSize(nextValue);
    if (clamped === this.groupSize()) return;
    this.groupSize.set(clamped);
    this.persistSession();
  }

  adjustMinTandas(delta: number): void {
    this.setMinTandas(this.minTandas() + delta);
  }

  onMinTandasChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.setMinTandas(Number(input.value));
    input.value = String(this.minTandas());
  }

  private setMinTandas(nextValue: number): void {
    if (this.isSpinning()) return;
    const clamped = clampMinTandas(nextValue);
    if (clamped === this.minTandas()) return;
    this.minTandas.set(clamped);
    this.persistSession();
    this.loadTandaCandidates();
  }

  // ── Giro, revelación y descarte automático ──

  triggerSpin(): void {
    if (this.isSpinning() || this.pendingReveal()) return;
    const wheelComp = this.liveMode() ? this.liveWheel : this.mainWheel;
    wheelComp?.spin();
  }

  onSpinStateChange(spinning: boolean): void {
    this.isSpinning.set(spinning);
  }

  onWinnerLanded(winner: WheelParticipant): void {
    const wheel = this.activeWheel();
    const entry: DrawnEntry = {
      clientId: winner.clientId,
      name: winner.name,
      drawnAt: new Date().toISOString()
    };

    // Descartar inmediatamente y guardar en localStorage para no perder avance si recarga
    this.discardedByWheel.update(map => {
      const current = map[wheel.id] ?? [];
      if (current.some(item => item.clientId === entry.clientId)) {
        return map;
      }
      return {
        ...map,
        [wheel.id]: [...current, entry]
      };
    });
    this.persistSession();

    this.pendingReveal.set({
      wheelId: wheel.id,
      wheelLabel: wheel.label,
      entry
    });

    this.fireConfetti();
  }

  confirmReveal(): void {
    this.pendingReveal.set(null);
    this.mainWheel?.clearHighlight();
    this.liveWheel?.clearHighlight();
  }

  undoReveal(): void {
    const reveal = this.pendingReveal();
    if (!reveal) return;
    this.restoreParticipant(reveal.wheelId, reveal.entry.clientId, false);
    this.pendingReveal.set(null);
    this.mainWheel?.clearHighlight();
    this.liveWheel?.clearHighlight();
    this.toast.info(`${reveal.entry.name} volvió a la ruleta`);
  }

  restoreParticipant(wheelId: WheelId, clientId: number, notify: boolean = true): void {
    if (this.isSpinning()) return;
    let restoredName = '';

    this.discardedByWheel.update(map => {
      const current = map[wheelId] ?? [];
      const found = current.find(item => item.clientId === clientId);
      if (found) restoredName = found.name;
      return {
        ...map,
        [wheelId]: current.filter(item => item.clientId !== clientId)
      };
    });
    this.persistSession();

    if (notify && restoredName) {
      this.toast.info(`${restoredName} volvió a la ruleta`);
    }
  }

  discardManually(wheelId: WheelId, participant: WheelParticipant): void {
    if (this.isSpinning()) return;
    const entry: DrawnEntry = {
      clientId: participant.clientId,
      name: participant.name,
      drawnAt: new Date().toISOString()
    };

    this.discardedByWheel.update(map => {
      const current = map[wheelId] ?? [];
      if (current.some(item => item.clientId === entry.clientId)) return map;
      return {
        ...map,
        [wheelId]: [...current, entry]
      };
    });
    this.persistSession();
  }

  resetWheel(wheelId: WheelId): void {
    if (this.isSpinning()) return;
    const label = WHEEL_CATALOG.find(w => w.id === wheelId)?.label ?? 'esta ruleta';
    if (!confirm(`¿Reiniciar ${label} y volver a poner todos sus nombres en la rueda?`)) return;

    this.pendingReveal.set(null);
    this.discardedByWheel.update(map => ({
      ...map,
      [wheelId]: []
    }));
    this.persistSession();
    this.toast.success(`${label} reiniciada ✨`);
  }

  resetAllWheels(): void {
    if (this.isSpinning()) return;
    if (!confirm('¿Reiniciar las 4 ruletas y devolver todos los nombres?')) return;

    this.pendingReveal.set(null);
    this.discardedByWheel.set(createEmptyDiscardedMap());
    this.persistSession();
    this.toast.success('Todas las ruletas reiniciadas ✨');
  }

  // ── Modo Pantalla Live ──

  enterLiveMode(): void {
    if (this.isSpinning()) return;
    this.liveDrawnOpen.set(false);
    this.liveMode.set(true);

    if (typeof document !== 'undefined' && document.documentElement.requestFullscreen) {
      document.documentElement
        .requestFullscreen()
        .then(() => {
          this.enteredNativeFullscreen = true;
        })
        .catch(() => {
          this.enteredNativeFullscreen = false;
        });
    }
  }

  exitLiveMode(): void {
    if (this.isSpinning()) return;
    this.liveMode.set(false);
    this.liveDrawnOpen.set(false);

    if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
      this.enteredNativeFullscreen = false;
      void document.exitFullscreen().catch(() => {});
    }
  }

  // ── Persistencia en localStorage ──

  private getBrowserStorage(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  private restoreSession(): void {
    const saved = loadPersistedSession(this.getBrowserStorage());
    this.activeWheelId.set(saved.activeWheelId);
    this.groupSize.set(saved.groupSize);
    this.minTandas.set(saved.minTandas);
    this.soundEnabled.set(saved.soundEnabled);
    this.discardedByWheel.set(saved.discardedByWheel);
  }

  private persistSession(): void {
    savePersistedSession(this.getBrowserStorage(), {
      version: 1,
      activeWheelId: this.activeWheelId(),
      groupSize: this.groupSize(),
      minTandas: this.minTandas(),
      soundEnabled: this.soundEnabled(),
      discardedByWheel: this.discardedByWheel(),
      updatedAt: new Date().toISOString()
    });
  }

  // ── Confeti coquette ──

  private fireConfetti(): void {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const colors = ['#ff5fa2', '#ec4899', '#c084fc', '#ffcf56', '#ffffff'];
    confetti({
      particleCount: 95,
      spread: 75,
      origin: { y: 0.58 },
      colors,
      zIndex: 260
    });

    window.setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 55,
        origin: { x: 0.08, y: 0.65 },
        colors,
        zIndex: 260
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 55,
        origin: { x: 0.92, y: 0.65 },
        colors,
        zIndex: 260
      });
    }, 220);
  }
}
