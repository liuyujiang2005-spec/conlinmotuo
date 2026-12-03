import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { renderMusic, sampleRate } from '../tools/ride-music.mjs';
import { effectSampleRate } from '../tools/ride-effects.mjs';

function captureMix(RideAudio, store) {
    const music = [], engine = [], cues = [], stopped = [];
    const mix = new RideAudio({
        setPlaying: value => music.push(value),
        setEngine: volume => engine.push(volume),
        playCue: (cue, volume) => cues.push({cue, volume}),
        stopEffects: () => stopped.push('stop'),
        dispose: () => stopped.push('dispose'),
    }, store);
    return {mix, music, engine, cues, stopped};
}

export function registerRideAudioChecks(check, root) {
    const context = vm.createContext({ window: {} });
    vm.runInContext(readFileSync(path.join(root, 'prototype/sim.js'), 'utf8'), context);
    const { RideAudio, RideHaptics, WebRideAudio, MUSIC_VOLUME } = context.JMSim;

    check('the shipped soundtrack matches the original score and loops at a quiet boundary', () => {
        const dir = path.join(root, 'assets/resources/sound');
        const wav = readFileSync(path.join(dir, 'trail-music.wav'));
        assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
        assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
        assert.equal(wav.readUInt16LE(20), 1);
        assert.equal(wav.readUInt16LE(22), 1);
        assert.equal(wav.readUInt32LE(24), sampleRate);
        assert.equal(wav.readUInt16LE(34), 16);
        const score = renderMusic();
        assert.equal(wav.readUInt32LE(40), score.length * 2);
        assert.equal(wav.length, 44 + score.length * 2);
        const pcm = Buffer.alloc(score.length * 2);
        let peak = 0;
        for (let i = 0; i < score.length; i++) {
            pcm.writeInt16LE(score[i], i * 2);
            peak = Math.max(peak, Math.abs(score[i]));
        }
        assert.deepEqual(wav.subarray(44), pcm);
        assert.ok(peak > 0 && peak < 32767);
        assert.ok(Math.abs(score[0] - score.at(-1)) < peak / 100, 'click at the loop seam');
    });

    check('offline and native releases include exactly the same engine, four calls, contacts and coins', () => {
        const dir = path.join(root, 'assets/resources/sound');
        const ids = ['engine','cat','dog','eagle','elephant','impact','block','crush','coin','coin-high'];
        vm.runInContext(readFileSync(path.join(root, 'prototype/ride-effects.js'), 'utf8'), context);
        const packed = context.window.JMRideEffects;
        assert.deepEqual(Object.keys(packed).sort(), [...ids].sort());
        assert.deepEqual(readdirSync(dir).filter(name => name.endsWith('.wav')).sort(),
            [...ids, 'trail-music'].map(id => id + '.wav').sort());
        for (const id of ids) {
            const wav = readFileSync(path.join(dir, id + '.wav'));
            assert.equal(wav.readUInt32LE(24), effectSampleRate);
            assert.equal(wav.readUInt16LE(22), 1);
            assert.equal(wav.readUInt16LE(34), 16);
            assert.deepEqual(Buffer.from(packed[id], 'base64'), wav.subarray(44));
        }
    });

    check('a saved mute, pause or hidden page silences both loops and any playing cues', () => {
        const saved = new Map([['jungle-moto-muted', 'true']]);
        const store = { getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v) };
        const {mix, music, engine, cues, stopped} = captureMix(RideAudio, store);
        const sim = new context.JMSim.GameSim({seed: 21});
        const ride = () => {
            mix.updateEngine(sim);
            mix.events([{type: 'coin'}], sim.time);
        };
        mix.setActive(true);
        ride();
        assert.deepEqual([music, engine, cues], [[], [], []]);
        mix.setMuted(false);
        mix.setActive(true);
        ride();
        assert.equal(music.length, 1);
        assert.ok(engine[0] > 0);
        assert.equal(cues.length, 1);
        mix.setHidden(true);
        ride();
        mix.setActive(false);
        mix.setHidden(false);
        assert.deepEqual(music, [true, false]);
        assert.equal(engine.at(-1), 0);
        assert.equal(cues.length, 1);
        mix.setActive(true);
        ride();
        mix.setMuted(true);
        ride();
        assert.equal(captureMix(RideAudio, store).mix.muted, true);
        mix.setMuted(false);
        mix.dispose();
        mix.setActive(true);
        mix.dispose();
        ride();
        assert.deepEqual(music, [true,false,true,false,true,false]);
        assert.equal(cues.length, 2);
        assert.deepEqual(stopped, ['stop','stop','stop','dispose']);
    });

    check('motor follows speed, the bike and its passengers across takeoff, perching and riding an elephant', () => {
        const {GameSim, mountAnimal} = context.JMSim;
        const {mix, music, engine} = captureMix(RideAudio);
        const sim = new GameSim({seed: 500});
        mix.setActive(true);
        mix.updateEngine(sim);
        const base = engine.at(-1);
        assert.ok(base > 0 && base < .1);
        sim.speedNow *= 1.5;
        mix.updateEngine(sim);
        const fast = engine.at(-1);
        assert.ok(fast > base);
        sim.grounded = false;
        mix.updateEngine(sim);
        assert.ok(engine.at(-1) < base && engine.at(-1) > 0);
        sim.grounded = true;
        for (const animal of ['cat','dog']) sim.mount = mountAnimal(sim.mount, animal);
        mix.updateEngine(sim);
        assert.equal(engine.at(-1), fast);
        sim.mount = mountAnimal(sim.mount, 'eagle');
        assert.equal(sim.flying, true);
        mix.updateEngine(sim);
        assert.equal(engine.at(-1), 0);
        sim.mount.timeLeftSec = 0;
        assert.equal(sim.eagleOnShoulder, true);
        mix.updateEngine(sim);
        assert.equal(engine.at(-1), fast);
        sim.falling = true;
        mix.updateEngine(sim);
        assert.equal(engine.at(-1), 0);
        sim.falling = false;
        mix.updateEngine(sim);
        sim.mount = mountAnimal(sim.mount, 'elephant');
        mix.updateEngine(sim);
        assert.equal(engine.at(-1), 0);
        assert.deepEqual(music, [true]);
    });

    check('only boarding, pickups and contacts make short sounds and repeated coin pitches stay spaced', () => {
        const {mix, cues} = captureMix(RideAudio);
        mix.setActive(true);
        mix.events(['jump','land','boar-step','mud','shatter','perch','dismount','zone','flip','recovered','revive']
            .map(type => ({type})), 0);
        assert.deepEqual(cues, []);
        for (const animal of ['cat','dog','eagle','elephant']) mix.events([{type:'mount', animal}], 1);
        for (const time of [2,2.03,2.12,2.24,3]) mix.events([{type:'coin'}, {type:'coin'}], time);
        mix.events([{type:'coin'}, {type:'shatter'}, {type:'blocked', by:'dog'}], 4);
        mix.events([{type:'crash'}, {type:'die', cause:'obstacle'}], 5);
        mix.events([{type:'die', cause:'gap'}, {type:'die', cause:'chaser'}], 6);
        assert.deepEqual(cues.map(x => x.cue),
            ['cat','dog','eagle','elephant','coin','coin-high','coin','coin','block','impact']);
        assert.ok(cues.every(x => x.volume > 0 && x.volume < MUSIC_VOLUME));
    });

    check('collision tails carry into the death animation and the rolling stone sounds only at contact', () => {
        const {mix, cues, stopped, music} = captureMix(RideAudio);
        mix.setActive(true);
        mix.crush();
        mix.events([{type:'die', cause:'obstacle'}], 3.2);
        mix.setDying();
        assert.deepEqual(stopped, []);
        assert.deepEqual(music, [true,false]);
        mix.events([{type:'coin'}], 3.3);
        mix.crush();
        mix.crush();
        mix.setActive(false);
        mix.crush();
        assert.deepEqual(cues.map(x => x.cue), ['impact','crush']);
        assert.deepEqual(stopped, ['stop']);
    });

    check('the web player keeps its position when paused and ignores a late play resolution', () => {
        let onPlay, plays = 0;
        const track = {
            paused: true, currentTime: 0,
            play() {
                plays++;
                this.paused = false;
                return {then(fn) { onPlay = fn; return Promise.resolve(); }};
            },
            pause() { this.paused = true; }, removeAttribute() {}, load() {},
        };
        const player = new WebRideAudio(track);
        assert.equal(track.loop, true);
        assert.equal(track.volume, MUSIC_VOLUME);
        player.setPlaying(true);
        player.retry();
        assert.equal(plays, 1);
        track.currentTime = 8;
        player.setPlaying(false);
        onPlay();
        player.retry();
        assert.equal(track.paused, true);
        player.setPlaying(true);
        assert.equal(track.currentTime, 8);
        assert.equal(plays, 2);
        player.dispose();
        assert.equal(track.paused, true);
    });

    check('tactile impact and boarding feedback stays independent of the music source', () => {
        let allowed = true, t = 0;
        const pulses = [];
        const haptics = new RideHaptics(() => allowed, p => pulses.push(p), () => t);
        haptics.events([{type:'coin'}, {type:'jump'}, {type:'perch'}]);
        haptics.events([{type:'mount',animal:'cat'}]);
        haptics.events([{type:'blocked',by:'dog'}]);
        t += .3;
        haptics.events([{type:'land',impact:1450}, {type:'crash'}]);
        t += .3;
        haptics.crush();
        allowed = false;
        t++;
        haptics.crush();
        assert.deepEqual(pulses,['light','medium','heavy']);
    });
}
