// Original 24-bar instrumental for the downhill ride, in D major and B minor.
export const sampleRate = 24000;
const tempo = 100;
const beatSeconds = 60 / tempo;
const barBeats = 4;
const tau = 2 * Math.PI;

// MIDI pitches and beat positions. The opening question returns in the last eight bars.
const tune = [
    // A
    [[0.5, 66, 0.8], [1.5, 69, 1.25], [3, 71, 0.7]],
    [[0, 69, 1.4], [1.75, 66, 0.65], [2.75, 64, 0.7]],
    [[0.25, 62, 1.2], [1.75, 66, 0.65], [2.5, 67, 1.0]],
    [[0, 66, 1.75], [2.75, 64, 0.75]],
    [[0.5, 64, 0.8], [1.5, 67, 1.0], [3, 69, 0.7]],
    [[0, 71, 1.45], [1.75, 69, 0.7], [2.75, 67, 0.85]],
    [[0.25, 66, 0.75], [1.25, 64, 1.3], [3.25, 61, 0.55]],
    [[0, 62, 2.25]],
    // B: a softer sustained voice answers a little higher.
    [[0.5, 69, 1.0], [1.75, 71, 0.7], [2.5, 74, 1.3]],
    [[0, 73, 1.7], [2, 69, 1.15]],
    [[0.25, 71, 0.9], [1.5, 74, 1.45], [3.25, 76, 0.65]],
    [[0, 74, 2.1], [2.75, 69, 0.85]],
    [[0.5, 67, 1.35], [2.0, 71, 0.9], [3.25, 69, 0.6]],
    [[0, 66, 1.9], [2.5, 64, 0.7], [3.25, 62, 0.5]],
    [[0, 67, 1.4], [1.75, 69, 0.7], [2.75, 71, 0.85]],
    [[0.25, 69, 2.65]],
    // A': the same pickup, a different answer and a quiet turnaround to bar one.
    [[0.5, 66, 0.8], [1.5, 69, 1.25], [3, 71, 0.7]],
    [[0, 74, 1.55], [2, 71, 0.75], [3, 69, 0.7]],
    [[0.25, 67, 1.2], [1.75, 66, 0.65], [2.5, 64, 1.0]],
    [[0, 62, 1.8], [2.75, 66, 0.8]],
    [[0.5, 64, 0.8], [1.5, 67, 1.1], [3, 71, 0.65]],
    [[0, 69, 1.4], [1.75, 67, 0.7], [2.75, 66, 0.7]],
    [[0.25, 64, 0.9], [1.5, 61, 1.2], [3, 64, 0.7]],
    [[0, 62, 2.25]],
];

const voicings = {
    D:  { bass: 38, notes: [57, 62, 66, 69] },
    Bm: { bass: 35, notes: [54, 59, 62, 69] },
    G:  { bass: 43, notes: [55, 59, 62, 69] },
    'D/F#': { bass: 42, notes: [57, 62, 66, 69] },
    Em: { bass: 40, notes: [55, 59, 62, 64] },
    A:  { bass: 45, notes: [57, 61, 64, 71] },
    'F#m': { bass: 42, notes: [54, 57, 61, 64] },
};
const harmony = [
    'D', 'Bm', 'G', 'D/F#', 'Em', 'G', 'A', 'D',
    'Bm', 'F#m', 'G', 'D', 'Em', 'Bm', 'G', 'A',
    'D', 'Bm', 'G', 'D/F#', 'Em', 'G', 'A', 'D',
];

// The string's pick position colors its harmonics. The higher modes lose energy
// faster. A mallet excites a different set of modes in a wooden bar.
const instruments = {
    nylon: { attack: .012, release: .20, modes: [
        [1, 1.00, .80], [2.001, .34, .48], [3.004, .21, .36],
        [4.007, .10, .28], [5.012, .074, .18], [7.028, .032, .12],
    ] },
    wood: { attack: .008, release: .24, modes: [
        [1, 1.00, .60], [2.012, .060, .25], [3.98, .26, .115],
        [9.83, .078, .050], [15.9, .025, .028],
    ] },
    bass: { attack: .022, release: .20, modes: [
        [1, .89, 1.5], [2.0005, .56, .91], [3.002, .29, .65],
        [4.007, .13, .42], [5.011, .050, .33],
    ] },
};
const hz = note => 440 * 2 ** ((note - 69) / 12);

