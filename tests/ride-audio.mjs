import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { renderMusic, sampleRate } from '../tools/ride-music.mjs';
import { effectSampleRate, effectNames, renderEffect } from '../tools/ride-effects.mjs';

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

export async function registerRideAudioChecks(check, root, checkAsync) {
    const context = vm.createContext({ window: {} });
    vm.runInContext(readFileSync(path.join(root, 'prototype/sim.js'), 'utf8'), context);
    const { RideAudio, RideHaptics, WebRideAudio, MUSIC_VOLUME } = context.JMSim;

    const soundDir = path.join(root, 'assets/resources/sound');
    const tracks = ['trail-music', ...effectNames];
    const original = id => id === 'trail-music' ? renderMusic() : renderEffect(id);
    const rate = id => id === 'trail-music' ? sampleRate : effectSampleRate;

    check('all eleven AAC assets declare their playable sample range and match the offline effect bank', () => {
        vm.runInContext(readFileSync(path.join(root, 'prototype/ride-effects.js'), 'utf8'), context);
        vm.runInContext(readFileSync(path.join(root, 'prototype/ride-music.js'), 'utf8'), context);
        const bank = context.window.JMRideEffects;
        assert.deepEqual(Object.keys(bank).sort(), [...effectNames].sort());
        assert.deepEqual(readdirSync(soundDir).filter(n => !n.startsWith('.') && !n.endsWith('.meta')).sort(),
            tracks.map(n => n + '.m4a').sort());
        let compressed = 0, raw = 0;
        for (const id of tracks) {
            const encoded = readFileSync(path.join(soundDir, id + '.m4a'));
            const frames = original(id).length;
            assert.equal(encoded.toString('ascii', 4, 8), 'ftyp', id);
            assert.ok(encoded.includes('mp4a') && encoded.includes('esds'), id + ' AAC track');
            const edit = encoded.indexOf('elst'), movie = encoded.indexOf('mvhd');
            assert.ok(edit > 0 && movie > 0, id + ' missing trim metadata');
            assert.equal(encoded.readUInt8(edit + 4), 0, id + ' edit version');
            assert.equal(encoded.readUInt32BE(edit + 8), 1, id + ' one playable segment');
            assert.ok(encoded.readInt32BE(edit + 16) > 0, id + ' leading encoder delay excluded');
            const length = encoded.readUInt32BE(edit + 12) / encoded.readUInt32BE(movie + 16);
            assert.ok(Math.abs(length * rate(id) - frames) < 1, id + ' trim must retain the original length');
            const offline = id === 'trail-music' ? context.window.JMRideMusic : bank[id];
            assert.deepEqual(Buffer.from(offline, 'base64'), encoded);
            compressed += encoded.length;
            raw += 44 + frames * 2;
        }
        assert.ok(compressed < .3 * raw, 'compressed audio package should be below 30% of PCM');
    });

    if (process.platform === 'darwin') check('Core Audio preserves clip timing and loudness, including both loop boundaries', () => {
        const temp = mkdtempSync(path.join(tmpdir(), 'jungle-loop-'));
        try {
            for (const id of tracks) {
                const wav = path.join(temp, id + '.wav');
                execFileSync('/usr/bin/afconvert', ['-f','WAVE','-d','LEI16',path.join(soundDir, id + '.m4a'),wav]);
                const bytes = readFileSync(wav);
                let pos = 12;
                while (pos + 8 <= bytes.length && bytes.toString('ascii', pos, pos + 4) !== 'data') {
                    const size = bytes.readUInt32LE(pos + 4);
                    pos += 8 + size + size % 2;
                }
                const ref = original(id);
                assert.equal(bytes.readUInt32LE(pos + 4), ref.length * 2, id + ' no leading or trailing frames');
                const pcm = i => bytes.readInt16LE(pos + 8 + i * 2);
                let dot = 0, signal = 0, decoded = 0;
                for (let i = 0; i < ref.length; i++) {
                    const a = ref[i], b = pcm(i);
                    dot += a * b; signal += a * a; decoded += b * b;
                }
                assert.ok(dot / Math.sqrt(signal * decoded) > .97, id + ' phase alignment and sound');
                assert.ok(Math.abs(10 * Math.log10(decoded / signal)) < 1, id + ' loudness');
                if (id === 'trail-music' || id === 'engine') {
                    assert.ok(Math.abs((pcm(0) - pcm(ref.length - 1)) - (ref[0] - ref.at(-1))) < 2000, id + ' seam');
                }
            }
        } finally { rmSync(temp, {recursive: true, force: true}); }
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

    await checkAsync('the web score resumes from the same sample position and paused decodes stay silent', async () => {
        const starts = [], stops = [], gains = [];
        let finish, readCount = 0, disposed = 0;
        const tick = () => new Promise(resolve => setImmediate(resolve));
        const audioContext = {
            state: 'running', currentTime: 0, addEventListener() {}, removeEventListener() {},
            decodeAudioData() { return Promise.resolve({duration: 57.6}); },
            createGain() {
                const node = {gain: {}, connect() {}, disconnect() {}};
                gains.push(node);
                return node;
            },
            createBufferSource() {
                return {connect(node) { return node; }, disconnect() {}, start(_when, offset) {
                    assert.equal(this.loop, true); starts.push(offset);
                }, stop() { stops.push(true); }};
            },
        };
        const player = new WebRideAudio({unlock: () => audioContext, dispose: () => disposed++}, () => {
            readCount++;
            return new Promise(resolve => { finish = resolve; });
        });
        player.setPlaying(true); player.retry(); player.setPlaying(false);
        finish(new ArrayBuffer(4)); await tick();
        assert.deepEqual(starts, []);
        player.setPlaying(true); player.retry();
        assert.deepEqual(starts, [0]);
        assert.equal(gains[0].gain.value, MUSIC_VOLUME);
        audioContext.currentTime = 65.6;
        player.setPlaying(false); audioContext.currentTime = 100;
        player.setPlaying(true);
        assert.ok(Math.abs(starts[1] - 8) < 1e-10);
        assert.equal(readCount, 1);
        player.dispose(); player.dispose(); player.retry();
        assert.equal(stops.length, 2); assert.equal(disposed, 1);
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
