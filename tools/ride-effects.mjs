// Deterministic mono samples for the motorcycle, passenger calls, collisions and coins.
export const effectSampleRate = 22050;
const tau = 2 * Math.PI;
const { sin, exp } = Math;
const recipes = new Map();

function addSound(name, duration, draw, loop = false) {
    recipes.set(name, { duration, draw, loop });
}

export function renderEffect(name) {
    const { duration, draw, loop } = recipes.get(name);
    const length = Math.round(duration * effectSampleRate);
    const wave = new Float32Array(length);
    let seed = 173;
    for (const ch of name) seed = Math.imul(seed, 33) + ch.charCodeAt(0);

    let bass = 0, low = 0, mid = 0, phase = 0;
    function oscillator(hz) {
        phase += hz / effectSampleRate;
        return tau * phase;
    }

    let sum = 0;
    for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        bass += 0.019 * (noise - bass);
        low += 0.12 * (noise - low);
        mid += 0.43 * (noise - mid);
        const t = i / effectSampleRate;
        const fade = loop ? 1 : Math.min(1, t / .003, (duration - t) / .012);
        wave[i] = draw(t, low, mid - low, bass, oscillator) * fade;
        sum += wave[i];
    }
    if (!loop) return quantize(wave, 0);

    // Crossfade the exhaust loop and trim the section already mixed into its end.
    const overlap = Math.round(.045 * effectSampleRate);
    for (let i = 0; i < overlap; i++) {
        const fade = i / overlap;
        const tail = length - overlap + i;
        wave[tail] = (1 - fade) * wave[tail] + fade * wave[i];
    }
    return quantize(wave.subarray(overlap), sum / length);
}

function quantize(wave, mean) {
    let peak = 0;
    for (const sample of wave) peak = Math.max(peak, Math.abs(sample - mean));
    const pcm = new Int16Array(wave.length);
    for (let i = 0; i < wave.length; i++) pcm[i] = Math.round((wave[i] - mean) / peak * 23500);
    return pcm;
}

function bell(t, hz, decay) {
    if (t < 0) return 0;
    return (1 - exp(-t * 175)) * exp(-t / decay)
        * (sin(tau * hz * t) + .22 * sin(tau * hz * 2.64 * t) * exp(-t * 18));
}

function burst(t, attack, decay) {
    return t < 0 ? 0 : (1 - exp(-t / attack)) * exp(-t / decay);
}

function fragments(t, bright, hits) {
    let value = 0;
    for (const at of hits) value += bright * burst(t - at, .001, .014);
    return value;
}

addSound('engine', 1.42, (t, low, _, bass, phase) => {
    const p = phase(49 + 1.4 * sin(tau * 2.1 * t) + .6 * sin(tau * 5.9 * t));
    const fire = (.76 + .24 * sin(p * .5))
        * (sin(p) + .44 * sin(2 * p + .35) + .23 * sin(3 * p) + .1 * sin(5 * p));
    return fire * .46 + low * (.4 + .19 * sin(p)) + .32 * bass;
}, true);

addSound('impact', .43, (t, low, mid) =>
    .72 * bell(t, 77, .105) + .43 * bell(t, 156, .068) + 2.1 * low * burst(t, .002, .13)
    + 1.1 * fragments(t, mid, [.012, .033, .055, .094, .13, .20, .25]));
addSound('block', .31, (t, low, mid) =>
    low * burst(t, .002, .065) + .42 * bell(t, 357, .09) + .55 * bell(t - .015, 608, .075)
    + mid * burst(t - .07, .004, .045));
addSound('crush', .58, (t, low, mid, bass) =>
    3.2 * bass * burst(t, .005, .15) + .56 * bell(t, 94, .15)
    + 2.4 * low * burst(t - .075, .003, .09) + fragments(t, mid, [.11, .15, .19, .26, .35, .41]));

addSound('coin', .18, t => bell(t, 987, .035) + .35 * bell(t - .026, 1479, .046));
addSound('coin-high', .18, t => bell(t, 1109, .035) + .35 * bell(t - .026, 1661, .046));

addSound('cat', .46, (t, low, _, bass, phase) => {
    const p = phase(394 + 120 * sin(Math.PI * t / .43) - 125 * t / .46 + 8 * sin(tau * 17 * t));
    return burst(t, .033, .14) * (sin(p) + .52 * sin(2 * p) + .38 * sin(3 * p) * (.7 + .3 * sin(t * 12))
        + .18 * sin(5 * p) + bass + .12 * low);
});

addSound('dog', .43, (t, low, mid, _, phase) => {
    const firstBark = t < .17;
    const barkTime = firstBark ? t : t - .19;
    const envelope = burst(barkTime, .007, .039) * (firstBark ? 1 : .73);
    const p = phase(173 + 150 * exp(-Math.max(0, barkTime) * 22) + 8 * sin(tau * 36 * t));
    return envelope * (.80 * sin(p) + .39 * sin(2 * p) + .32 * sin(4 * p) + 1.8 * low + .54 * mid);
});

addSound('eagle', .53, (t, low, mid, _, phase) => {
    const firstCall = t < .22;
    const callTime = firstCall ? t : t - .235;
    const envelope = burst(callTime, .023, .075) * (firstCall ? .86 : .7);
    const p = phase(1200 + 640 * exp(-Math.max(0, callTime) * 10) + 30 * sin(tau * 25 * t));
    return envelope * (sin(p) + .14 * sin(2 * p) + .44 * mid) + low * burst(t, .032, .13);
});

addSound('elephant', .62, (t, low, mid, _, phase) => {
    const p = phase(242 + 113 * sin(Math.PI * Math.min(1, t / .5)) + 6 * sin(tau * 17 * t));
    const envelope = burst(t, .047, .22) * (.80 + .20 * sin(tau * 24 * t));
    return envelope * (.65 * sin(p) + .49 * sin(2 * p) + .45 * sin(3 * p)
        + .3 * sin(4 * p) + .25 * sin(6 * p) + low + .15 * mid);
});

export const effectNames = [...recipes.keys()];
