import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RuletasEstado, RuletasService } from '../../../core/services/ruletas.service';
import {
    RULETAS, RuletaCandidata, RuletaClienta, TAMANO_RULETA, TOTAL_CLIENTAS, limitarGanadoras, limitarGiros, lugaresDe,
    nombreLugar, pareceMostrador, posiblesDuplicadas, resumenGiros
} from './ruletas.util';

/** Pantalla privada: arma la lista de las 60, premios y giros. Aquí sí se ven montos. */
@Component({
    selector: 'app-ruletas-preparar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink],
    templateUrl: './ruletas-preparar.component.html',
    styleUrl: './ruletas-preparar.component.css'
})
export class RuletasPrepararComponent {
    readonly rifa = inject(RuletasService);
    readonly iniciar = output<void>();

    readonly ruletas = RULETAS;
    readonly maximo = TAMANO_RULETA;
    readonly lugares = lugaresDe;
    readonly nombreLugar = nombreLugar;
    readonly resumen = resumenGiros;
    readonly mostrador = pareceMostrador;
    readonly estado = this.rifa.estado;
    readonly cargando = signal(false);
    readonly avance = signal('');
    readonly error = signal('');
    readonly pedidos = signal(0);
    readonly confirmaBorrar = signal(false);
    private readonly candidatas = signal<RuletaCandidata[]>([]);

    readonly cerrada = computed(() => !!this.estado().cerradaEn);
    readonly giros = computed(() => this.estado().ruletas.reduce((s, r) => s + r.salidas.length, 0));
    readonly elegibles = computed(() => this.candidatas().filter(c => !this.estado().excluidas.includes(c.id)));
    readonly quitadas = computed(() => this.candidatas().filter(c => this.estado().excluidas.includes(c.id)));
    readonly lista = computed<RuletaClienta[]>(() => (this.cerrada() ? this.estado().clientas : this.elegibles().slice(0, TOTAL_CLIENTAS)));
    readonly siguientes = computed(() => (this.cerrada() ? [] : this.elegibles().slice(TOTAL_CLIENTAS, TOTAL_CLIENTAS + 5)));
    readonly duplicadas = computed(() => (this.cerrada() ? [] : posiblesDuplicadas(this.elegibles())));
    readonly completa = computed(() => this.lista().length === TOTAL_CLIENTAS);
    readonly sinPremio = computed(() => this.estado().ruletas.flatMap(r => lugaresDe(r).filter(l => !r.premios[l - 1]?.trim())).length);

    constructor() {
        if (!this.cerrada()) void this.cargar();
    }

    async cargar(): Promise<void> {
        if (this.cargando()) return;
        this.cargando.set(true);
        this.error.set('');
        try {
            const { lista, pedidos } = await this.rifa.cargarCompradoras(this.estado().anio, (hechos, total) =>
                this.avance.set(hechos ? `Leyendo pedidos: ${hechos} de ${total} meses` : 'Conectando con el servidor'));
            this.candidatas.set(lista);
            this.pedidos.set(pedidos);
        } catch {
            this.error.set('No se pudieron leer todos los pedidos. Revisa tu conexión e inténtalo otra vez.');
        } finally {
            this.cargando.set(false);
        }
    }

    tramo(ruleta: number): RuletaClienta[] {
        return this.lista().slice(ruleta * TAMANO_RULETA, (ruleta + 1) * TAMANO_RULETA);
    }

    quitar(id: number): void { this.rifa.actualizar({ excluidas: [...this.estado().excluidas, id] }); }

    regresar(id: number): void { this.rifa.actualizar({ excluidas: this.estado().excluidas.filter(x => x !== id) }); }

    premio(ruleta: number, lugar: number): string { return this.estado().ruletas[ruleta].premios[lugar - 1] ?? ''; }

    cambiarPremio(ruleta: number, lugar: number, texto: string): void {
        const antes = this.estado().ruletas[ruleta].premios;
        const premios = Array.from({ length: Math.max(antes.length, lugar) }, (_, i) => (i === lugar - 1 ? texto : antes[i] ?? ''));
        this.rifa.actualizarRuleta(ruleta, { premios });
    }

    cambiarGiros(ruleta: number, paso: number): void {
        const { giros, ganadoras } = this.estado().ruletas[ruleta];
        this.rifa.actualizarRuleta(ruleta, { giros: limitarGiros(giros + paso, ganadoras) });
    }

    /** Los giros se respetan; solo suben si ya no alcanzan para todas las ganadoras. */
    cambiarGanadoras(ruleta: number, paso: number): void {
        const juego = this.estado().ruletas[ruleta];
        const ganadoras = limitarGanadoras(juego.ganadoras + paso);
        this.rifa.actualizarRuleta(ruleta, { ganadoras, giros: limitarGiros(juego.giros, ganadoras) });
    }

    opcion(cambio: Partial<RuletasEstado>): void { this.rifa.actualizar(cambio); }

    /** Congela las 60 para que un pedido entregado durante el live no mueva los lugares. */
    abrirShow(): void {
        if (!this.completa()) return;
        if (!this.cerrada()) {
            this.rifa.actualizar({
                cerradaEn: new Date().toISOString(),
                clientas: this.lista().map(({ id, nombre, compras, pedidos }) => ({ id, nombre, compras, pedidos }))
            });
        }
        this.iniciar.emit();
    }

    rehacerLista(): void {
        this.rifa.actualizar({ cerradaEn: null, clientas: [] });
        void this.cargar();
    }

    borrarResultados(): void {
        if (!this.confirmaBorrar()) {
            this.confirmaBorrar.set(true);
            return;
        }
        this.rifa.borrarResultados();
        this.confirmaBorrar.set(false);
    }
}
