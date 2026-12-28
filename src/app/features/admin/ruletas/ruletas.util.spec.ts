import {
    PedidoParaRanking, RuletaJuego, azar, limitarGanadoras, limitarGiros, limpiarNombre, nombreLugar, nombreParaRebanada,
    palabraLugar, pareceMostrador, posiblesDuplicadas, rankearCompradoras, resumenGiros, siguienteGiro
} from './ruletas.util';

const pedido = (id: number, clientId: number, subtotal: number, extra: Partial<PedidoParaRanking> = {}): PedidoParaRanking => ({
    id, clientId, subtotal, clientName: `Clienta ${clientId}`, status: 'Delivered', createdAt: '2026-06-01T12:00:00Z', ...extra
});
const juego = (giros: number, ganadoras = 3): RuletaJuego => ({ giros, ganadoras, premios: [], salidas: [] });

describe('rankearCompradoras', () => {
    it('ordena por dinero, no por número de pedidos', () => {
        const lista = rankearCompradoras([pedido(1, 1, 100), pedido(2, 1, 100), pedido(3, 1, 100), pedido(4, 2, 900)], 2026);
        expect(lista.map(c => [c.id, c.compras, c.pedidos])).toEqual([[2, 900, 1], [1, 300, 3]]);
    });

    it('solo cuenta entregados, una vez cada pedido, y resta descuentos', () => {
        const lista = rankearCompradoras([
            pedido(1, 1, 500, { discountAmount: 200 }), pedido(1, 1, 500, { discountAmount: 200 }),
            pedido(2, 1, 999, { status: 'Pending' }), pedido(3, 1, 999, { status: 'Canceled' })
        ], 2026);
        expect(lista[0].compras).toBe(300);
        expect(lista[0].pedidos).toBe(1);
    });

    it('corta el año en hora de Nuevo Laredo', () => {
        const lista = rankearCompradoras([
            pedido(1, 1, 10, { createdAt: '2026-01-01T05:59:59Z' }), // 31 dic 2025, 11:59 p.m.
            pedido(2, 2, 10, { createdAt: '2026-01-01T06:00:00Z' }), // 1 ene 2026
            pedido(3, 3, 10, { createdAt: '2026-06-01T06:00:00.123' }), // sin zona = UTC
            pedido(4, 4, 10, { createdAt: '2027-01-01T06:00:00Z' })
        ], 2026);
        expect(lista.map(c => c.id).sort()).toEqual([2, 3]);
    });
});

describe('siguienteGiro', () => {
    const jugar = (giros: number, orden: 'asc' | 'desc', ganadoras = 3) => {
        const j = juego(giros, ganadoras);
        const lugares: (number | null)[] = [];
        for (let s = siguienteGiro(j, orden); s; s = siguienteGiro(j, orden)) {
            lugares.push(s.lugar);
            j.salidas.push({ clienteId: s.numero, lugar: s.lugar, fecha: '' });
        }
        return lugares;
    };

    it('con 10 giros las primeras 7 salen sin premio y las últimas 3 ganan', () => {
        expect(jugar(10, 'desc')).toEqual([null, null, null, null, null, null, null, 3, 2, 1]);
        expect(jugar(10, 'asc')).toEqual([null, null, null, null, null, null, null, 1, 2, 3]);
    });

    it('con 3 giros todas ganan y con 20 se vacía la ruleta', () => {
        expect(jugar(3, 'asc')).toEqual([1, 2, 3]);
        expect(jugar(20, 'desc').length).toBe(20);
        expect([1, 3, 10, 99, NaN].map(g => limitarGiros(g, 3))).toEqual([3, 3, 10, 20, 3]);
    });

    it('respeta la cantidad de ganadoras de cada ruleta', () => {
        expect(jugar(8, 'desc', 5)).toEqual([null, null, null, 5, 4, 3, 2, 1]);
        expect(jugar(4, 'asc', 1)).toEqual([null, null, null, 1]);
        expect(jugar(1, 'desc', 1)).toEqual([1]);
        expect(jugar(20, 'desc', 20)).toEqual(Array.from({ length: 20 }, (_, i) => 20 - i));
        expect([0, 1, 7, 99, NaN].map(limitarGanadoras)).toEqual([1, 1, 7, 20, 1]);
        expect(limitarGiros(10, 12)).toBe(12);
    });

    it('explica los giros y nombra los lugares', () => {
        expect(resumenGiros(juego(10))).toBe('7 quedan fuera y 3 ganan');
        expect(resumenGiros(juego(2, 1))).toBe('1 queda fuera y 1 gana');
        expect(resumenGiros(juego(5, 5))).toBe('Nadie queda fuera, 5 ganan');
        expect([1, 4, 10, 11].map(nombreLugar)).toEqual(['1er lugar', '4to lugar', '10mo lugar', 'Lugar 11']);
        expect([3, 7, 12].map(palabraLugar)).toEqual(['Tercer lugar', 'Séptimo lugar', 'Lugar 12']);
    });
});

describe('azar', () => {
    it('da la misma oportunidad a las 20 aunque haya giros sin premio', () => {
        const ganadas = Array(20).fill(0);
        const rifas = 20000;
        for (let i = 0; i < rifas; i++) {
            const quedan = Array.from({ length: 20 }, (_, k) => k);
            for (let g = 0; g < 10; g++) {
                const [sale] = quedan.splice(azar(quedan.length), 1);
                if (g >= 7) ganadas[sale]++;
            }
        }
        const esperado = rifas * 3 / 20;
        const chi = ganadas.reduce((s, v) => s + (v - esperado) ** 2 / esperado, 0);
        expect(chi).toBeLessThan(60); // 19 grados de libertad: p < 0.00001
    });
});

describe('nombres y avisos', () => {
    it('acomoda nombres', () => {
        expect(limpiarNombre('  MARÍA  ÑUÑEZ ')).toBe('María Ñuñez');
        expect(limpiarNombre('Lupita de la Cruz')).toBe('Lupita de la Cruz');
        expect(nombreParaRebanada('Ma Del Carmen Rodríguez Hernández')).toBe('Ma Del Carmen Rodríguez');
        expect(nombreParaRebanada('Mariana Garza')).toBe('Mariana Garza');
    });

    it('avisa de duplicadas por nombre o teléfono y de ventas de mostrador', () => {
        const base = { compras: 100, pedidos: 1 };
        const grupos = posiblesDuplicadas([
            { ...base, id: 1, nombre: 'Rosy Cantú', telefono: '8671234567' }, { ...base, id: 2, nombre: 'Cantu Rosy', telefono: '' },
            { ...base, id: 3, nombre: 'Rosa C', telefono: '8671234567' }, { ...base, id: 4, nombre: 'Ana', telefono: '' }
        ]);
        expect(grupos.map(g => g.map(c => c.id))).toEqual([[1, 2], [1, 3]]);
        expect(pareceMostrador('Venta Público General')).toBe(true);
        expect(pareceMostrador('Mariana Garza')).toBe(false);
    });
});
