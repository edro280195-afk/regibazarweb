import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, inject, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import confetti from 'canvas-confetti';
import { RuletasService } from '../../../core/services/ruletas.service';
import { EntradaRueda, RuletaRuedaComponent } from './ruleta-rueda.component';
import { RuletasSonido } from './ruletas-sonido';
import {
    RULETAS, RuletaClienta, TAMANO_RULETA, limitarGiros, lugaresDe, nombreCorto, nombreLugar, nombreParaRebanada, palabraLugar,
    resumenGiros, siguienteGiro
} from './ruletas.util';

type Vista = 'portada' | 'lista' | 'ruleta' | 'final';

interface Revelacion {
    lugar: number;
    nombre: string;
    numero: number;
    premio: string;
    palabras: { letra: string; retraso: string }[][];
    tamano: string;
}

const espera = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** El show público: telón, lista de las 60, tres ruletas y cuadro de ganadoras. Nunca muestra montos. */
@Component({
    selector: 'app-ruletas-show',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [NgTemplateOutlet, RuletaRuedaComponent],
    templateUrl: './ruletas-show.component.html',
    styleUrls: ['./ruletas-escenario.css', './ruletas-show.component.css']
})
export class RuletasShowComponent implements OnDestroy {
    private readonly rifa = inject(RuletasService);
    readonly salir = output<void>();

    readonly ruletas = RULETAS;
    readonly maximo = TAMANO_RULETA;
    readonly nombreLugar = nombreLugar;
    readonly palabraLugar = palabraLugar;
    readonly resumen = resumenGiros;
    readonly destellos = Array.from({ length: 16 }, (_, i) => ({ left: (i * 61 + 7) % 96, top: (i * 37 + 16) % 74, lado: 14 + i * 7 % 26, retraso: -i * 0.43 }));

    readonly estado = this.rifa.estado;
    readonly vista = signal<Vista>('portada');
    readonly actual = signal(this.primeraPendiente());
    readonly abierto = signal(false);
    readonly intermedio = signal(false);
    readonly ocupado = signal(false);
    readonly girando = signal(false);
    readonly cerca = signal(false);
    readonly flecha = signal<RuletaClienta | null>(null);
    readonly fuera = signal<RuletaClienta | null>(null);
    readonly revelada = signal<Revelacion | null>(null);
    readonly copiado = signal('');

    /** El sorteo se guarda antes de animar; estas banderas evitan adelantar el resultado en pantalla. */
    private readonly ocultaTablero = signal(false);
    private readonly ocultaRueda = signal(false);

    private readonly rueda = viewChild(RuletaRuedaComponent);
    private readonly podio = viewChild<ElementRef<HTMLElement>>('podio');
    private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
    private readonly sonido = new RuletasSonido();
    private readonly calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
    private bloqueo: WakeLockSentinel | null = null;
    private vivo = true;
    private readonly alVolver = () => { if (document.visibilityState === 'visible') void this.mantenerPantalla(); };

    readonly juego = computed(() => this.estado().ruletas[this.actual()]);
    readonly salidas = computed(() => this.juego().salidas.slice(0, this.ocultaTablero() ? -1 : undefined));
    readonly turno = computed(() => siguienteGiro({ ...this.juego(), salidas: this.salidas() }, this.estado().orden));
    readonly quedan = computed(() => TAMANO_RULETA - this.salidas().length);
    /** Lugares por ruleta, según cuántas ganan en cada una. */
    readonly lugares = computed(() => this.estado().ruletas.map(lugaresDe));
    readonly porGanar = computed(() => this.estado().ruletas.reduce((s, r) => s + r.ganadoras, 0));
    readonly total = computed(() => this.estado().ruletas.reduce((s, r) => s + r.salidas.filter(x => x.lugar).length, 0));

    readonly entradas = computed<EntradaRueda[]>(() => {
        const idas = new Set(this.juego().salidas.slice(0, this.ocultaRueda() ? -1 : undefined).map(s => s.clienteId));
        return this.clientas(this.actual())
            .filter(c => !idas.has(c.id))
            .map(c => ({ id: c.id, numero: c.numero, texto: nombreParaRebanada(this.nombre(c)) }));
    });

    constructor() {
        this.sonido.activo = this.estado().sonido;
        document.addEventListener('visibilitychange', this.alVolver);
        afterRenderEffect(() => this.enfocarLugar());
    }

    ngOnDestroy(): void {
        this.vivo = false;
        document.removeEventListener('visibilitychange', this.alVolver);
        void this.bloqueo?.release().catch(() => undefined);
        this.sonido.cerrar();
        confetti.reset();
    }

