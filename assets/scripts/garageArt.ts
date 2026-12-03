import { drawBike, drawCat, drawDog, drawEagle, drawElephant, drawRider, type Art2D } from './art';
import type { AnimalId, BikeDef } from './config';
import { bikeGeometry, chassisPosition } from './ridePose';
import { rigBike, rigCat, rigDog, rigEaglePerched, rigElephant, rigRider, type PartPainter } from './rig';

const GARAGE_TRACK = 134;
const PREVIEW_SPEED = 129;

function stamp(p: PartPainter, name: string, x: number, y: number, size: number): void {
    if (!p.has(name)) return;
    p.save(); p.translate(x, y); p.scale(size, size); p.part(name); p.restore();
}

/** A quiet overlook at the edge of the same valley, in a 260 × 150 window.
 * Ground and actors are separate so Creator can clip its panorama sprite. */
export function garageValley(p: PartPainter, time: number): void {
    const drift = Math.sin(time * .075) * 12;
    if (p.has('vista-jungle')) {
        stamp(p, 'vista-jungle', -148 + drift, -7, .305);
    } else {
        const a = p.vec;
        a.beginPath(); a.moveTo(0, 0); a.lineTo(260, 0); a.lineTo(260, 150); a.lineTo(0, 150); a.closePath(); a.setFill('#c7d8c4'); a.fill();
        a.beginPath(); a.moveTo(0, 88); a.quadraticCurveTo(46, 49, 77, 78); a.quadraticCurveTo(133, 32, 165, 64);
        a.quadraticCurveTo(210, 29, 260, 71); a.lineTo(260, 150); a.lineTo(0, 150); a.closePath(); a.setFill('#8ba9a2'); a.fill();
    }
    stamp(p, 'bg-palm', 8 + drift * 1.5, 113, .47);
    stamp(p, 'bg-bush', -8 + drift * 1.6, 114, .54);
    stamp(p, 'bg-hut', 237 + drift * 1.6, 113, .53);
    stamp(p, 'bg-reeds', 259 + drift * 1.7, 114, .36);
}

const verge = (x: number): number => 111.3 + Math.sin(x * .026) * 1.8 + Math.sin(x * .011 + .8) * 1.1;
const noise = (n: number): number => { const s = Math.sin(n * 143.63 + 28.1) * 25462.5; return s - Math.floor(s); };
function earthBand(a: Art2D, color: string, shift: number, dx: number, wave: number): void {
    a.beginPath(); a.moveTo(-5, 151);
    for (let x = -5; x <= 271; x += 12) a.lineTo(x, verge(x + dx) + shift + Math.sin((x + dx) * .057) * wave);
    a.lineTo(271, 151); a.closePath(); a.setFill(color); a.fill();
}
function shade(a: Art2D, x: number, y: number, width: number, height: number, color: string): void {
    a.beginPath(); a.ellipse(x, y, width, height, -.015); a.setFill(color); a.fill();
}

export function garageTrack(a: Art2D, time: number, moving: boolean): void {
    const travel = moving ? time * PREVIEW_SPEED : 0;
    earthBand(a, '#6e7852', -2.7, 0, .65);
    earthBand(a, '#a49a6b', -.65, 0, .5);
    earthBand(a, '#9e7752', 1.6, 0, .7);
    earthBand(a, '#c59a6c', 4.5, 0, .91);
    earthBand(a, '#cb9e73', 9, 0, 1);
    earthBand(a, '#b58a63', 31.4, 0, .84);
    earthBand(a, '#a4825d', 36, 0, 1.2);
    for (let row = 0; row < 3; row++) {
        const step = row === 0 ? 29 : row === 1 ? 41 : 27;
        const speed = travel * (.70 + row * .20), slot = Math.floor(speed / step);
        for (let i = -1; i < 260 / step + 1; i++) {
            const id = (slot + i) * 7 + row * 293, v = noise(id + 2);
            const x = i * step - speed % step + v * (step - 4);
            const y = 117 + row * 13.4 + noise(id + 4) * 3.5;
            if (row === 0) {
                shade(a, x, y, 1 + v * 1.7, .47, '#98784f');
            } else {
                const len = 1.5 + noise(id + 9) * 4.5;
                a.beginPath(); a.moveTo(x - len, y + .4);
                a.quadraticCurveTo(x - len * .25, y - 1.1 - v, x + len * .6, y - .4);
                a.lineTo(x + len, y + .4); a.quadraticCurveTo(x, y + 1.3, x - len, y + .4);
                a.setFill(row === 1 ? '#b18962' : '#917454'); a.fill();
                a.beginPath(); a.moveTo(x - len * .6, y + .05); a.quadraticCurveTo(x - .1, y - .85 - v * .5, x + len * .5, y - .2);
                a.setStroke(row === 1 ? '#ddba8c' : '#bb9d74', .56); a.stroke();
            }
        }
    }
    // Vary the blade count and lean on the far verge, clear of the contact patches.
    for (let i = 0; i < 14; i++) {
        const x = i * 22 + noise(i * 9) * 9 - 11, y = verge(x) - .2, h = 1.6 + noise(i + 3) * 3;
        a.beginPath(); a.moveTo(x - 3, y); a.quadraticCurveTo(x - 1, y - h, x - .8, y - h - 1);
        a.lineTo(x + .1, y - 1); a.lineTo(x + 1.8, y - h * .7); a.lineTo(x + 1.1, y); a.closePath();
        a.setFill(i % 3 ? '#737e57' : '#9c9c68'); a.fill();
    }
}

