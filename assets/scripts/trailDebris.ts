import type { Art2D } from './art';
import { START_X, type GameSim } from './sim';
import { PX_PER_METER } from './config';
import { bikeGeometry, PLAYER_ART_SCALE, rideFrame, ridePoint, type RideFrame } from './ridePose';
import { elephantToe } from './rig';
import { MAP_STEP, OBSTACLES, VINE_CLEARANCE, zoneAt, type ObstacleKind, type ZoneId } from './core';

export type TrailMaterial = 'wood' | 'stone' | 'vine' | 'mud' | 'water' | 'grit' | 'soil' | 'wet-print' | 'water-ring';
interface Chip {
    r: number; rot: number; vx: number; vy: number; variant?: number; life?: number; max?: number;
}
interface TrailFragment extends Chip {
    kind: 'debris'; material: TrailMaterial; x: number; y: number; grav: number;
    life: number; max: number; color: string; vr: number; variant: number;
}
type Palette = readonly [body: string, face: string, edge: string];
const pigments: Record<TrailMaterial, readonly [Palette, Palette, Palette]> = {
    wood:  [['#754931','#bf8554','#e6b57d'],['#67483a','#a87959','#cc9c77'],['#47404a','#7f6e69','#a08d7e']],
    stone: [['#5c554e','#aaa196','#d0c4ac'],['#61585a','#a1968b','#c3b7a5'],['#424957','#78848f','#a1acaf']],
    vine:  [['#435339','#7d985d','#bec184'],['#43533c','#7e8c63','#afad81'],['#364a49','#647d68','#8e9c82']],
    mud:   [['#554035','#815941','#ab8565'],['#514047','#795744','#9e7b65'],['#353741','#5b5151','#786d68']],
    water: [['#497270','#90b3ab','#d7e9d4'],['#626f70','#a6afa4','#e0d9bf'],['#354e5b','#687e88','#a3b6b7']],
    'wet-print':  [['#614736','#795b47','#947a60'],['#5f4944','#775a50','#89756b'],['#403d47','#504a55','#655f68']],
    'water-ring': [['#587970','#92afa3','#c3d4c1'],['#636f6b','#98a298','#bbc1ad'],['#42515a','#657a80','#8a9a9a']],
    soil:  [['rgba(135,100,74,.49)','#956f52','#aa8469'],['rgba(124,94,76,.45)','#846d60','#947668'],['rgba(105,100,110,.41)','#665e67','#77717b']],
    grit:  [['#715644','#ab8563','#bf9b75'],['#655044','#997861','#b68c71'],['#45444d','#756f70','#918681']],
};

/** A presentation-only burst from the actual obstacle's footprint. */
export function impactFragments(kind: ObstacleKind, x: number, road: number, zone: ZoneId,
    ground: (x: number) => number, random: () => number = Math.random): TrailFragment[] {
    if (kind === 'boar') return [];
    const wet = kind === 'mud', leaf = kind === 'vine', wood = kind === 'log';
    const ordinary: TrailMaterial = wet ? 'mud' : leaf ? 'vine' : wood ? 'wood' : 'stone';
    const count = wet ? 8 : leaf || kind === 'rock-small' ? 7 : 9;
    const obstacle = OBSTACLES[kind], fragments: TrailFragment[] = [];
    for (let i = 0; i < count; i++) {
        const material = wet && zone === 'terraces' && i % 2 === 0 ? 'water' : ordinary;
        const angle = random(), reach = random(), fan = i % 3;
        const size = i < 2 ? 6 + random() * 2.4 : 2.6 + random() * 2.8;
        const life = leaf ? .66 + random() * .23 : wet ? .39 + random() * .17 : .44 + random() * .23;
        // The front rim ejects a few pieces ahead of the moving animal. The
        // torn rear edge falls behind it, clear of the silhouette on either side.
        const side = fan === 0 ? .30 : fan === 1 ? -.30 : 0;
        const speed = fan === 0 ? 510 + reach * (wet ? 140 : 270)
            : fan === 1 ? -125 + reach * 126 : 105 + reach * 203;
        const originX = x + (side + (random() - .5) * .23) * obstacle.w;
        fragments.push({
            kind: 'debris', material, variant: i % 4,
            x: originX,
            y: leaf ? road - VINE_CLEARANCE - random() * 48
                : ground(originX) - (wet ? 2 + random() * 3 : obstacle.h * (.2 + random() * .51)),
            vx: speed,
            vy: -(wet ? 140 + angle * 143 : leaf ? 84 + angle * 137 : 145 + angle * 201),
            grav: leaf ? 330 : wet ? 930 : wood ? 990 : 1370,
            life, max: life, r: material === 'water' ? size * .86 : size, color: pigments[material][0][0],
            rot: (random() - .5) * 3.9, vr: (random() - .5) * (leaf ? 10 : 15),
        });
    }
    return fragments;
}