    clientas(ruleta: number): (RuletaClienta & { numero: number })[] {
        return this.rifa.clientasDe(ruleta).map((c, i) => ({ ...c, numero: ruleta * TAMANO_RULETA + i + 1 }));
    }

    nombre(c: RuletaClienta): string {
        return this.estado().nombre === 'corto' ? nombreCorto(c.nombre) : c.nombre;
    }

    numeroDe(c: RuletaClienta): number {
        return this.estado().clientas.findIndex(x => x.id === c.id) + 1;
    }

    /** Lugar ganado, 0 si salió sin premio, null si sigue en juego. */
    resultado(ruleta: number, id: number): number | null {
        const salidas = ruleta === this.actual() ? this.salidas() : this.estado().ruletas[ruleta].salidas;
        const salida = salidas.find(s => s.clienteId === id);
        return salida ? salida.lugar ?? 0 : null;
    }

    ganadora(ruleta: number, lugar: number): RuletaClienta | undefined {
        const salidas = ruleta === this.actual() ? this.salidas() : this.estado().ruletas[ruleta].salidas;
        const salida = salidas.find(s => s.lugar === lugar);
        return salida && this.estado().clientas.find(c => c.id === salida.clienteId);
    }

    cambiarGiros(paso: number): void {
        if (this.juego().salidas.length || this.ocupado()) return;
        this.rifa.actualizarRuleta(this.actual(), { giros: limitarGiros(this.juego().giros + paso, this.juego().ganadoras) });
    }

    alternarSonido(): void {
        this.sonido.activo = !this.sonido.activo;
        this.rifa.actualizar({ sonido: this.sonido.activo });
        if (this.sonido.activo) this.sonido.tic();
    }

    async abrirTelon(): Promise<void> {
        if (this.ocupado()) return;
        this.sonido.preparar();
        this.vista.set('lista');
        void this.mantenerPantalla();
        await this.mover(true);
    }

    async irARuleta(ruleta: number): Promise<void> {
        if (this.ocupado() || this.vista() === 'portada' || (this.vista() === 'ruleta' && ruleta === this.actual())) return;
        this.ocupado.set(true);
        await this.mover(false);
        this.actual.set(ruleta);
        this.flecha.set(null);
        this.fuera.set(null);
        this.vista.set('ruleta');
        this.intermedio.set(true);
        this.sonido.presentacion();
        await espera(this.rapido() ? 500 : 1700);
        this.intermedio.set(false);
        this.ocupado.set(false);
        await this.mover(true);
    }

    async irAlFinal(): Promise<void> {
        if (this.ocupado()) return;
        this.ocupado.set(true);
        await this.mover(false);
        this.vista.set('final');
        await this.mover(true);
        this.sonido.fanfarria();
        this.celebrar(2);
        this.ocupado.set(false);
    }

    async girar(): Promise<void> {
        const rueda = this.rueda();
        const turno = this.turno();
        if (this.ocupado() || !rueda || !turno) return;
        this.ocupado.set(true);
        this.sonido.preparar();
        this.fuera.set(null);

        const entradas = this.entradas();
        this.ocultaTablero.set(true);
        this.ocultaRueda.set(true);
        const elegida = this.rifa.sortear(this.actual());
        const indice = entradas.findIndex(e => e.id === elegida?.id);
        if (!elegida || indice < 0) {
            this.mostrarTodo();
            this.ocupado.set(false);
            return;
        }

        const gana = turno.lugar !== null;
        const ms = this.rapido() ? 2200 : gana ? 10000 : 6000;
        const porId = new Map(this.clientas(this.actual()).map(c => [c.id, c]));
        let ultimo = -1;
        let latido = 0;
        this.girando.set(true);
        await rueda.girar(indice, {
            ms, vueltas: this.rapido() ? 3 : gana ? 7 : 5,
            paso: (i, avance) => {
                if (i !== ultimo) {
                    if (ultimo >= 0) this.sonido.tic();
                    ultimo = i;
                    this.flecha.set(porId.get(entradas[i].id) ?? null);
                }
                if (gana && !this.rapido() && avance > 0.66) {
                    this.cerca.set(true);
                    if (avance * ms - latido > 820) { latido = avance * ms; this.sonido.latido(); }
                }
            }
        });
        if (!this.vivo) return;
        this.girando.set(false);
        await espera(this.rapido() ? 250 : gana ? 700 : 350);
        this.cerca.set(false);

        if (turno.lugar) {
            this.revelar(elegida, turno.lugar);
            return;
        }
        this.sonido.fuera();
        this.fuera.set(elegida);
        this.flecha.set(null);
        this.ocultaTablero.set(false);
        await espera(this.rapido() ? 200 : 900);
        await rueda.sacar(indice);
        this.ocultaRueda.set(false);
        this.ocupado.set(false);
    }