export function renderMusic() {
    const length = Math.round(tune.length * barBeats * beatSeconds * sampleRate);
    const mix = new Float64Array(length);

    function addNote(voice, beat, pitch, beats, gain) {
        const start = Math.round(beat * beatSeconds * sampleRate);
        const fundamental = hz(pitch);
        const hold = beats * beatSeconds;
        if (voice === 'flute') {
            const release = .14;
            const count = Math.ceil((hold + release) * sampleRate);
            let phase = 0;
            for (let i = 0; i < count; i++) {
                const t = i / sampleRate;
                const vibrato = .0023 * Math.min(1, t / .28) * Math.sin(tau * (4.25*t + beat*.047));
                phase += tau * fundamental * (1 + vibrato) / sampleRate;
                const attack = 1 - Math.exp(-t / .043);
                const tail = Math.max(0, 1 - Math.max(0, t - hold) / release);
                const breath = .93 + .07 * Math.sin(tau * (t*.75 + beat*.07));
                const wave = Math.sin(phase) + .17*Math.sin(2*phase+.3) + .075*Math.sin(3*phase) + .024*Math.sin(5*phase);
                mix[(start+i) % length] += gain * wave * attack * breath * tail*tail;
            }
            return;
        }
        const { attack, release, modes } = instruments[voice];
        const count = Math.ceil((hold + release) * sampleRate);
        const note = new Float32Array(count);
        for (const [ratio, strength, decay] of modes) {
            if (fundamental*ratio >= sampleRate*.47) continue;
            const radians = tau*fundamental*ratio / sampleRate;
            const a = 2*Math.cos(radians);
            let prev = 0, curr = Math.sin(radians), amplitude = strength;
            const damping = Math.exp(-1/(decay*sampleRate));
            for (let i = 0; i < count; i++) {
                note[i] += amplitude * curr;
                const next = a * curr - prev;
                prev = curr; curr = next; amplitude *= damping;
            }
        }
        for (let i = 0; i < count; i++) {
            const t = i/sampleRate;
            const onset = Math.min(1, t/attack);
            const tail = Math.max(0, 1 - Math.max(0, t-hold)/release);
            mix[(start+i) % length] += gain * note[i] * onset * (2-onset) * tail*tail;
        }
    }

    for (let bar = 0; bar < tune.length; bar++) {
        const beat = bar*barBeats;
        const chord = voicings[harmony[bar]];
        const next = voicings[harmony[(bar+1) % harmony.length]];
        const bridge = bar >= 8 && bar < 16;
        const cadence = bar % 8 === 7;
        addNote('bass', beat, chord.bass, cadence ? 2.7 : 1.65, .24);
        if (!cadence) {
            addNote('bass', beat + 2.01, bar%2 ? chord.bass+7 : chord.bass+12, .98, .135);
            if (bar%4===2) addNote('bass', beat+3.53, next.bass+7, .34, .092);
        }

        // Fingerpicked accompaniment leaves the melody an empty downbeat.
        const pattern = bar%2 === 0
            ? [[.018,0,.83], [.78,2,.65], [1.51,1,.72], [2.27,3,.58], [3.02,2,.66]]
            : [[.023,1,.84], [.55,2,.61], [1.52,3,.70], [2.52,1,.69], [3.26,2,.61]];
        for (const [at, index, accent] of pattern) {
            if (cadence && at>2) continue;
            addNote('nylon', beat+at, chord.notes[index], .85, .15*accent);
        }
        if (cadence) {
            addNote('nylon', beat+2.52, chord.notes[0], .88, .11);
            addNote('nylon', beat+3.035, chord.notes[2], 1.28, .096);
            addNote('nylon', beat+3.55, chord.notes[1], 1.20, .078);
        }
        if (bridge && bar%2===1) {
            addNote('wood',beat+2.52,chord.notes[2],.65,.10);
            addNote('wood',beat+3.26,chord.notes[1],.90,.08);
        }
        for (const [at, pitch, duration] of tune[bar]) {
            const accent = .91 + .09 * Math.sin(.9 + bar*.65 + at);
            addNote(bridge ? 'flute' : 'wood', beat+at+.009, pitch, duration, (bridge ? .202 : .38)*accent);
            // Gentle octave reinforcement under the last phrase rather than another lead.
            if (bar>=16 && at<.6) addNote('nylon', beat+at+.026, pitch-12, duration, .10);
        }
    }

    // A short room response wraps around the downbeat just like the notes themselves.
    const room = [[.027,.10], [.049,.09], [.079,.07], [.123,.055], [.183,.040], [.263,.036], [.325,.020]];
    const wet = mix.slice();
    for (const [seconds, amount] of room) {
        const delay = Math.round(seconds*sampleRate);
        for (let i = 0; i < length; i++) wet[(i+delay) % length] += amount * mix[i];
    }
    let energy = 0, peak = 0;
    for (const sample of wet) { energy += sample*sample; peak = Math.max(peak,Math.abs(sample)); }
    const scale = Math.min(.76/peak, .138/Math.sqrt(energy/length));
    // Start at a quiet zero crossing so the very first play has no click. Rotate
    // the whole loop to keep the ringing strings intact on subsequent repeats.
    let start = 0, quietest = Infinity;
    for (let i = 1; i < sampleRate * .012; i++) {
        if ((wet[i] >= 0) === (wet[i-1] >= 0)) continue;
        const level = Math.max(Math.abs(wet[i]), Math.abs(wet[i-1]));
        if (level < quietest) { quietest = level; start = i; }
    }
    const pcm = new Int16Array(length);
    for (let i = 0; i < length; i++) pcm[i] = Math.round(wet[(i+start) % length] * scale * 32767);
    return pcm;
}
