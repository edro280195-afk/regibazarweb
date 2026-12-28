import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  TAU,
  WheelParticipant,
  computeSpinTargetRotation,
  getSliceIndexAtPointer,
  pickUniformRandomIndex
} from '../roulette-session.util';

export type WheelAccent = 'pink' | 'rose' | 'lilac' | 'tandas';

interface SliceStyle {
  bg: string;
  ink: string;
}

const SLICE_PALETTES: Record<WheelAccent, readonly SliceStyle[]> = {
  pink: [
    { bg: '#ff5fa2', ink: '#ffffff' },
    { bg: '#fff1f8', ink: '#581845' },
    { bg: '#e9d5ff', ink: '#581845' },
    { bg: '#ff96c5', ink: '#581845' },
    { bg: '#fef3c7', ink: '#6b3600' },
    { bg: '#db2777', ink: '#ffffff' }
  ],
  rose: [
    { bg: '#f43f5e', ink: '#ffffff' },
    { bg: '#fff1f2', ink: '#581845' },
    { bg: '#fbcfe8', ink: '#581845' },
    { bg: '#fb7185', ink: '#ffffff' },
    { bg: '#f3e8ff', ink: '#581845' },
    { bg: '#be185d', ink: '#ffffff' }
  ],
  lilac: [
    { bg: '#a855f7', ink: '#ffffff' },
    { bg: '#faf5ff', ink: '#581845' },
    { bg: '#fbcfe8', ink: '#581845' },
    { bg: '#c084fc', ink: '#ffffff' },
    { bg: '#fff1f8', ink: '#581845' },
    { bg: '#7e22ce', ink: '#ffffff' }
  ],
  tandas: [
    { bg: '#d946ef', ink: '#ffffff' },
    { bg: '#fdf4ff', ink: '#581845' },
    { bg: '#ff7eb6', ink: '#581845' },
    { bg: '#9333ea', ink: '#ffffff' },
    { bg: '#fef3c7', ink: '#6b3600' },
    { bg: '#ec4899', ink: '#ffffff' }
  ]
};

const RIM_BULB_COLORS = ['#ff5fa2', '#ffd452', '#c084fc', '#ff94c2', '#fde68a'];