export function tyreGrit(x: number, y: number, random: () => number = Math.random): TrailFragment {
    const life = .23 + random() * .17;
    return { kind: 'debris', material: 'grit', variant: random() < .5 ? 0 : 1, x, y: y - 1,
        vx: -65 - random() * 105, vy: -99 - random() * 102, grav: 940, life, max: life,
        r: 1.8 + random() * 1.8, color: pigments.grit[0][0], rot: random() * 4, vr: (random() - .5) * 13 };
}

// Both wet and dry contacts use the grounded toe of each elephant leg pair.
function supportPoint(elephant: boolean, walk: number, front: boolean, air = 0, bikeId?: string): { x: number; y: number } | null {
    if (!elephant) { const g = bikeGeometry(bikeId); return { x: front ? g.front : g.rear, y: 0 }; }
    const near = elephantToe(walk, air, front ? 17 : -24, front ? .19 : 0, !front);
    const far = elephantToe(walk, air, front ? 23 : -18, front ? .69 : .50, !front);
    const toe = near.y >= far.y ? near : far;
    return toe.y < -5 ? null : { x: toe.x * .95, y: toe.y * .95 };
}

function rutAt(s: GameSim, x: number) {
    return s.map.obstacles.find(o => o.k === 'mud' && Math.abs(o.x - x) <= OBSTACLES.mud.hw);
}

function drySurface(s: GameSim, x: number): boolean {
    return !s.map.ramps.some(r => x >= r.x + 18 && x <= r.x + r.len - MAP_STEP) && !rutAt(s, x);
}

export function dustyContact(s: GameSim, x: number, y: number): boolean {
    return !s.isGapAt(x) && Math.abs(s.groundY(x) - y) <= 12 && drySurface(s, x);
}

interface ContactPose {
    elephantWalk: number; visAngle: number; crashT: number; airPose: number;
}

function plantedContact(s: GameSim, pose: ContactPose, frame: RideFrame, center: number, front: boolean) {
    const pad = supportPoint(s.ridingElephant, pose.elephantWalk, front, pose.airPose, s.bike?.id);
    if (!pad) return;
    const local = ridePoint(frame, pad.x, pad.y), x = center + local.x;
    if (s.isGapAt(x)) return;
    const floor = s.groundY(x);
    if (Math.abs(floor - s.y - local.y) <= (s.ridingElephant ? 3.2 : 9)) return { x, floor };
}

type DryMotion = 'roll' | 'jump' | 'land';

function soilChip(kind: DryMotion, front: boolean, force: number, index: number, x: number, floor: number,
    slope: number, random: () => number): TrailFragment {
    const powder = index % 3 !== 2, reach = random();
    const life = (powder ? .21 : .17) + force * .09 + random() * .08;
    const spread = (front ? 1 : -1) * (12 + reach * (22 + force * 56));
    return { kind: 'debris', material: powder ? 'soil' : 'grit', variant: index % 2, x, y: floor - 1.6,
        vx: spread, vy: spread * slope - 8 - random() * (12 + force * 47), grav: powder ? 105 : 360,
        life, max: life, r: (kind === 'roll' ? 1.8 : 2.8) + force * (powder ? 3 : 1) + random() * .95,
        rot: Math.atan(slope) + (random() - .5) * .23, vr: (random() - .5) * (powder ? .6 : 8), color: '' };
}

