import { OrderSummaryDto } from '../../../core/models';

/** Tres ruletas de 20: la 0 lleva a las que más compraron, la 2 a las del 41 al 60. */
export const TAMANO_RULETA = 20;
export const TOTAL_CLIENTAS = 60;

export const RULETAS = [
    { nombre: 'Corona', rango: '1 al 20' },
    { nombre: 'Moño', rango: '21 al 40' },
    { nombre: 'Corazón', rango: '41 al 60' }
] as const;

export type OrdenLugares = 'asc' | 'desc';

export interface RuletaClienta {
    id: number;
    nombre: string;
    compras: number;
    pedidos: number;
}

export interface RuletaCandidata extends RuletaClienta {
    telefono: string;
}

/** Resultado de un giro. `lugar` null = la clienta salió sin premio. */
export interface RuletaSalida {
    clienteId: number;
    lugar: number | null;
    fecha: string;
}

export interface RuletaJuego {
    /** Total de giros: primero las que quedan fuera y al final las ganadoras. */
    giros: number;
    ganadoras: number;
    /** Un premio por lugar. Puede traer más textos que ganadoras si se bajó la cantidad. */
    premios: string[];
    salidas: RuletaSalida[];
}

export type PedidoParaRanking = Pick<
    OrderSummaryDto,
    'id' | 'clientId' | 'clientName' | 'clientPhone' | 'status' | 'createdAt' | 'subtotal' | 'discountAmount'
>;

/** El año se cuenta en hora de Nuevo Laredo (UTC-6 en enero), no en UTC. */
function limitesDelAnio(anio: number): [number, number] {
    return [Date.parse(`${anio}-01-01T00:00:00-06:00`), Date.parse(`${anio + 1}-01-01T00:00:00-06:00`)];
}

function fechaUtc(valor: string): number {
    return Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(valor) ? valor : `${valor}Z`);
}

/**
 * Ordena a las clientas por dinero comprado en pedidos entregados del año.
 * Cuenta productos menos descuentos; el envío no suma. Un pedido repetido entre páginas cuenta una vez.
 */
export function rankearCompradoras(pedidos: PedidoParaRanking[], anio: number): RuletaCandidata[] {
    const [desde, hasta] = limitesDelAnio(anio);
    const vistos = new Set<number>();
    const porClienta = new Map<number, RuletaCandidata>();

    for (const pedido of pedidos) {
        if (vistos.has(pedido.id)) continue;
        vistos.add(pedido.id);
        const creado = fechaUtc(pedido.createdAt);
        if (pedido.status !== 'Delivered' || pedido.clientId == null || !(creado >= desde && creado < hasta)) continue;

        const compra = Math.max(0, pedido.subtotal - (pedido.discountAmount ?? 0));
        const clienta = porClienta.get(pedido.clientId);
        if (clienta) {
            clienta.compras += compra;
            clienta.pedidos++;
        } else {
            porClienta.set(pedido.clientId, {
                id: pedido.clientId,
                nombre: limpiarNombre(pedido.clientName),
                telefono: (pedido.clientPhone ?? '').replace(/\D/g, '').slice(-10),
                compras: compra,
                pedidos: 1
            });
        }
    }

    return [...porClienta.values()]
        .filter(c => c.compras > 0)
        .sort((a, b) => b.compras - a.compras || b.pedidos - a.pedidos || a.nombre.localeCompare(b.nombre, 'es') || a.id - b.id);
}

/** Quita espacios dobles y suaviza los nombres guardados todo en mayúsculas o minúsculas. */
export function limpiarNombre(nombre: string): string {
    const limpio = (nombre ?? '').replace(/\s+/g, ' ').trim();
    if (limpio !== limpio.toUpperCase() && limpio !== limpio.toLowerCase()) return limpio;
    return limpio.toLocaleLowerCase('es').replace(/(^|[\s.-])(\p{L})/gu, (_, antes, letra) => antes + letra.toLocaleUpperCase('es'));
}

const clave = (nombre: string) =>
    nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');