@Component({
  selector: 'app-roulette-wheel',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rw-wrap" [class.is-large]="large()">
      <div class="rw-stage" #stageHost>
        <canvas
          #wheelCanvas
          class="rw-canvas"
          [class.is-clickable]="!isSpinning() && !disabled() && participants().length > 0"
          role="img"
          [attr.aria-label]="'Ruleta con ' + participants().length + ' nombres'"
          (click)="onCanvasClick()"
        ></canvas>
      </div>

      <div class="rw-ticker" [class.is-spinning]="isSpinning()" aria-live="polite">
        @if (participants().length === 0) {
          <span>✨ Ya salieron todos los nombres de esta ruleta</span>
        } @else if (isSpinning()) {
          <span class="rw-ticker-dot">▶</span>
          <span class="rw-ticker-name">{{ currentTickerName() || 'Girando...' }}</span>
        } @else if (lastLandedName()) {
          <span>🎀 Último nombre: <strong>{{ lastLandedName() }}</strong></span>
        } @else {
          <span>Toca la ruleta o el botón para girar</span>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .rw-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      width: 100%;
    }

    .rw-stage {
      position: relative;
      width: min(100%, 420px);
      aspect-ratio: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto;
    }

    .rw-wrap.is-large .rw-stage {
      width: min(100%, 540px, 58svh);
    }

    .rw-canvas {
      width: 100%;
      height: 100%;
      display: block;
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
    }

    .rw-canvas.is-clickable {
      cursor: pointer;
    }

    .rw-ticker {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      max-width: 100%;
      min-height: 38px;
      padding: 0.45rem 1rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.92);
      border: 1.5px solid #f2b4d3;
      box-shadow: 0 6px 16px rgba(184, 25, 98, 0.08);
      color: #6b1d4c;
      font-size: 0.86rem;
      font-weight: 700;
      text-align: center;
      transition: transform 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
    }

    .rw-ticker.is-spinning {
      background: linear-gradient(135deg, #fff0f8, #f5ebff);
      border-color: #ec4899;
      color: #831843;
      transform: scale(1.03);
    }

    .rw-ticker-dot {
      color: #ec4899;
      font-size: 0.78rem;
      flex-shrink: 0;
    }

    .rw-ticker-name {
      font-weight: 800;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: min(74vw, 320px);
    }
  `
})
export class RouletteWheelComponent implements AfterViewInit, OnDestroy {
  private readonly ngZone = inject(NgZone);

  participants = input<WheelParticipant[]>([]);
  accent = input<WheelAccent>('pink');
  soundEnabled = input<boolean>(true);
  disabled = input<boolean>(false);
  large = input<boolean>(false);

  spinStateChange = output<boolean>();
  winnerLanded = output<WheelParticipant>();

  readonly isSpinning = signal(false);
  readonly currentTickerName = signal('');
  readonly lastLandedName = signal('');

  @ViewChild('wheelCanvas') private canvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('stageHost') private stageRef?: ElementRef<HTMLDivElement>;

  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private audioCtx: AudioContext | null = null;

  private cssSize = 340;
  private rotation = 0;
  private startRotation = 0;
  private targetRotation = 0;
  private spinStartTime = 0;
  private spinDuration = 5400;
  private targetIndex = -1;
  private lastSliceUnderPointer = -1;
  private flapperAngle = 0;
  private flapperVel = 0;
  private highlightIndex = -1;
  private activeSpinSnapshot: WheelParticipant[] = [];
  private reducedMotion = false;
  private lastSignature = '';

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    effect(() => {
      const list = this.participants();
      const accent = this.accent();
      this.large();
      const signature = `${accent}:${list.map(p => p.clientId).join(',')}`;

      if (!this.isSpinning()) {
        if (signature !== this.lastSignature) {
          this.lastSignature = signature;
          this.highlightIndex = -1;
          this.lastLandedName.set('');
          this.currentTickerName.set('');
        }
        queueMicrotask(() => {
          this.resizeCanvas();
          this.drawFrame(performance.now());
        });
      }
    });
  }

  ngAfterViewInit(): void {
    this.resizeCanvas();
    this.setupResizeObserver();
    this.startRenderLoop();
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
  }

  onCanvasClick(): void {
    if (this.disabled() || this.isSpinning()) return;
    this.spin();
  }

  clearHighlight(): void {
    this.highlightIndex = -1;
  }

  /**
   * Inicia un giro de la ruleta eligiendo aleatoriamente entre los participantes actuales.
   */
  spin(): boolean {
    if (this.isSpinning() || this.disabled()) return false;

    const currentItems = this.participants();
    if (currentItems.length === 0) return false;

    const pickedIndex = pickUniformRandomIndex(currentItems.length);
    if (pickedIndex < 0) return false;

    this.activeSpinSnapshot = [...currentItems];
    this.targetIndex = pickedIndex;
    this.highlightIndex = -1;
    this.lastLandedName.set('');

    const extraTurns = this.reducedMotion ? 2 : 7 + pickUniformRandomIndex(3);
    const offsetFraction = 0.24 + Math.random() * 0.52;
    this.startRotation = this.rotation;
    this.targetRotation = computeSpinTargetRotation(
      this.rotation,
      pickedIndex,
      currentItems.length,
      extraTurns,
      offsetFraction
    );
    this.spinDuration = this.reducedMotion ? 900 : 5200 + Math.floor(Math.random() * 700);
    this.spinStartTime = performance.now();
    this.lastSliceUnderPointer = getSliceIndexAtPointer(this.rotation, currentItems.length);

    this.ensureAudioReady();
    this.isSpinning.set(true);
    this.spinStateChange.emit(true);

    const initialUnderPointer = currentItems[this.lastSliceUnderPointer];
    if (initialUnderPointer) {
      this.currentTickerName.set(initialUnderPointer.name);
    }

    return true;
  }

  private setupResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined' || !this.stageRef) return;
    this.resizeObserver = new ResizeObserver(() => {
      this.resizeCanvas();
      this.drawFrame(performance.now());
    });
    this.resizeObserver.observe(this.stageRef.nativeElement);
  }

  private resizeCanvas(): void {
    const canvas = this.canvasRef?.nativeElement;
    const stage = this.stageRef?.nativeElement;
    if (!canvas || !stage) return;

    const rect = stage.getBoundingClientRect();
    const size = Math.max(240, Math.round(Math.min(rect.width || 340, rect.height || rect.width || 340)));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    this.cssSize = size;
    const pixelSize = Math.round(size * dpr);
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }

    this.ctx = canvas.getContext('2d');
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  private startRenderLoop(): void {
    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number) => {
        this.stepPhysics(now);
        this.drawFrame(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  private stepPhysics(now: number): void {
    // Resorte amortiguado para la aguja superior
    const stiffness = 0.24;
    const damping = 0.72;
    this.flapperVel = (this.flapperVel - this.flapperAngle * stiffness) * damping;
    this.flapperAngle += this.flapperVel;
    if (Math.abs(this.flapperAngle) < 0.002 && Math.abs(this.flapperVel) < 0.002) {
      this.flapperAngle = 0;
      this.flapperVel = 0;
    }

    if (!this.isSpinning()) return;

    const items = this.activeSpinSnapshot;
    const elapsed = now - this.spinStartTime;
    const t = Math.min(1, Math.max(0, elapsed / this.spinDuration));
    const eased = 1 - Math.pow(1 - t, 4.15);
    this.rotation = this.startRotation + (this.targetRotation - this.startRotation) * eased;

    if (items.length > 0) {
      const curIdx = getSliceIndexAtPointer(this.rotation, items.length);
      if (curIdx !== this.lastSliceUnderPointer && curIdx >= 0) {
        this.lastSliceUnderPointer = curIdx;
        this.flapperAngle = -0.44;
        this.flapperVel = 0.05;
        this.playTickSound();
        const label = items[curIdx]?.name ?? '';
        if (label !== this.currentTickerName()) {
          this.ngZone.run(() => this.currentTickerName.set(label));
        }
      }
    }

    if (t >= 1) {
      this.rotation = ((this.targetRotation % TAU) + TAU) % TAU;
      const landedIdx = this.targetIndex;
      const winner = items[landedIdx];
      this.highlightIndex = landedIdx;
      this.playWinChord();

      this.ngZone.run(() => {
        this.isSpinning.set(false);
        this.spinStateChange.emit(false);
        if (winner) {
          this.lastLandedName.set(winner.name);
          this.currentTickerName.set(winner.name);
          this.winnerLanded.emit(winner);
        }
      });
    }
  }

  private drawFrame(now: number): void {
    const g = this.ctx;
    if (!g) return;

    const items = this.isSpinning() ? this.activeSpinSnapshot : this.participants();
    const size = this.cssSize;
    const cx = size / 2;
    const cy = size / 2 + 8;
    const outerR = size * 0.445;
    const rimThickness = Math.max(12, Math.round(size * 0.038));
    const wheelR = outerR - rimThickness;
    const accent = this.accent();
    const palette = SLICE_PALETTES[accent];

    g.clearRect(0, 0, size, size);

    // Sombra base suave
    g.save();
    g.fillStyle = 'rgba(158, 21, 84, 0.16)';
    g.beginPath();
    g.ellipse(cx, cy + outerR + 4, outerR * 0.72, Math.max(8, size * 0.028), 0, 0, TAU);
    g.fill();
    g.restore();

    // Aro exterior satinado coquette
    const rimGrad = g.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    if (accent === 'tandas') {
      rimGrad.addColorStop(0, '#fdf4ff');
      rimGrad.addColorStop(0.5, '#e879f9');
      rimGrad.addColorStop(1, '#9333ea');
    } else if (accent === 'lilac') {
      rimGrad.addColorStop(0, '#faf5ff');
      rimGrad.addColorStop(0.5, '#c084fc');
      rimGrad.addColorStop(1, '#7e22ce');
    } else if (accent === 'rose') {
      rimGrad.addColorStop(0, '#fff1f2');
      rimGrad.addColorStop(0.5, '#fda4af');
      rimGrad.addColorStop(1, '#be185d');
    } else {
      rimGrad.addColorStop(0, '#ffffff');
      rimGrad.addColorStop(0.5, '#ffb8dc');
      rimGrad.addColorStop(1, '#db2777');
    }

    g.save();
    g.fillStyle = rimGrad;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, outerR, 0, TAU);
    g.fill();
    g.stroke();
    g.restore();

    // Foquitos pastel en el bisel
    const bulbCount = 24;
    const chaseSpeed = this.reducedMotion ? 0 : this.isSpinning() ? 0.017 : 0.0028;
    const bulbRadius = Math.max(2.4, size * 0.0075);
    const bulbRingR = outerR - rimThickness * 0.5;

    for (let i = 0; i < bulbCount; i++) {
      const ang = (i / bulbCount) * TAU;
      const bx = cx + Math.cos(ang) * bulbRingR;
      const by = cy + Math.sin(ang) * bulbRingR;
      const wave = chaseSpeed === 0 ? 0.8 : 0.55 + 0.45 * Math.sin(now * chaseSpeed - i * 0.78);
      const bulbColor = RIM_BULB_COLORS[i % RIM_BULB_COLORS.length];

      g.save();
      g.fillStyle = bulbColor;
      g.globalAlpha = 0.22 + wave * 0.48;
      g.beginPath();
      g.arc(bx, by, bulbRadius * 1.9, 0, TAU);
      g.fill();

      g.globalAlpha = 1;
      g.fillStyle = wave > 0.74 ? '#ffffff' : bulbColor;
      g.beginPath();
      g.arc(bx, by, bulbRadius, 0, TAU);
      g.fill();
      g.restore();
    }

    // Interior de la ruleta
    if (items.length === 0) {
      const emptyGrad = g.createRadialGradient(cx, cy, 8, cx, cy, wheelR);
      emptyGrad.addColorStop(0, '#ffffff');
      emptyGrad.addColorStop(1, '#ffe3f0');
      g.fillStyle = emptyGrad;
      g.beginPath();
      g.arc(cx, cy, wheelR, 0, TAU);
      g.fill();

      g.strokeStyle = '#f6cde0';
      g.lineWidth = 2;
      g.setLineDash([6, 5]);
      g.beginPath();
      g.arc(cx, cy, wheelR - 14, 0, TAU);
      g.stroke();
      g.setLineDash([]);

      g.fillStyle = '#831843';
      g.font = `800 ${Math.round(size * 0.048)}px Quicksand, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('¡Salieron todas!', cx, cy - 10);

      g.fillStyle = '#9e5c85';
      g.font = `600 ${Math.round(size * 0.034)}px Quicksand, sans-serif`;
      g.fillText('Cambia de ruleta o reinicia', cx, cy + 16);
    } else {
      const n = items.length;
      const sliceAngle = TAU / n;
      const hubR = Math.max(24, wheelR * 0.19);
      const textMaxW = Math.max(40, wheelR - hubR - 22);
      const fontSize = this.computeFontSize(n, wheelR);

      for (let i = 0; i < n; i++) {
        const startA = this.rotation + i * sliceAngle;
        const endA = startA + sliceAngle;
        const midA = startA + sliceAngle / 2;
        const style = this.pickSliceStyle(palette, i, n);

        g.save();
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, wheelR, startA, endA);
        g.closePath();
        g.fillStyle = style.bg;
        g.fill();

        if (this.highlightIndex === i) {
          const pulse = this.reducedMotion ? 0.3 : 0.2 + 0.18 * Math.sin(now * 0.012);
          g.fillStyle = `rgba(255, 245, 190, ${pulse.toFixed(3)})`;
          g.fill();
          g.strokeStyle = '#ffcf56';
          g.lineWidth = 3.5;
          g.stroke();
        } else {
          g.strokeStyle = '#ffffff';
          g.lineWidth = n > 1 ? 1.9 : 3;
          g.stroke();
        }
        g.restore();

        // Nombre radial centrado en la rebanada
        g.save();
        g.translate(cx, cy);
        g.rotate(midA);
        g.fillStyle = style.ink;
        g.font = `700 ${fontSize}px Quicksand, sans-serif`;
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        const text = this.fitText(g, items[i].name, textMaxW);
        g.fillText(text, wheelR - 14, 0.5);
        g.restore();
      }

      // Brillo satinado superior sutil
      const gloss = g.createRadialGradient(cx - wheelR * 0.28, cy - wheelR * 0.3, 6, cx, cy, wheelR);
      gloss.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
      gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
      gloss.addColorStop(1, 'rgba(88, 24, 69, 0.09)');
      g.fillStyle = gloss;
      g.beginPath();
      g.arc(cx, cy, wheelR, 0, TAU);
      g.fill();

      // Clavijas doradas en los bordes de cada gajo
      const pegOuterR = n > 28 ? 2.6 : 3.4;
      const pegInnerR = n > 28 ? 1.5 : 2.0;
      for (let i = 0; i < n; i++) {
        const pegA = this.rotation + i * sliceAngle;
        const px = cx + Math.cos(pegA) * (wheelR - 2.5);
        const py = cy + Math.sin(pegA) * (wheelR - 2.5);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(px, py, pegOuterR, 0, TAU);
        g.fill();
        g.fillStyle = '#f5a623';
        g.beginPath();
        g.arc(px, py, pegInnerR, 0, TAU);
        g.fill();
      }

      // Medallón central Regi Bazar
      const hubGrad = g.createLinearGradient(cx - hubR, cy - hubR, cx + hubR, cy + hubR);
      if (accent === 'tandas' || accent === 'lilac') {
        hubGrad.addColorStop(0, '#f5d0fe');
        hubGrad.addColorStop(0.5, '#c084fc');
        hubGrad.addColorStop(1, '#7e22ce');
      } else {
        hubGrad.addColorStop(0, '#ff9ece');
        hubGrad.addColorStop(0.5, '#ff4d94');
        hubGrad.addColorStop(1, '#b81962');
      }

      g.save();
      g.shadowColor = 'rgba(131, 24, 67, 0.3)';
      g.shadowBlur = 12;
      g.fillStyle = hubGrad;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(cx, cy, hubR, 0, TAU);
      g.fill();
      g.stroke();
      g.restore();

      // Texto RB / brillo en el centro
      g.save();
      g.fillStyle = '#ffffff';
      g.font = `800 ${Math.max(10, Math.round(hubR * 0.42))}px Alice, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('REGI', cx, cy - hubR * 0.16);
      g.font = `700 ${Math.max(8, Math.round(hubR * 0.27))}px Quicksand, sans-serif`;
      g.fillStyle = '#fff5d6';
      g.fillText('BAZAR', cx, cy + hubR * 0.24);
      g.restore();
    }

    // Aguja física a las 12 en punto
    const pivotX = cx;
    const pivotY = cy - outerR + 3;
    const ptrScale = Math.max(0.88, Math.min(1.22, size / 360));

    g.save();
    g.translate(pivotX, pivotY);
    g.scale(ptrScale, ptrScale);
    g.rotate(this.flapperAngle);
    g.shadowColor = 'rgba(88, 24, 69, 0.32)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;

    const ptrGrad = g.createLinearGradient(0, -4, 0, 30);
    ptrGrad.addColorStop(0, '#ffcf56');
    ptrGrad.addColorStop(0.45, '#ff5fa2');
    ptrGrad.addColorStop(1, '#9e1554');
    g.fillStyle = ptrGrad;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(0, 30);
    g.quadraticCurveTo(13, 9, 10, -4);
    g.quadraticCurveTo(0, -10, -10, -4);
    g.quadraticCurveTo(-13, 9, 0, 30);
    g.closePath();
    g.fill();
    g.stroke();

    g.shadowColor = 'transparent';
    g.fillStyle = '#fff9db';
    g.beginPath();
    g.arc(0, 1, 4.2, 0, TAU);
    g.fill();
    g.restore();
  }

  private computeFontSize(count: number, wheelR: number): number {
    const scale = wheelR / 155;
    let base: number;
    if (count <= 6) base = 14.5;
    else if (count <= 12) base = 13;
    else if (count <= 18) base = 11.8;
    else if (count <= 22) base = 11;
    else if (count <= 28) base = 10;
    else base = 9;
    return Math.max(8.5, Math.min(18, Math.round(base * scale * 10) / 10));
  }

  private pickSliceStyle(palette: readonly SliceStyle[], index: number, total: number): SliceStyle {
    const len = palette.length;
    let ci = index % len;
    if (total > 1 && index === total - 1 && ci === 0) {
      ci = len >= 3 ? 2 : 1;
    }
    return palette[ci];
  }

  private fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
    if (ctx.measureText(text).width <= maxW) return text;
    let trimmed = text;
    while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxW) {
      trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed.trim()}…`;
  }

  private ensureAudioReady(): void {
    if (!this.soundEnabled() || typeof window === 'undefined') return;
    try {
      if (!this.audioCtx) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) {
          this.audioCtx = new AudioCtor();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // Silencioso si el navegador bloquea audio
    }
  }

  private playTickSound(): void {
    if (!this.soundEnabled() || !this.audioCtx) return;
    try {
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.032);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // ignore audio errors
    }
  }

  private playWinChord(): void {
    if (!this.soundEnabled() || !this.audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        if (!this.audioCtx) return;
        const now = this.audioCtx.currentTime + i * 0.075;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.48);
      });
    } catch {
      // ignore audio errors
    }
  }
}
