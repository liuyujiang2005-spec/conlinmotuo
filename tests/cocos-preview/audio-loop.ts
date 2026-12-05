// Match Creator's looping AudioSource. Seeking an HTMLMediaElement back to zero
// can leave an audible gap even when the AAC edit list itself is sample accurate.
import { audioBytes } from '../../assets/scripts/webRideAudio';

let context: AudioContext | undefined;
const offlinePacks = new Map<string, Promise<void>>();

async function localClip(name: string): Promise<ArrayBuffer> {
    const music = name === 'trail-music';
    const file = music ? 'ride-music.js' : 'ride-effects.js';
    if (!offlinePacks.has(file)) {
        const request = new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(file));
            script.src = '../../prototype/' + file;
            document.head.appendChild(script);
        });
        offlinePacks.set(file, request);
        request.catch(() => offlinePacks.delete(file));
    }
    await offlinePacks.get(file);
    const env = window as Window & { JMRideMusic?: string; JMRideEffects?: Record<string,string> };
    const encoded = music ? env.JMRideMusic : env.JMRideEffects?.[name];
    if (!encoded) throw new Error(name);
    return audioBytes(encoded);
}

export class PreviewAudioLoop {
    private duration = 0;
    private elapsed = 0;
    private began = 0;
    private wanted = false;
    private buffer?: Promise<AudioBuffer>;
    private source?: AudioBufferSourceNode;
    private gain?: GainNode;

    constructor(private name: string, private url: string, private level: number) {}

    setVolume(level: number): void {
        this.level = level;
        if (this.gain && context) this.gain.gain.setTargetAtTime(level, context.currentTime, .02);
    }

    async play(): Promise<void> {
        this.wanted = true;
        try {
            const ctx = context ??= new AudioContext();
            const ready = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
            if (!this.buffer) {
                const bytes = location.protocol === 'file:' ? localClip(this.name) : fetch(this.url).then(response => {
                    if (!response.ok) throw new Error(this.url);
                    return response.arrayBuffer();
                });
                this.buffer = bytes.then(data => ctx.decodeAudioData(data));
            }
            const [buffer] = await Promise.all([this.buffer, ready]);
            if (!this.wanted || this.source) return;
            this.duration = buffer.duration;
            const source = this.source = ctx.createBufferSource();
            source.buffer = buffer; source.loop = true;
            const gain = this.gain = ctx.createGain();
            gain.gain.value = this.level;
            source.connect(gain).connect(ctx.destination);
            this.began = ctx.currentTime;
            source.start(0, this.elapsed);
        } catch {
            this.buffer = undefined;
        }
    }

    pause(rewind = false): void {
        this.wanted = false;
        if (this.source && context) {
            this.elapsed = (this.elapsed + context.currentTime - this.began) % this.duration;
            this.source.stop(); this.source.disconnect(); this.gain?.disconnect();
            this.source = undefined; this.gain = undefined;
        }
        if (rewind) this.elapsed = 0;
    }
}