/** A take-off releases the rear contact and a landing loads both. */
export function rideContactDust(s: GameSim, x: number, y: number, kind: DryMotion,
    impact: number, walk: number, random: () => number = Math.random): TrailFragment[] {
    if (s.flying || s.falling) return [];
    const slope = s.groundSlope(x), scale = PLAYER_ART_SCALE / Math.hypot(1, slope);
    const force = kind === 'roll' ? .12 : kind === 'jump' ? .47 : Math.max(.13, Math.min(1, impact / 1400));
    const out: TrailFragment[] = [];
    const supports = kind === 'land' ? 2 : 1;
    for (let i = 0; i < supports; i++) {
        const front = i === 1, at = supportPoint(s.ridingElephant, walk, front, 0, s.bike?.id);
        if (!at) continue;
        const wx = x + at.x * scale;
        if (!dustyContact(s, wx, y + (wx - x) * slope)) continue;
        const floor = s.groundY(wx), count = kind === 'roll' ? 1 : 1 + Math.round(force * 3);
        for (let j = 0; j < count; j++) out.push(soilChip(kind, front, force, j, wx, floor, slope, random));
    }
    return out;
}

/** Powder starts again when the displayed rear wheel or foot reaches the dry bank. */
export function rollingDust(s: GameSim, pose: ContactPose): TrailFragment | undefined {
    if (!s.grounded || s.flying || s.falling) return;
    const center = s.x + s.speedNow * (s.renderAheadSec ?? 0);
    const at = plantedContact(s, pose, rideFrame(s, pose.visAngle, 0, pose.crashT), center, false);
    if (at && drySurface(s, at.x)) return soilChip('roll', false, .12, 0, at.x, at.floor, s.groundSlope(at.x), Math.random);
}

const wetCrossings = [[-.94, -.71, -.16, .44], [-.86, -.21, .36, .82]] as const;

function wetStroke(s: GameSim, zone: ZoneId, front: boolean, stroke: number, x: number, ground: number, room: number, impact: number): TrailFragment {
    const slope = s.groundSlope(x), paddy = zone === 'terraces';
    const lead = stroke === 0 && front, elephant = s.ridingElephant;
    let material: TrailMaterial = paddy && stroke % 2 === 0 ? 'water' : 'mud';
    let variant = lead ? 4 : stroke, r: number, vx = 0, vy = 0, grav = 0, vr = 0, life: number;
    if (impact > 0) {
        // A loaded wheel or pad folds a short lip outwards at the point it lands.
        material = paddy ? 'water' : 'mud';
        variant = (elephant ? 6 : 4) + (front ? 0 : 1);
        r = (paddy ? 5.6 : 4.9) + 4.5 * impact + (elephant ? .85 : 0);
        vx = s.speedNow * (front ? (elephant ? .40 : .86) : -.16);
        const lift = elephant ? 94 + impact * 94 : 125 + impact * 123;
        vy = vx * slope - lift;
        grav = 1110;
        life = .26 + .13 * impact;
    } else if (stroke === 2) {
        material = paddy ? 'water-ring' : 'wet-print';
        variant = elephant ? 1 : 0;
        r = Math.min(room * .78, elephant ? 11 : 13);
        life = paddy ? .37 : .46;
    } else {
        // The bow breaks ahead of the front tyre. The trailing contact sheds a
        // lower fan behind it as it leaves the saturated earth.
        const size = front && stroke < 2 ? 6 + Math.random() * 2.4 : 2.6 + Math.random() * 2.8;
        r = size * (paddy && stroke % 2 === 0 ? .86 : 1) * (lead ? 1.04 : front ? .88 : .76);
        vx = s.speedNow * (front ? (lead ? 1.24 : .88) : -.20) + (Math.random() - .30) * 30;
        vy = vx * slope - (lead ? 136 : front ? 106 : 95) - size * (elephant ? 11 : 8);
        grav = lead ? 820 : 785;
        vr = (Math.random() - .5) * (lead ? 2 : 15);
        life = .39 + Math.random() * .17;
    }
    return { kind: 'debris', material, variant, x, y: ground - 1.5, vx, vy, grav, vr,
        r, rot: Math.atan(slope), life, max: life, color: '' };
}

/** A single mud event supplies a small number of drops for this whole crossing.
 * Their release follows the wheel or planted foot as it reaches each part of the rut. */
export class RutSplash {
    private readonly stages = [0, 0];
    private zone: ZoneId;
    private touchdown = -Infinity;
    private impact = 0;
    private loaded = [false, false];

    private constructor(private readonly ride: GameSim, private readonly center: number) {
        this.zone = zoneAt((center - START_X) / PX_PER_METER).zone.id;
    }