    async continuar(): Promise<void> {
        const id = this.juego().salidas.at(-1)?.clienteId;
        const indice = this.entradas().findIndex(e => e.id === id);
        this.revelada.set(null);
        this.flecha.set(null);
        this.ocultaTablero.set(false);
        if (this.turno() && indice >= 0) await this.rueda()?.sacar(indice);
        this.ocultaRueda.set(false);
        this.ocupado.set(false);
    }

    pedirSalida(): void { if (!this.ocupado()) this.dialogo().nativeElement.showModal(); }

    cerrarDialogo(): void { this.dialogo().nativeElement.close(); }

    async copiarGanadoras(): Promise<void> {
        const texto = this.ruletas.map((r, i) => [`Ruleta ${r.nombre} (${r.rango})`, ...this.lugares()[i].map(l => {
            const g = this.ganadora(i, l);
            const premio = this.estado().ruletas[i].premios[l - 1]?.trim();
            return `${nombreLugar(l)}: ${g?.nombre ?? 'por salir'}${premio ? ` - ${premio}` : ''}`;
        })].join('\n')).join('\n\n');
        try {
            await navigator.clipboard.writeText(texto);
            this.copiado.set('Lista copiada');
        } catch {
            this.copiado.set('No se pudo copiar. Toma una captura de pantalla.');
        }
    }

    private rapido(): boolean { return this.calma || this.estado().ritmo === 'rapido'; }

    private primeraPendiente(): number {
        const i = this.rifa.estado().ruletas.findIndex(r => r.salidas.length < r.giros);
        return i < 0 ? 2 : i;
    }

    /** Con más de 3 lugares el podio se desliza: deja a la vista el que se está jugando. */
    private enfocarLugar(): void {
        const podio = this.podio()?.nativeElement;
        if (!this.turno() || !podio) return;
        const li = podio.querySelector<HTMLElement>('.sigue') ?? (podio.firstElementChild as HTMLElement | null);
        if (!li) return;
        podio.scrollTo({
            left: li.offsetLeft - (podio.clientWidth - li.offsetWidth) / 2, top: li.offsetTop - (podio.clientHeight - li.offsetHeight) / 2,
            behavior: this.calma ? 'auto' : 'smooth'
        });
    }

    private mostrarTodo(): void {
        this.ocultaTablero.set(false);
        this.ocultaRueda.set(false);
    }

    private async mover(abrir: boolean): Promise<void> {
        this.abierto.set(abrir);
        this.sonido.telon();
        await espera(this.calma ? 30 : 1500);
    }

    private revelar(c: RuletaClienta, lugar: number): void {
        const nombre = this.nombre(c);
        const larga = Math.max(...nombre.split(' ').map(p => p.length));
        let n = 0;
        this.revelada.set({
            lugar, nombre, numero: this.numeroDe(c),
            premio: this.juego().premios[lugar - 1]?.trim() ?? '',
            palabras: nombre.split(' ').map(p => [...p].map(letra => ({ letra, retraso: `${(0.35 + ++n * 0.045).toFixed(2)}s` }))),
            tamano: `min(${nombre.length > 24 ? 'clamp(36px,8vw,92px)' : 'clamp(48px,11.5vw,132px)'}, ${Math.floor(88 / (larga * 0.6))}vw)`
        });
        this.sonido.fanfarria();
        this.celebrar(1);
    }

    private celebrar(tandas: number): void {
        const corazon = confetti.shapeFromPath({ path: 'M0 9C-10 2-9-7-4-7-1-7 0-4 0-3 0-4 1-7 4-7 9-7 10 2 0 9Z' });
        for (let t = 0; t < tandas; t++) {
            for (const x of [0, 1]) {
                setTimeout(() => this.vivo && void confetti({
                    particleCount: 90, angle: x ? 122 : 58, spread: 62, startVelocity: Math.min(75, innerHeight / 12),
                    origin: { x, y: 0.78 }, ticks: 320, scalar: 1.25, zIndex: 400, disableForReducedMotion: true,
                    shapes: [corazon, 'star', 'circle', 'square'],
                    colors: ['#ffffff', '#ffb3d3', '#ff5fa2', '#ffe08a', '#d9a9f7', '#fff3cf']
                }), t * 900);
            }
        }
    }

    private async mantenerPantalla(): Promise<void> {
        if (this.vista() === 'portada' && !this.bloqueo) return;
        try { this.bloqueo = await navigator.wakeLock?.request('screen') ?? null; } catch { this.bloqueo = null; }
    }
}
