import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import {
    OrdenLugares, PedidoParaRanking, RuletaCandidata, RuletaClienta, RuletaJuego, TAMANO_RULETA, azar, rankearCompradoras,
    siguienteGiro
} from '../../features/admin/ruletas/ruletas.util';

export interface RuletasEstado {
    v: 1;
    anio: number;
    /** Momento en que se congeló la lista. Null = todavía en preparación. */
    cerradaEn: string | null;
    clientas: RuletaClienta[];
    excluidas: number[];
    ruletas: RuletaJuego[];
    orden: OrdenLugares;
    ritmo: 'show' | 'rapido';
    nombre: 'completo' | 'corto';
    numeros: boolean;
    sonido: boolean;
}

const LLAVE = 'rb-ruletas-top60-v1';
const PAGINA = 1000;

function estadoInicial(): RuletasEstado {
    return {
        v: 1, anio: 2026, cerradaEn: null, clientas: [], excluidas: [],
        ruletas: [0, 1, 2].map(() => ({ giros: 10, ganadoras: 3, premios: [], salidas: [] })),
        orden: 'desc', ritmo: 'show', nombre: 'completo', numeros: true, sonido: true
    };
}

/**
 * Rifa de las 3 ruletas del top 60. La lista cerrada, los premios y los resultados viven en este navegador,
 * para que una recarga a media transmisión no pierda ni repita un giro.
 */
@Injectable({ providedIn: 'root' })
export class RuletasService {
    private readonly api = inject(ApiService);

    readonly estado = signal<RuletasEstado>(this.leer());
    /** False si el navegador no dejó guardar (modo privado o sin espacio). */
    readonly seGuarda = signal(true);

    actualizar(cambio: Partial<RuletasEstado>): void {
        this.estado.update(e => ({ ...e, ...cambio }));
        try {
            localStorage.setItem(LLAVE, JSON.stringify(this.estado()));
            this.seGuarda.set(true);
        } catch {
            this.seGuarda.set(false);
        }
    }

    actualizarRuleta(indice: number, cambio: Partial<RuletaJuego>): void {
        this.actualizar({ ruletas: this.estado().ruletas.map((r, i) => (i === indice ? { ...r, ...cambio } : r)) });
    }

    clientasDe(ruleta: number): RuletaClienta[] {
        return this.estado().clientas.slice(ruleta * TAMANO_RULETA, (ruleta + 1) * TAMANO_RULETA);
    }

    hayResultados(): boolean {
        return this.estado().ruletas.some(r => r.salidas.length > 0);
    }

    borrarResultados(): void {
        this.actualizar({ ruletas: this.estado().ruletas.map(r => ({ ...r, salidas: [] })) });
    }

    /** Decide quién sale entre las que quedan, todas con la misma oportunidad, y lo guarda antes de animar. */
    sortear(ruleta: number): RuletaClienta | null {
        const juego = this.estado().ruletas[ruleta];
        const giro = siguienteGiro(juego, this.estado().orden);
        const quedan = this.clientasDe(ruleta).filter(c => !juego.salidas.some(s => s.clienteId === c.id));
        if (!giro || !quedan.length) return null;
        const elegida = quedan[azar(quedan.length)];
        this.actualizarRuleta(ruleta, {
            salidas: [...juego.salidas, { clienteId: elegida.id, lugar: giro.lugar, fecha: new Date().toISOString() }]
        });
        return elegida;
    }

    /** Lee los pedidos entregados del año, mes por mes, y devuelve a todas las compradoras ordenadas. */
    async cargarCompradoras(anio: number, avance: (hechos: number, total: number) => void): Promise<{ lista: RuletaCandidata[]; pedidos: number }> {
        const hoy = new Date();
        const meses = hoy.getFullYear() > anio ? 12 : hoy.getMonth() + 1;
        const pedidos: PedidoParaRanking[] = [];
        let hechos = 0;
        avance(0, meses);
        for (let mes = 1; mes <= meses; mes += 3) {
            const lote = Array.from({ length: Math.min(3, meses - mes + 1) }, (_, i) => mes + i);
            await Promise.all(lote.map(async m => {
                pedidos.push(...await this.pedidosDelMes(anio, m));
                avance(++hechos, meses);
            }));
        }
        const lista = rankearCompradoras(pedidos, anio);
        return { lista, pedidos: lista.reduce((s, c) => s + c.pedidos, 0) };
    }

    private async pedidosDelMes(anio: number, mes: number): Promise<PedidoParaRanking[]> {
        const dos = (n: number) => String(n).padStart(2, '0');
        const desde = `${anio}-${dos(mes)}-01`;
        // El API corta por día UTC: diciembre se extiende al 1 de enero para no perder la tarde del 31.
        const hasta = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${dos(mes)}-${dos(new Date(anio, mes, 0).getDate())}`;
        const porId = new Map<number, PedidoParaRanking>();
        for (let pagina = 1; ; pagina++) {
            const r = await firstValueFrom(this.api.getOrdersPaged(pagina, PAGINA, 'Delivered', undefined, undefined, desde, hasta));
            r.items.forEach(p => porId.set(p.id, p));
            if (pagina * PAGINA >= r.totalCount || !r.items.length) {
                if (porId.size < r.totalCount) throw new Error(`Faltaron pedidos de ${desde}: ${porId.size} de ${r.totalCount}`);
                return [...porId.values()];
            }
        }
    }

    private leer(): RuletasEstado {
        const base = estadoInicial();
        try {
            const guardado = JSON.parse(localStorage.getItem(LLAVE) ?? 'null') as RuletasEstado | null;
            if (guardado?.v !== 1 || guardado.ruletas?.length !== 3) return base;
            // Lo guardado antes de poder elegir cuántas ganan no trae `ganadoras`: eran 3.
            return { ...base, ...guardado, ruletas: guardado.ruletas.map((r, i) => ({ ...base.ruletas[i], ...r })) };
        } catch {
            return base;
        }
    }
}