    static at(s: GameSim, center: number, current?: RutSplash): RutSplash {
        return current?.ride === s && current.center === center ? current : new RutSplash(s, center);
    }

    /** A rear contact can land in the water while the rider's centre is already ashore. */
    static landing(s: GameSim, x: number, walk: number, impact: number, current?: RutSplash): RutSplash | undefined {
        const scale = PLAYER_ART_SCALE / Math.hypot(1, s.groundSlope(x));
        for (const front of [false, true]) {
            const point = supportPoint(s.ridingElephant, walk, front, 0, s.bike?.id);
            const rut = point && rutAt(s, x + point.x * scale);
            if (!rut) continue;
            const splash = RutSplash.at(s, rut.x, current);
            splash.touchdown = s.time;
            splash.impact = Math.min(1, impact / 1400);
            splash.loaded[0] = splash.loaded[1] = false;
            return splash;
        }
        return undefined;
    }

    advance(s: GameSim, pose: ContactPose, particles: Pick<TrailFragment[], 'push'>): boolean {
        const half = OBSTACLES.mud.hw;
        const center = s.x + s.speedNow * (s.renderAheadSec ?? 0);
        if (s !== this.ride || s.state !== 'running' || s.falling || s.flying || Math.abs(center - this.center) > half + 70) return false;
        if (!s.grounded) return true;
        const frame = rideFrame(s, pose.visAngle, 0, pose.crashT);
        for (let pair = 0; pair < 2; pair++) {
            const front = pair === 0, at = plantedContact(s, pose, frame, center, front);
            if (!at) continue;
            const { x, floor } = at, position = (x - this.center) / half;
            const loaded = !this.loaded[pair] && this.impact > (s.ridingElephant ? .43 : .55)
                && s.time - this.touchdown < (s.ridingElephant ? .115 : .055);
            if (Math.abs(position) > 1) {
                // The far pad can land on firm earth while its partner is still
                // in the rut. Its powder waits for that pad to meet the bank.
                if (s.ridingElephant && loaded && drySurface(s, x)) {
                    const slope = s.groundSlope(x), count = 1 + Math.round(this.impact * 2);
                    for (let i = 0; i < count; i++) particles.push(soilChip('land', front, this.impact, i, x, floor, slope, Math.random));
                    this.loaded[pair] = true;
                }
                continue;
            }
            const marks = wetCrossings[pair], first = this.stages[pair];
            while (this.stages[pair] < marks.length && position >= marks[this.stages[pair]]) this.stages[pair]++;
            if (this.stages[pair] === first) continue;
            // Fast or airborne approaches can pass several marks before contact.
            // Only the one currently beneath this wheel or foot releases material.
            const stroke = this.stages[pair] - 1, room = half - Math.abs(x - this.center);
            if (!loaded && stroke === 2 && room < 3) continue;
            particles.push(wetStroke(s, this.zone, front, stroke, x, floor, room, loaded ? this.impact : 0));
            if (loaded) this.loaded[pair] = true;
        }
        return this.stages[0] < 4 || this.stages[1] < 4;
    }
}

export function turnFragment(chip: { material?: TrailMaterial; rot: number; vr: number; vx: number }, dt: number): void {
    chip.rot += chip.vr * dt;
    if (chip.material === 'vine') chip.vx /= 1 + 2.4 * dt;
}

export function landFragment(chip: { material?: TrailMaterial; y: number; vx: number; vy: number; vr: number; life: number }, floor: number): void {
    chip.y = floor;
    if (chip.material === 'mud' || chip.material === 'water' || chip.material === 'vine' || chip.material === 'soil') {
        chip.vy = 0; chip.vx *= .25; chip.vr = 0;
        chip.life = Math.min(chip.life, chip.material === 'vine' ? .15 : .075);
    } else {
        chip.vy *= chip.material === 'wood' ? -.22 : -.35; chip.vx *= .6;
    }
}

