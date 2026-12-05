import { cueLanes, MUSIC_VOLUME, type RideAudioOutput, type RideCue } from './rideAudio';

type Clip = RideCue | 'engine';
type Samples = Partial<Record<Clip, string>>;
type Voice = { source: AudioBufferSourceNode; level: GainNode };
type Lane = (typeof cueLanes)[RideCue];

export function audioBytes(encoded: string): ArrayBuffer {
    const bytes = atob(encoded);
    const data = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
    return data.buffer;
}

/** Short cues are decoded before use, so a late decoder cannot replay an old collision. */
export class WebRideEffects {
    private context?: AudioContext;
    private buffers = new Map<Clip, AudioBuffer>();
    private loading = new Set<Clip>();
    private disposed = false;
    private voices = new Map<Lane, Voice>();
    private engine?: Voice;
    private engineVolume = 0;

    constructor(private samples: () => Samples | undefined, private unlockContext: () => AudioContext | undefined) {}

    unlock(): AudioContext | undefined {
        if (this.disposed) return;
        const context = this.unlockContext();
        if (!context) return;
        if (this.context !== context) {
            this.context = context;
            context.addEventListener('statechange', this.syncEngine);
        }
        this.prepare();
        return context;
    }

    readonly prepare = (): void => {
        const context = this.context, bank = this.samples();
        if (!context || !bank || this.disposed) return;
        for (const id of Object.keys(bank) as Clip[]) {
            const bytes = bank[id];
            if (!bytes || this.buffers.has(id) || this.loading.has(id)) continue;
            this.loading.add(id);
            void context.decodeAudioData(audioBytes(bytes)).then(buffer => {
                if (this.disposed || context !== this.context) return;
                this.buffers.set(id, buffer);
                if (id === 'engine') this.syncEngine();
            }).catch(() => { /* Retry a failed decode on the next gesture. */ })
                .finally(() => this.loading.delete(id));
        }
        this.syncEngine();
    };

    private start(id: Clip, volume: number, ended?: () => void): Voice | undefined {
        const context = this.context;
        if (context?.state !== 'running') return;
        const buffer = this.buffers.get(id);
        if (!buffer) return;
        const source = context.createBufferSource();
        const level = context.createGain();
        source.buffer = buffer;
        source.loop = id === 'engine';
        level.gain.value = volume;
        source.connect(level).connect(context.destination);
        source.onended = () => {
            source.disconnect();
            level.disconnect();
            ended?.();
        };
        source.start();
        return { source, level };
    }

    // Only a still-needed loop may begin when loading or device activation completes.
    readonly syncEngine = (): void => {
        if (this.engineVolume > 0 && !this.engine) this.engine = this.start('engine', this.engineVolume);
    };

    setEngine(volume: number): void {
        if (this.engineVolume === volume) return;
        this.engineVolume = volume;
        if (!volume) {
            this.engine?.source.stop();
            this.engine = undefined;
        } else if (this.engine && this.context) {
            this.engine.level.gain.setTargetAtTime(volume, this.context.currentTime, .045);
        } else this.syncEngine();
    }

    playCue(cue: RideCue, volume: number): void {
        const lane = cueLanes[cue];
        const voice = this.start(cue, volume, () => {
            if (this.voices.get(lane) === voice) this.voices.delete(lane);
        });
        if (!voice) return;
        this.voices.get(lane)?.source.stop();
        this.voices.set(lane, voice);
    }

    stopEffects(): void {
        for (const voice of this.voices.values()) voice.source.stop();
        this.voices.clear();
    }

    dispose(): void {
        this.disposed = true;
        this.setEngine(0);
        this.stopEffects();
        this.context?.removeEventListener('statechange', this.syncEngine);
        if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
        this.buffers.clear();
    }
}

/** Loop in audio sample time. A media element seeks on each repeat and can insert silence. */
export class WebRideAudio implements RideAudioOutput {
    private context?: AudioContext;
    private buffer?: AudioBuffer;
    private loading = false;
    private voice?: Voice;
    private offset = 0;
    private startedAt = 0;
    private wanted = false;
    private disposed = false;

    constructor(private effects: WebRideEffects, private readMusic: () => Promise<ArrayBuffer>) {}

    setPlaying(playing: boolean): void {
        if (this.disposed) return;
        this.wanted = playing;
        if (playing) this.retry();
        else this.pause();
    }

    private pause(): void {
        if (!this.voice || !this.context || !this.buffer) return;
        this.offset = (this.offset + this.context.currentTime - this.startedAt) % this.buffer.duration;
        this.voice.source.stop();
        this.voice = undefined;
    }

    private readonly playIfReady = (): void => {
        const ctx = this.context;
        if (this.disposed || !this.wanted || !this.buffer || this.voice || ctx?.state !== 'running') return;
        const source = ctx.createBufferSource(), level = ctx.createGain();
        source.buffer = this.buffer;
        source.loop = true;
        level.gain.value = MUSIC_VOLUME;
        source.connect(level).connect(ctx.destination);
        source.onended = () => { source.disconnect(); level.disconnect(); };
        this.startedAt = ctx.currentTime;
        source.start(0, this.offset);
        this.voice = { source, level };
    };

    /** Use the next rider gesture to resume an interrupted device or retry a failed load. */
    retry(): void {
        if (!this.wanted || this.disposed) return;
        const ctx = this.effects.unlock();
        if (!ctx) return;
        if (ctx !== this.context) {
            this.context = ctx;
            ctx.addEventListener('statechange', this.playIfReady);
        }
        if (!this.buffer && !this.loading) {
            this.loading = true;
            void this.readMusic().then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
                if (this.disposed || ctx !== this.context) return;
                this.buffer = buffer;
                this.playIfReady();
            }).catch(() => { /* A later ride gesture can retry. */ })
                .finally(() => { this.loading = false; });
        } else this.playIfReady();
    }

    setEngine(volume: number): void { this.effects.setEngine(volume); }
    playCue(cue: RideCue, volume: number): void { this.effects.playCue(cue, volume); }
    stopEffects(): void { this.effects.stopEffects(); }

    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.pause();
        this.context?.removeEventListener('statechange', this.playIfReady);
        this.effects.dispose();
        this.buffer = undefined;
    }
}