export function garageMotor(p: PartPainter, time: number, bike: BikeDef, outfit: string | null, clothes: boolean): void {
    const g = bikeGeometry(bike.id);
    const size = clothes ? 1.58 : 1.45, phase = time * PREVIEW_SPEED / (size * g.tyre);
    const cycle = (time + 1.55) % 6.8, k = Math.max(0, Math.min(1, (cycle - 3.1) / 1.05));
    const wheelie = Math.sin(k * Math.PI) ** 2;
    const landing = Math.min(1, Math.max(0, (cycle - 4.12) / .24));
    const load = .76 * Math.sin(Math.PI * landing);
    const chassis = chassisPosition(phase, true, load), x = 132;
    const y = clothes ? GARAGE_TRACK + 6 : GARAGE_TRACK;
    shade(p.vec, x, y + 1, 59, 3.2, 'rgba(75,52,35,.23)');
    shade(p.vec, x + g.rear * size, y + .7, 10, 1.7, 'rgba(61,48,32,.36)');
    shade(p.vec, x + g.front * size, y + .7, 10 - wheelie * 5, 1.6, 'rgba(61,48,32,.29)');
    p.save(); p.translate(x, y); p.scale(size, size);
    p.translate(g.rear, 0); p.rotate(-.202 * wheelie); p.translate(-g.rear, 0);
    if (!rigBike(p, { id: bike.id, wheelA: phase, bob: chassis - load * 4.5, compress: load })) drawBike(p.vec, { color: bike.color, id: bike.id, wheelA: phase, bob: chassis });
    p.translate(0, chassis);
    const pose = {
        outfit, t: time, mode: 'bike' as const, lean: .43 - wheelie * .2, air: wheelie * .2,
        balance: Math.sin(phase * .34 - .52) * .7, tuck: 0, absorb: load, flail: 0, reach: g
    };
    if (!rigRider(p, g.hip[0], g.hip[1], pose)) drawRider(p.vec, g.hip[0], g.hip[1], pose);
    p.restore();
}

export function garageAnimal(p: PartPainter, time: number, id: AnimalId, wear: string | null): void {
    const a = p.vec, y = GARAGE_TRACK - 2;
    shade(a, 130, y + 1, id === 'elephant' ? 52 : id === 'eagle' ? 19 : 31, id === 'elephant' ? 3.7 : 2.5, 'rgba(65,53,38,.23)');
    p.save(); p.translate(id === 'eagle' ? 141 : 126, y);
    if (id === 'cat') {
        p.scale(2.85, 2.85); if (!rigCat(p, time, 'sit', wear)) drawCat(a, time, 'sit', wear);
    } else if (id === 'dog') {
        p.scale(2.52, 2.52); if (!rigDog(p, time, 'sit', wear)) drawDog(a, time, 'sit', wear);
    } else if (id === 'eagle') {
        // A folded wing leaves the crown band and gold coverts in plain view.
        stamp(p, 'prop-stump', 0, 1, 1.38);
        p.translate(0, -27); p.scale(2.16, 2.16);
        if (!rigEaglePerched(p, time, wear)) drawEagle(a, time, 0, wear, true);
    } else {
        p.scale(1.50, 1.50);
        const weight = .12 * Math.sin(time * 1.14);
        if (!rigElephant(p, time, weight, wear, .14 + .13 * Math.sin(time * 1.65))) drawElephant(a, time, weight, wear);
    }
    p.restore();
}

/** Warm sunlight comes through the unpainted patches of grit. Foreshortening
 * the course's earth painting keeps its grain on the road plane. */
export function garageSurface(p: PartPainter, time: number, moving: boolean): void {
    const travel = moving ? time * PREVIEW_SPEED : 0;
    if (p.has('trail-earth')) {
        const span = 237, shift = travel * .86;
        const first = Math.floor(shift / span);
        for (let i = first; i * span - shift < 260; i++) {
            const flip = Math.abs(i % 2) === 1;
            p.save(); p.fade?.(.25);
            p.translate(i * span - shift + (flip ? span : 0), 117);
            p.scale((flip ? -1 : 1) * (span + .15) / 1056, .073);
            p.part('trail-earth'); p.restore();
        }
    }
    if (!p.has('trail-seam')) return;
    for (let row = 0; row < 2; row++) {
        const span = row === 0 ? 115 : 160, shift = travel * (row === 0 ? .65 : 1.06);
        const first = Math.floor(shift / span) - 1;
        for (let i = first; i * span - shift < 322; i++) {
            const v = noise(i * 7 + row * 73);
            p.save(); p.fade?.(row === 0 ? .19 : .38);
            p.translate(i * span - shift + v * 38, row === 0 ? 116 + v * 2 : 146 + v * 2);
            p.scale((i % 2 ? -1 : 1) * (.083 + v * .11), row === 0 ? .027 : .054 + v * .024);
            p.part('trail-seam'); p.restore();
        }
    }
}