function polygon(p: Art2D, color: string, points: readonly number[]): void {
    p.setFill(color); p.beginPath(); p.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
    p.closePath(); p.fill();
}
const bark = [-1.72,-.27, -.91,-.48, 1.11,-.33, 1.88,-.52, 1.39,-.05, 1.80,.03, .88,.29, -1.68,.42, -1.37,.12, -1.92,.17];
const grain = [-1.69,-.25, -.91,-.46, 1.10,-.31, 1.83,-.49, .96,-.06, -.53,.02];
const stone = [-1.10,-.05, -.64,-.66, .29,-.80, 1.19,-.19, .69,.55, -.33,.72, -.93,.34];
const fracture = [-.63,-.64, .28,-.78, 1.16,-.2, .17,.17, -.91,.30];
// Rear-wheel grit is emitted continuously. Project its two tiny faces directly
// so each grain needs no saved transform, especially on the Creator Graphics pen.
function drawGrit(p: Art2D, chip: Chip, ink: Palette, x: number, y: number): void {
    const dx = Math.cos(chip.rot) * chip.r, dy = Math.sin(chip.rot) * chip.r;
    const breadth = chip.variant ? .37 : .51, nx = -dy * breadth, ny = dx * breadth;
    const ax = x - .48 * dx - nx, ay = y - .48 * dy - ny;
    const bx = x + .42 * dx - .91 * nx, by = y + .42 * dy - .91 * ny;
    p.setFill(ink[1]); p.beginPath(); p.moveTo(x - 1.12 * dx, y - 1.12 * dy);
    p.lineTo(ax, ay); p.lineTo(bx, by); p.lineTo(x + dx, y + dy);
    p.lineTo(x + .35 * dx + nx, y + .35 * dy + ny); p.lineTo(x - .52 * dx + nx, y - .52 * dy + ny);
    p.closePath(); p.fill();
    if (chip.r > 2.8) {
        p.setFill(ink[2]); p.beginPath(); p.moveTo(ax, ay);
        p.lineTo(bx, by); p.lineTo(x + .72 * dx - .19 * nx, y + .72 * dy - .19 * ny);
        p.closePath(); p.fill();
    }
}

