import { cueLanes, MUSIC_VOLUME, type RideAudioOutput, type RideCue } from './rideAudio';

type Clip = RideCue | 'engine';
type Samples = Partial<Record<Clip, string>>;
type Voice = { source: AudioBufferSourceNode; level: GainNode };
type Lane = (typeof cueLanes)[RideCue];

/** Short clips use the same PCM as the native game, with no file:// fetch or media-element latency. */
export class WebRideEffects {
    private context?: AudioContext;
    private buffers = new Map<Clip, AudioBuffer>();
    private voices = new Map<Lane, Voice>();
    private engine?: Voice;
    private engineVolume = 0;

    constructor(private samples: () => Samples | undefined, private unlockContext: () => AudioContext | undefined) {}

    unlock(): void {
        const context = this.unlockContext();
        if (!context) return;
        if (this.context !== context) {
            this.context = context;
            context.addEventListener('statechange', this.syncEngine);
        }
        this.syncEngine();
    }

    private buffer(id: Clip, context: AudioContext): AudioBuffer | undefined {
        const cached = this.buffers.get(id);
        if (cached) return cached;
        const encoded = this.samples()?.[id];
        if (!encoded) return;
        const bytes = atob(encoded);
        const buffer = context.createBuffer(1, bytes.length / 2, 22050);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
            const word = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8);
            samples[i] = (word >= 32768 ? word - 65536 : word) / 32768;
        }
        this.buffers.set(id, buffer);
        return buffer;
    }

    private start(id: Clip, volume: number, ended?: () => void): Voice | undefined {
        const context = this.context;
        if (context?.state !== 'running') return;
        const buffer = this.buffer(id, context);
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
        this.setEngine(0);
        this.stopEffects();
        this.context?.removeEventListener('statechange', this.syncEngine);
        if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
        this.buffers.clear();
    }
}

/** One native media element streams the same looping track on file:// and hosted pages. */
export class WebRideAudio implements RideAudioOutput {
    private readonly track: HTMLAudioElement;
    private wanted = false;

    constructor(track: HTMLAudioElement | string, private effects?: WebRideEffects) {
        this.track = typeof track === 'string' ? document.createElement('audio') : track;
        this.track.preload = 'none';
        this.track.loop = true;
        this.track.volume = MUSIC_VOLUME;
        if (typeof track === 'string') this.track.src = track;
    }

    setPlaying(playing: boolean): void {
        this.wanted = playing;
        if (playing) this.retry();
        else this.track.pause();
    }

    /** Some mobile browsers wait for a fresh gesture after an interruption. */
    retry(): void {
        if (!this.wanted) return;
        this.effects?.unlock();
        if (!this.track.paused) return;
        void this.track.play().then(() => {
            if (!this.wanted) this.track.pause();
        }).catch(() => { /* The next rider gesture can resume this same element. */ });
    }

    setEngine(volume: number): void { this.effects?.setEngine(volume); }
    playCue(cue: RideCue, volume: number): void { this.effects?.playCue(cue, volume); }
    stopEffects(): void { this.effects?.stopEffects(); }

    dispose(): void {
        this.setPlaying(false);
        this.effects?.dispose();
        this.track.removeAttribute('src');
        this.track.load();
    }
}
