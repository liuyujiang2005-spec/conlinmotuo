import { AudioClip, AudioSource, Node, resources } from 'cc';
import { cueLanes, MUSIC_VOLUME, type RideAudioOutput, type RideCue } from './rideAudio';

function makeSource(root: Node, name: string, loop: boolean): AudioSource {
    const node = new Node(name);
    root.addChild(node);
    const source = node.addComponent(AudioSource);
    source.playOnAwake = false;
    source.loop = loop;
    return source;
}

export class CocosRideAudio implements RideAudioOutput {
    private readonly music: AudioSource;
    private readonly engine: AudioSource;
    private readonly cues = new Map<RideCue, AudioSource>();
    private readonly lanes = new Map<(typeof cueLanes)[RideCue], AudioSource>();
    private wanted = false;
    private engineVolume = 0;
    private loadingMusic = false;
    private disposed = false;

    constructor(root: Node) {
        this.music = makeSource(root, 'trail-music', true);
        this.music.volume = MUSIC_VOLUME;
        this.loadMusic();
        this.engine = makeSource(root, 'engine', true);
        resources.load('sound/engine', AudioClip, (error, clip) => {
            if (this.disposed || error || !clip) return;
            this.engine.clip = clip;
            if (this.engineVolume > 0) this.engine.play();
        });
        for (const cue of Object.keys(cueLanes) as RideCue[]) {
            const source = makeSource(root, cue, false);
            this.cues.set(cue, source);
            resources.load('sound/' + cue, AudioClip, (error, clip) => {
                if (!this.disposed && !error && clip) source.clip = clip;
            });
        }
    }

    private loadMusic(): void {
        this.loadingMusic = true;
        resources.load('sound/trail-music', AudioClip, (error, clip) => {
            this.loadingMusic = false;
            if (this.disposed || error || !clip) return;
            this.music.clip = clip;
            if (this.wanted) this.music.play();
        });
    }

    setPlaying(playing: boolean): void {
        if (this.disposed || this.wanted === playing) return;
        this.wanted = playing;
        if (!this.music.clip) {
            if (playing && !this.loadingMusic) this.loadMusic();
        } else if (playing) {
            this.music.play();
        } else {
            this.music.pause();
        }
    }

    setEngine(volume: number): void {
        if (this.disposed || this.engineVolume === volume) return;
        const wasRunning = this.engineVolume > 0;
        this.engineVolume = volume;
        this.engine.volume = volume;
        if (!this.engine.clip) return;
        if (!volume) this.engine.stop();
        else if (!wasRunning) this.engine.play();
    }

    playCue(cue: RideCue, volume: number): void {
        const source = this.cues.get(cue);
        if (this.disposed || !source?.clip || volume <= 0) return;
        const lane = cueLanes[cue];
        this.lanes.get(lane)?.stop();
        this.lanes.set(lane, source);
        source.volume = volume;
        source.play();
    }

    stopEffects(): void {
        for (const source of this.lanes.values()) source.stop();
        this.lanes.clear();
    }

    dispose(): void {
        if (this.disposed) return;
        this.setEngine(0);
        this.stopEffects();
        this.disposed = true;
        this.wanted = false;
        this.music.stop();
        for (const source of [this.music, this.engine, ...this.cues.values()]) source.clip = null;
    }
}