/** Clientas que parecen ser la misma (mismo nombre o mismo teléfono) y que juntas podrían entrar a las 60. */
export function posiblesDuplicadas(candidatas: RuletaCandidata[]): RuletaCandidata[][] {
    const corte = candidatas[TOTAL_CLIENTAS - 1]?.compras ?? 0;
    const grupos = new Map<string, RuletaCandidata[]>();
    for (const c of candidatas) {
        for (const llave of [`n:${clave(c.nombre)}`, c.telefono.length === 10 ? `t:${c.telefono}` : '']) {
            if (llave.length > 2) grupos.set(llave, [...(grupos.get(llave) ?? []), c]);
        }
    }
    const unicos = new Map<string, RuletaCandidata[]>();
    for (const grupo of grupos.values()) {
        if (grupo.length > 1 && grupo.reduce((s, c) => s + c.compras, 0) >= corte) {
            unicos.set(grupo.map(c => c.id).sort((a, b) => a - b).join(), grupo);
        }
    }
    return [...unicos.values()];
}

/** Nombres que suelen ser ventas de mostrador y no una clienta real. */
export function pareceMostrador(nombre: string): boolean {
    return /\b(mostrador|publico|general|efectivo|ventas?|tienda|cliente|clienta|prueba|test|regi ?bazar)\b/.test(
        nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    );
}

/** Entero parejo entre 0 y n-1, con azar criptográfico y sin sesgo de módulo. */
export function azar(n: number): number {
    const valor = new Uint32Array(1);
    const limite = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(valor); while (valor[0] >= limite);
    return valor[0] % n;
}

export function perdedorasDe(juego: RuletaJuego): number {
    return Math.max(0, juego.giros - juego.ganadoras);
}

/** Qué se juega en el siguiente giro: null si la ruleta terminó; lugar null si la que salga queda fuera. */
export function siguienteGiro(juego: RuletaJuego, orden: OrdenLugares): { numero: number; lugar: number | null } | null {
    const hechos = juego.salidas.length;
    if (hechos >= juego.giros) return null;
    if (hechos < perdedorasDe(juego)) return { numero: hechos + 1, lugar: null };
    const libres = lugaresDe(juego).filter(l => !juego.salidas.some(s => s.lugar === l));
    return { numero: hechos + 1, lugar: orden === 'asc' ? libres[0] : libres[libres.length - 1] };
}

export function lugaresDe(juego: RuletaJuego): number[] {
    return Array.from({ length: juego.ganadoras }, (_, i) => i + 1);
}

export function limitarGanadoras(ganadoras: number): number {
    return Math.min(TAMANO_RULETA, Math.max(1, Math.round(ganadoras) || 1));
}

/** Nunca menos giros que ganadoras ni más que clientas en la ruleta. */
export function limitarGiros(giros: number, ganadoras: number): number {
    return Math.min(TAMANO_RULETA, Math.max(ganadoras, Math.round(giros) || ganadoras));
}

export function resumenGiros(juego: RuletaJuego): string {
    const fuera = perdedorasDe(juego);
    const ganan = juego.ganadoras === 1 ? '1 gana' : `${juego.ganadoras} ganan`;
    return fuera ? `${fuera} ${fuera === 1 ? 'queda' : 'quedan'} fuera y ${ganan}` : `Nadie queda fuera, ${ganan}`;
}

const ABREVIADO = ['1er', '2do', '3er', '4to', '5to', '6to', '7mo', '8vo', '9no', '10mo'];
const ORDINAL = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];

export function nombreLugar(lugar: number): string {
    return ABREVIADO[lugar - 1] ? `${ABREVIADO[lugar - 1]} lugar` : `Lugar ${lugar}`;
}

export function palabraLugar(lugar: number): string {
    return ORDINAL[lugar - 1] ? `${ORDINAL[lugar - 1]} lugar` : `Lugar ${lugar}`;
}

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'los', 'ma', 'ma.', 'maria', 'maría', 'y']);

/** Versión corta para la rebanada; la placa siempre muestra el nombre completo. */
export function nombreParaRebanada(nombre: string): string {
    if (nombre.length <= 18) return nombre;
    const corto: string[] = [];
    let fuertes = 0;
    for (const palabra of nombre.split(' ')) {
        corto.push(palabra);
        if (!CONECTORES.has(palabra.toLowerCase()) && ++fuertes === 2) break;
    }
    const texto = corto.join(' ');
    return texto.length <= 24 ? texto : `${texto.slice(0, 22).trimEnd()}…`;
}

export function nombreCorto(nombre: string): string {
    const palabras = nombre.split(' ');
    return palabras.length > 1 ? `${palabras[0]} ${palabras[1][0].toLocaleUpperCase('es')}.` : nombre;
}
