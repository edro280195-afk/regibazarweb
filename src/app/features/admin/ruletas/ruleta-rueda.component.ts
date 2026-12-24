import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, input, signal, viewChild } from '@angular/core';
import { azar } from './ruletas.util';

export interface EntradaRueda {
    id: number;
    numero: number;
    texto: string;
}

interface OpcionesGiro {
    ms: number;
    vueltas: number;
    paso: (indice: number, avance: number) => void;
}

const LADO = 1200;
const C = LADO / 2;
const VUELTA = Math.PI * 2;
const RADIO = 486;
const PALETAS = [
    ['#b8125a', '#fff3f8', '#ff8fbe', '#ffe6ad'],
    ['#d4256f', '#fff6fa', '#ffaacd', '#ffdbe9'],
    ['#8a45b8', '#fcf5ff', '#d8b4f2', '#ffcfe3']
];
const ARO = [['#ff8fbe', '#e0337f', '#9a0d4c'], ['#ff8fbe', '#e0337f', '#9a0d4c'], ['#d9a9f7', '#9a55c9', '#662a8e']];

/** Dibuja y mueve una ruleta. No decide quién gana: recibe el índice ya sorteado y se detiene ahí. */
@Component({
    selector: 'app-ruleta-rueda',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <canvas #aro width="1200" height="1200"></canvas>
        <canvas #disco width="1200" height="1200" role="img" aria-label="Ruleta con los nombres de las participantes"></canvas>
        <canvas #focosA class="foco" width="1200" height="1200"></canvas>
        <canvas #focosB class="foco b" width="1200" height="1200"></canvas>
        <div class="brillo"></div>
        <div class="centro"><svg viewBox="0 0 120 100" aria-hidden="true"><use [attr.href]="'#rm' + ruleta()"></use></svg></div>
        <div class="flecha"><svg viewBox="0 0 120 112" aria-hidden="true">
            <g #punta class="punta"><path d="M60 110C50 92 45 82 45 70a15 15 0 0 1 30 0c0 12-5 22-15 40Z" fill="url(#rau)" stroke="#a86f16" stroke-width="2.5"/><circle cx="60" cy="71" r="7" fill="#e02b7b" stroke="#fff3cf" stroke-width="2"/></g>
            <use href="#rm1" width="120" height="100" y="-14"></use></svg></div>`,
    styles: [`
        :host{position:relative;display:block;aspect-ratio:1;border-radius:50%}
        canvas{position:absolute;inset:0;width:100%;height:100%}
        canvas:nth-of-type(2){will-change:transform}
        .foco{animation:foco 1.5s steps(1) infinite}.foco.b{animation-delay:-.75s}
        :host(.girando) .foco{animation-duration:.36s}:host(.girando) .foco.b{animation-delay:-.18s}
        @keyframes foco{0%{opacity:1}50%{opacity:0}}
        .brillo{position:absolute;inset:9%;border-radius:50%;background:radial-gradient(60% 42% at 38% 20%,#ffffff42,#fff0 70%);pointer-events:none}
        .centro{position:absolute;inset:41.5%;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 38% 30%,#fff,#ffe0ed 62%,#f7a9cb);border:max(3px,.7vmin) solid #e2ae4a;box-shadow:0 0 0 2px #ffe9b3,0 5px 14px #4a0a2e66}
        .centro svg{width:68%;height:auto;display:block}
        .flecha{position:absolute;left:50%;top:-12.5%;width:27%;margin-left:-13.5%;filter:drop-shadow(0 5px 5px #4a0a2e59)}
        .flecha svg{width:100%;overflow:visible;display:block}
        .punta{transform-box:fill-box;transform-origin:50% 12%}
        @media(prefers-reduced-motion:reduce){.foco{animation:none}}
    `]
})
export class RuletaRuedaComponent implements OnDestroy {
    readonly ruleta = input.required<number>();
    readonly entradas = input.required<EntradaRueda[]>();
    readonly numeros = input(true);

    private readonly aro = viewChild.required<ElementRef<HTMLCanvasElement>>('aro');
    private readonly disco = viewChild.required<ElementRef<HTMLCanvasElement>>('disco');
    private readonly focosA = viewChild.required<ElementRef<HTMLCanvasElement>>('focosA');
    private readonly focosB = viewChild.required<ElementRef<HTMLCanvasElement>>('focosB');
    private readonly punta = viewChild.required<ElementRef<SVGGElement>>('punta');
    private readonly fuente = signal(false);
    private rotacion = 0;
    private vivo = true;

    constructor() {
        document.fonts?.load('700 40px Quicksand').catch(() => undefined).then(() => this.fuente.set(true));
        afterRenderEffect(() => this.dibujarAro(this.ruleta()));
        afterRenderEffect(() => {
            this.fuente();
            this.dibujarDisco(this.entradas(), this.entradas().map(() => 1));
            this.rotar(0);
        });
    }

    ngOnDestroy(): void { this.vivo = false; }

    /** Gira hasta que la flecha apunte a `indice`, en un punto cualquiera de su rebanada. */
    async girar(indice: number, { ms, vueltas, paso }: OpcionesGiro): Promise<void> {
        const n = this.entradas().length;
        const ancho = 360 / n;
        const desvio = (azar(1001) / 1000 - 0.5) * ancho * 0.84;
        const inicio = this.rotacion % 360;
        const final = vueltas * 360 + (((-indice * ancho + desvio - inicio) % 360) + 360) % 360;
        let ultimo = -1;
        let golpe = 0;
        await this.animar(ms, x => {
            const y = x < 0.05 ? 0 : (x - 0.05) / 0.95;
            const impulso = x < 0.05 ? -9 * Math.sin(x / 0.05 * Math.PI / 2) : -9 * (1 - Math.min(1, y * 8));
            this.rotar(inicio + impulso + final * (1 - (1 - y) ** 2.8));
            const actual = this.bajoLaFlecha(n);
            if (actual !== ultimo) {
                golpe = ultimo < 0 ? 0 : 1;
                ultimo = actual;
            }
            paso(actual, x);
            golpe *= 0.86;
            this.punta().nativeElement.style.transform = `rotate(${golpe * 20}deg)`;
        });
        this.punta().nativeElement.style.transform = '';
    }

    /** Cierra la rebanada de quien salió y regresa la ruleta a su posición. */
    async sacar(indice: number): Promise<void> {
        const entradas = this.entradas();
        if (entradas.length < 2) return;
        const inicio = ((this.rotacion % 360) + 360) % 360;
        const destino = inicio > 180 ? 360 : 0;
        await this.animar(900, x => {
            const e = x * x * (3 - 2 * x);
            this.rotar(inicio + (destino - inicio) * e);
            this.dibujarDisco(entradas, entradas.map((_, i) => (i === indice ? 1 - e : 1)));
        });
    }

    private bajoLaFlecha(n: number): number {
        return Math.round((((-this.rotacion % 360) + 360) % 360) / (360 / n)) % n;
    }

    private rotar(grados: number): void {
        this.rotacion = grados;
        this.disco().nativeElement.style.transform = `rotate(${grados}deg)`;
    }

    private animar(ms: number, cuadro: (avance: number) => void): Promise<void> {
        return new Promise(listo => {
            const t0 = performance.now();
            const seguir = (t: number) => {
                if (!this.vivo) return listo();
                const x = Math.min(1, Math.max(0, (t - t0) / ms));
                cuadro(x);
                if (x < 1) requestAnimationFrame(seguir); else listo();
            };
            requestAnimationFrame(seguir);
        });
    }

    private dibujarAro(ruleta: number): void {
        const c = this.aro().nativeElement.getContext('2d')!;
        const n = 40;
        const punto = (i: number, r: number): [number, number] => [C + Math.cos(i / n * VUELTA) * r, C + Math.sin(i / n * VUELTA) * r];
        const circulo = (ctx: CanvasRenderingContext2D, [x, y]: [number, number], r: number) => { ctx.beginPath(); ctx.arc(x, y, r, 0, VUELTA); };
        c.clearRect(0, 0, LADO, LADO);
        c.strokeStyle = '#f3a4c9';
        c.lineWidth = 4;
        for (let i = 0; i < n; i++) { c.fillStyle = '#fff'; circulo(c, punto(i, 553), 45); c.fill(); c.stroke(); }
        circulo(c, [C, C], 556); c.fill();
        c.fillStyle = '#f7b4d1';
        for (let i = 0; i < n; i++) { circulo(c, punto(i, 571), 8); c.fill(); }
        const saten = c.createLinearGradient(0, 60, 0, LADO - 60);
        ARO[ruleta].forEach((color, i) => saten.addColorStop(i / 2, color));
        c.strokeStyle = saten; c.lineWidth = 54; circulo(c, [C, C], 519); c.stroke();
        const oro = c.createLinearGradient(100, 0, LADO - 100, LADO);
        [[0, '#fff3cf'], [0.4, '#e2ae4a'], [0.6, '#fff0c4'], [1, '#a86f16']].forEach(([p, color]) => oro.addColorStop(p as number, color as string));
        c.strokeStyle = oro; c.lineWidth = 11;
        for (const r of [548, 488]) { circulo(c, [C, C], r); c.stroke(); }
        const luces = [this.focosA(), this.focosB()].map(l => l.nativeElement.getContext('2d')!);
        luces.forEach(l => l.clearRect(0, 0, LADO, LADO));
        for (let i = 0; i < n; i++) {
            const [x, y] = punto(i + 0.5, 519);
            const perla = c.createRadialGradient(x - 5, y - 6, 1, x, y, 15);
            perla.addColorStop(0, '#fff'); perla.addColorStop(0.6, '#ffe9f3'); perla.addColorStop(1, '#d987ae');
            c.fillStyle = perla; circulo(c, [x, y], 14); c.fill();
            const l = luces[i % 2];
            const halo = l.createRadialGradient(x, y, 2, x, y, 34);
            halo.addColorStop(0, '#fff'); halo.addColorStop(0.35, '#fff6d6'); halo.addColorStop(1, '#fff0c400');
            l.fillStyle = halo; circulo(l, [x, y], 34); l.fill();
        }
    }

    private dibujarDisco(entradas: EntradaRueda[], pesos: number[]): void {
        const c = this.disco().nativeElement.getContext('2d')!;
        const colores = PALETAS[this.ruleta()];
        const total = pesos.reduce((a, b) => a + b, 0);
        c.clearRect(0, 0, LADO, LADO);
        if (!entradas.length) return;
        const arranque = -pesos[0] / total * VUELTA / 2 - VUELTA / 4;
        let a = arranque;
        entradas.forEach((entrada, i) => {
            const arco = pesos[i] / total * VUELTA;
            const tono = entrada.numero % 4;
            c.fillStyle = colores[tono];
            c.beginPath(); c.moveTo(C, C); c.arc(C, C, RADIO, a, a + arco); c.closePath(); c.fill();
            c.save();
            c.translate(C, C);
            c.rotate(a + arco / 2);
            if (pesos[i] < 1) c.globalAlpha = Math.max(0, pesos[i] * 2 - 1);
            c.font = '700 48px Quicksand,sans-serif';
            const letra = Math.min(48, 48 * 284 / c.measureText(entrada.texto).width);
            c.font = `700 ${letra}px Quicksand,sans-serif`;
            c.fillStyle = tono === 0 ? '#fff' : '#4a0a2e';
            c.textAlign = 'right';
            c.textBaseline = 'middle';
            c.fillText(entrada.texto, 410, 2);
            c.fillStyle = tono === 0 ? '#ffe9b3' : '#fff';
            c.strokeStyle = '#e2ae4a';
            c.lineWidth = 4;
            c.beginPath(); c.arc(446, 0, this.numeros() ? 28 : 17, 0, VUELTA); c.fill(); c.stroke();
            if (this.numeros()) {
                c.translate(446, 0);
                c.rotate(VUELTA / 4);
                c.fillStyle = '#4a0a2e';
                c.textAlign = 'center';
                c.font = '700 32px Quicksand,sans-serif';
                c.fillText(String(entrada.numero), 0, 2);
            }
            c.restore();
            a += arco;
        });
        a = arranque;
        c.strokeStyle = '#e2ae4a';
        c.lineWidth = 4;
        if (entradas.length > 1) {
            for (const peso of pesos) {
                c.beginPath(); c.moveTo(C, C); c.lineTo(C + Math.cos(a) * RADIO, C + Math.sin(a) * RADIO); c.stroke();
                a += peso / total * VUELTA;
            }
        }
        const sombra = c.createRadialGradient(C, C, 330, C, C, RADIO);
        sombra.addColorStop(0, '#4a0a2e00');
        sombra.addColorStop(1, '#4a0a2e30');
        c.fillStyle = sombra;
        c.beginPath(); c.arc(C, C, RADIO, 0, VUELTA); c.fill();
    }
}
