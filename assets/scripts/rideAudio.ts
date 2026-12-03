import { BASE_SPEED } from './config';
import type { AnimalId } from './config';
import type { GameSim, SimEvent } from './sim';

export const MUSIC_VOLUME = .65;
export type RideCue = AnimalId | 'impact' | 'block' | 'crush' | 'coin' | 'coin-high';
export const cueLanes: Record<RideCue, 'animal' | 'contact' | 'coin'> = {
    cat: 'animal', dog: 'animal', eagle: 'animal', elephant: 'animal',
    impact: 'contact', block: 'contact', crush: 'contact', coin: 'coin', 'coin-high': 'coin',
};
const cueVolume: Record<RideCue, number> = {
    cat: .23, dog: .32, eagle: .24, elephant: .31,
    impact: .32, block: .27, crush: .32, coin: .17, 'coin-high': .17,
};

export interface RideAudioOutput {
    setPlaying(playing: boolean): void;
    setEngine(volume: number): void;
    playCue(cue: RideCue, volume: number): void;
    stopEffects(): void;
    dispose?(): void;
}

type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export class RideAudio {
    muted = false;
    private phase: 'idle' | 'riding' | 'dying' = 'idle';
    private hidden = false;
    private playing = false;
    private effectsOpen = false;
    private engineVolume = 0;
    private lastCoinAt = -Infinity;
    private highCoin = false;
    private crushed = false;
    private disposed = false;

    constructor(private out: RideAudioOutput, private store?: Storage) {
        try { this.muted = store?.getItem('jungle-moto-muted') === 'true'; } catch { /* Session-only preference. */ }
    }

    get enabled(): boolean {
        return !this.muted && !this.hidden && !this.disposed;
    }

    setActive(active: boolean): void {
        this.phase = active ? 'riding' : 'idle';
        this.crushed = false;
        this.sync();
    }

    setDying(): void {
        this.phase = 'dying';
        this.sync();
    }

    setHidden(hidden: boolean): void {
        this.hidden = hidden;
        this.sync();
    }

    setMuted(muted: boolean): void {
        this.muted = muted;
        try { this.store?.setItem('jungle-moto-muted', String(muted)); } catch { /* Session-only preference. */ }
        this.sync();
    }

    private sync(): void {
        const playing = this.phase === 'riding' && this.enabled;
        if (this.playing !== playing) {
            this.playing = playing;
            this.out.setPlaying(playing);
        }
        if (!playing) {
            this.setEngine(0);
            this.lastCoinAt = -Infinity;
        }
        const effectsOpen = this.phase !== 'idle' && this.enabled;
        if (this.effectsOpen && !effectsOpen) this.out.stopEffects();
        this.effectsOpen = effectsOpen;
    }

    private setEngine(volume: number): void {
        if (this.engineVolume === volume) return;
        this.engineVolume = volume;
        this.out.setEngine(volume);
    }

    updateEngine(sim: Pick<GameSim, 'state' | 'grounded' | 'flying' | 'falling' | 'ridingElephant' | 'speedNow'>): void {
        if (!this.playing || sim.state !== 'running' || sim.flying || sim.falling || sim.ridingElephant) {
            this.setEngine(0);
            return;
        }
        const speed = Math.max(0, Math.min(1, (sim.speedNow / BASE_SPEED - .55) / 1.15));
        const volume = (.054 + .036 * speed) * (sim.grounded ? 1 : .65);
        this.setEngine(Math.round(volume * 1000) / 1000);
    }

    private play(cue: RideCue): void {
        this.out.playCue(cue, cueVolume[cue]);
    }

    events(events: SimEvent[], now: number): void {
        if (!this.playing || !events.length) return;
        let contact: 'impact' | 'block' | undefined;
        let coin = false;
        for (const event of events) {
            if (event.type === 'mount') this.play(event.animal);
            else if (event.type === 'coin') coin = true;
            else if (event.type === 'crash' || (event.type === 'die' && event.cause === 'obstacle')) contact = 'impact';
            else if (event.type === 'blocked' && !contact) contact = 'block';
        }
        if (contact) {
            this.play(contact);
        } else if (coin && now - this.lastCoinAt >= .085) {
            this.highCoin = now - this.lastCoinAt < .48 && !this.highCoin;
            this.lastCoinAt = now;
            this.play(this.highCoin ? 'coin-high' : 'coin');
        }
    }

    crush(): void {
        if (this.phase !== 'dying' || !this.effectsOpen || this.crushed) return;
        this.crushed = true;
        this.play('crush');
    }

    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.sync();
        this.out.dispose?.();
    }
}

type Pulse = 'light' | 'medium' | 'heavy';

function devicePulse(intensity: Pulse): void {
    const env = globalThis as typeof globalThis & { TTMinis?: { game?: { vibrateShort?(options: { type: Pulse }): void } } };
    try {
        if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (env.TTMinis?.game?.vibrateShort) env.TTMinis.game.vibrateShort({type: intensity});
        else if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(intensity === 'heavy' ? 26 : intensity === 'medium' ? 16 : 9);
    } catch { /* Haptics are optional on the host device. */ }
}

export class RideHaptics {
    private lastPulse = -Infinity;
    constructor(private enabled: () => boolean, private pulse = devicePulse, private now = () => Date.now() / 1000) {}

    private vibrate(kind: Pulse): void {
        if (!this.enabled()) return;
        const time = this.now();
        if (time - this.lastPulse < .2) return;
        this.lastPulse = time;
        this.pulse(kind);
    }

    crush(): void { this.vibrate('heavy'); }

    events(events: SimEvent[]): void {
        if (!events.length || !this.enabled()) return;
        const hardLanding = !events.some(e => e.type === 'flip' || e.type === 'crash' || e.type === 'blocked' || e.type === 'mud');
        for (const e of events) {
            if (e.type === 'crash' || (e.type === 'die' && e.cause === 'obstacle')) this.vibrate('medium');
            else if (e.type === 'blocked' || e.type === 'mount' || (e.type === 'land' && e.impact > 1350 && hardLanding)) this.vibrate('light');
        }
    }
}