/** Local cut faces, torn fibres and water highlights stay legible at riding zoom. */
export function drawTrailFragment(p: Art2D, material: TrailMaterial, chip: Chip,
    x: number, y: number, night: number): void {
    const ink = pigments[material][night < .28 ? 0 : night < .73 ? 1 : 2];
    if (material === 'grit') { drawGrit(p, chip, ink, x, y); return; }
    if (material === 'water-ring' || material === 'wet-print') {
        const age = 1 - (chip.life ?? 1) / (chip.max ?? 1);
        p.save(); p.translate(x, y); p.rotate(chip.rot);
        const radius = chip.r * (.35 + .6 * Math.sqrt(age));
        const depth = chip.variant ? 1.45 : 1;
        if (material === 'water-ring') {
            // Both broken crescents occupy the same shallow surface.
            p.setStroke(ink[1], 1.15); p.beginPath(); p.moveTo(-radius, 0);
            p.quadraticCurveTo(-radius * .74, -2.6 * depth, radius * .14, -2.2 * depth);
            p.moveTo(radius * .38, 1.1 * depth); p.quadraticCurveTo(radius * .86, .87 * depth, radius, -.20); p.stroke();
        } else {
            p.setFill(ink[0]); p.beginPath(); p.moveTo(-radius, -.12);
            p.quadraticCurveTo(-radius * .31, -1.4 * depth, radius * .66, -.71 * depth);
            p.lineTo(radius, -.12); p.quadraticCurveTo(radius * .52, .94 * depth, -radius * .39, .82 * depth);
            p.closePath(); p.fill();
        }
        p.restore(); return;
    }
    const v = chip.variant || 0, wet = material === 'mud' || material === 'water';
    p.save(); p.translate(x, y); p.rotate(wet && v < 4 ? Math.atan2(chip.vy, chip.vx) : chip.rot);
    const backwards = wet && v >= 4 && v % 2 !== 0;
    const flattened = wet && v >= 6 || v < 4 && v % 2 !== 0;
    p.scale(backwards ? -chip.r : chip.r, chip.r * (flattened ? .76 : 1));
    if (material === 'soil') {
        // A low, torn edge of powder follows the track rather than billowing upward.
        p.setFill(ink[0]); p.beginPath(); p.moveTo(-1.85,.14);
        p.quadraticCurveTo(-1.23,-.03,-.76,-.23); p.quadraticCurveTo(-.41,-.41,-.13,-.29);
        p.quadraticCurveTo(.27,-.71,.67,-.29); p.quadraticCurveTo(.92,-.22,1.27,-.18);
        p.quadraticCurveTo(1.72,.05,1.95,.11); p.quadraticCurveTo(.05,.37,-1.85,.14);
        p.closePath(); p.fill();
    } else if (material === 'wood') {
        if (v === 2) p.scale(.62, 1.35);
        polygon(p, ink[0], bark); polygon(p, ink[1], grain);
        if (chip.r > 4) {
            p.setStroke(ink[2], .16); p.beginPath(); p.moveTo(-1.13, -.19); p.lineTo(.94, -.24); p.stroke();
        }
    } else if (material === 'stone') {
        if (v % 2) p.scale(-1, .87);
        polygon(p, ink[0], stone); polygon(p, v === 1 ? ink[2] : ink[1], fracture);
    } else if (material === 'vine') {
        p.scale(1, .55 + .45 * Math.abs(Math.cos(chip.rot * .8 + v)));
        p.setFill(ink[v === 2 ? 0 : 1]); p.beginPath();
        if (v === 2) {
            p.moveTo(-1.85,-.75); p.quadraticCurveTo(-.94,.91,.02,.27); p.quadraticCurveTo(1.14,-.59,1.64,.38);
            p.quadraticCurveTo(1.04,-.14,.19,.54); p.quadraticCurveTo(-1.04,1.28,-1.85,-.75);
        } else {
            p.moveTo(-1.50,.11); p.quadraticCurveTo(-.22,-1.19,1.74,-.35);
            p.quadraticCurveTo(.60,-.14,.24,.43); p.quadraticCurveTo(-.51,.83,-1.50,.11);
        }
        p.closePath(); p.fill();
        if (v !== 2 && chip.r > 3.5) {
            p.setStroke(ink[2], .15); p.beginPath(); p.moveTo(-1.12,.12); p.quadraticCurveTo(-.10,.01,1.12,-.22); p.stroke();
        }
    } else if (wet && v >= 4) {
        // Rounded weight below the torn lip keeps the bow wave attached to the tyre.
        p.setFill(ink[1]); p.beginPath(); p.moveTo(-1.65,.15);
        p.quadraticCurveTo(-.35,.19,.50,-.85); p.quadraticCurveTo(.83,-1.19,.95,-1.09);
        p.quadraticCurveTo(.91,-.69,.62,-.40); p.quadraticCurveTo(1.26,-.72,1.49,-.54);
        p.quadraticCurveTo(.81,.41,-.22,.48); p.quadraticCurveTo(-1.02,.52,-1.65,.15);
        p.closePath(); p.fill();
        p.setStroke(ink[2], .16); p.beginPath(); p.moveTo(-.92,.12);
        p.quadraticCurveTo(-.10,-.05,.52,-.76); p.stroke();
    } else if (material === 'water' && v === 0) {
        // A short sheet breaks off the lip of the flooded rut before the drops.
        p.setFill(ink[0]); p.beginPath(); p.moveTo(-2.14,.25);
        p.quadraticCurveTo(-.87,.40,.73,-.93); p.quadraticCurveTo(.61,-.35,.36,-.07);
        p.quadraticCurveTo(1.18,-.56,1.75,-.44); p.quadraticCurveTo(.95,.53,.14,.64);
        p.quadraticCurveTo(-.96,.82,-2.14,.25); p.closePath(); p.fill();
        p.setStroke(ink[2], .22); p.beginPath(); p.moveTo(-1.58,.31);
        p.quadraticCurveTo(-.56,.36,.53,-.65); p.stroke();
    } else {
        p.setFill(ink[v === 3 ? 0 : 1]); p.beginPath(); p.moveTo(-1.38,.13);
        p.quadraticCurveTo(-.51,-.04,-.03,-.53); p.quadraticCurveTo(.83,-.97,1.04,-.15);
        p.quadraticCurveTo(1.16,.64,.31,.61); p.quadraticCurveTo(-.46,.50,-1.38,.13); p.closePath(); p.fill();
        if (material === 'water' || chip.r > 4.8) {
            p.setStroke(ink[2], .18); p.beginPath(); p.moveTo(.10,-.34); p.quadraticCurveTo(.44,-.53,.64,-.37); p.stroke();
        }
    }
    p.restore();
}
