/** Sonidos de la rifa hechos con Web Audio; no cargan archivos. */
export class RuletasSonido {
    activo = true;
    private contexto: AudioContext | null = null;

    /** Debe llamarse desde un toque: iOS solo desbloquea el audio así. */
    preparar(): AudioContext | null {
        if (!this.activo) return null;
        try {
            this.contexto ??= new AudioContext();
            if (this.contexto.state !== 'running') void this.contexto.resume();
        } catch {
            this.contexto = null;
        }
        return this.contexto;
    }

    tic(): void { this.nota(1500, 0, 0.045, 0.11, 'triangle', 700); }

    latido(): void {
        this.nota(72, 0, 0.16, 0.5, 'sine', 42);
        this.nota(66, 0.2, 0.18, 0.34, 'sine', 38);
    }

    presentacion(): void { [659, 880, 1175].forEach((f, i) => this.nota(f, i * 0.12, 0.7, 0.09, 'triangle')); }

    fuera(): void { [587, 494, 392].forEach((f, i) => this.nota(f, i * 0.13, 0.4, 0.1, 'triangle')); }

    fanfarria(): void {
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
            this.nota(f, i * 0.09, 0.9, 0.13, 'triangle');
            this.nota(f * 2, i * 0.09, 0.5, 0.04);
        });
        [523, 659, 784, 1047].forEach(f => this.nota(f, 0.62, 1.8, 0.08, 'triangle'));
        for (let i = 0; i < 10; i++) this.nota(2100 + Math.random() * 1900, 0.7 + i * 0.09, 0.3, 0.025);
    }

    telon(): void {
        const a = this.preparar();
        if (!a) return;
        const buffer = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate);
        const datos = buffer.getChannelData(0);
        for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / datos.length) ** 2;
        const fuente = a.createBufferSource(), filtro = a.createBiquadFilter(), volumen = a.createGain();
        fuente.buffer = buffer;
        filtro.type = 'bandpass';
        filtro.frequency.value = 900;
        volumen.gain.value = 0.16;
        fuente.connect(filtro).connect(volumen).connect(a.destination);
        fuente.start();
    }

    cerrar(): void {
        void this.contexto?.close().catch(() => undefined);
        this.contexto = null;
    }

    private nota(hz: number, en = 0, dura = 0.1, volumen = 0.1, tipo: OscillatorType = 'sine', hasta?: number): void {
        const a = this.preparar();
        if (!a) return;
        const osc = a.createOscillator(), gan = a.createGain(), t = a.currentTime + en;
        osc.type = tipo;
        osc.frequency.setValueAtTime(hz, t);
        if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + dura);
        gan.gain.setValueAtTime(0.0001, t);
        gan.gain.linearRampToValueAtTime(volumen, t + 0.006);
        gan.gain.exponentialRampToValueAtTime(0.0001, t + dura);
        osc.connect(gan).connect(a.destination);
        osc.start(t);
        osc.stop(t + dura + 0.02);
    }
}
