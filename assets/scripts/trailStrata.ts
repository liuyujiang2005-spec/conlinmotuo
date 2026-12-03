import type { Art2D } from './art';
import type { ZoneId } from './core';

type Point = [x: number, depth: number];
type Polygon = Point[];
type Mark = { contour: Polygon; left: number; right: number; shallowest: number };
type BankTile = { zone: ZoneId; pigments: Mark[][] };

// Coordinates in a tile are (distance, depth below the local trail). Keeping
// the marks in those coordinates lets the very same drawing wrap around a hill.
const TILE = 384;
const tiles = new Map<number, BankTile>();

function hash(index: number): number {
    let h = Math.imul(index ^ (index >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, step: number, salt: number): number {
    const cell = Math.floor(x / step);
    const t = x / step - cell, smooth = t * t * (3 - 2 * t);
    const a = hash(cell + salt);
    return a + (hash(cell + salt + 1) - a) * smooth;
}

/** Pigment order follows the painting order: the coarse washes share a
 * silhouette; exposed rock and the dry marks are broken at their edges. */
enum Ink { Shade, Ochre, Cool, Silt, Rock, Undercut, Light, Grit, Pore, Root, RootLight, Count }

function makeTile(slot: number, zone: ZoneId): BankTile {
    const layers: Polygon[][] = Array.from({ length: Ink.Count }, () => []);
    let sequence = Math.imul(slot, 1973) + 7381;
    const rnd = () => hash(++sequence);
    const wet = zone === 'river' || zone === 'terraces';

    // Lay pigment along a path with independently varying margins. The same
    // brush can travel across bedding or straight down through the root mat.
    function brush(ink: Ink, x: number, z: number, dx: number, dz: number,
        radius: number, bend: number, steps = 8): void {
        const len = Math.hypot(dx, dz);
        if (len === 0) return;
        const nx = -dz / len, nz = dx / len;
        const phase = rnd() * Math.PI * 2;
        const top: Polygon = [], bottom: Polygon = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps, swell = Math.sin(Math.PI * t);
            const axis = swell * (bend + Math.sin(t * 8 + phase) * radius * .28);
            const half = swell ** .67 * radius;
            const l = axis - half * (.63 + .65 * rnd()), r = axis + half * (.63 + .65 * rnd());
            top.push([x + t * dx + l * nx, z + t * dz + l * nz]);
            bottom.push([x + t * dx + r * nx, z + t * dz + r * nz]);
        }
        layers[ink].push([...top, ...bottom.slice(1, -1).reverse()]);
    }

    // Different pieces of a bed share their inclination. The face fades into
    // soil as small, increasingly disjoint smears at the buried end.
    function shale(x: number, z: number, size: number, thick: number, dip: number): void {
        brush(Ink.Cool, x - size * .13, z - thick / 4, size * 1.22, dip + thick * .38, thick * .7, 3);
        brush(Ink.Shade, x + size * .08, z + thick * .17, size, dip, thick * .58, thick * .18);
        brush(Ink.Rock, x, z, size, dip, thick * .42, -thick * .07);
        for (let j = 0; j < 7; j++) {
            const t = rnd() * .72, v = (rnd() - .5) * thick * .5;
            const extent = (.08 + rnd() * .35) * size * (1 - t);
            brush(j % 3 === 0 ? Ink.Undercut : Ink.Silt, x + t * size,
                z + t * dip + v, extent, dip * extent / size + (rnd() - .55) * 3,
                1 + rnd() * 2.1, (rnd() - .5) * 3, 4);
        }
        for (let j = 0; j < 3; j++) {
            const pos = .07 + j * .25 + rnd() * .1;
            brush(Ink.Light, x + size * pos, z + pos * dip - thick * (.16 + rnd() * .22),
                (.13 + rnd() * .13) * size, (.1 + rnd() * .14) * dip, .6 + rnd() * .9, -1.2, 4);
        }
    }

    function cobble(x: number, z: number, size: number): void {
        const h = size * (.32 + .40 * rnd()), tilt = (rnd() - .6) * h * .6;
        const left: Point = [x - size * .58, z + tilt];
        const top: Point = [x - size * (.04 + rnd() * .16), z - h * .55];
        const end: Point = [x + size * .55, z - tilt];
        const foot: Point = [x + size * .24, z + h * .42];
        layers[Ink.Rock].push([left, [x - size * .4,z - h * .36], top,
            [x + size * .32,z - h * .4 - tilt], end, foot, [x - size * .22,z + h * .38]]);
        layers[Ink.Undercut].push([left, [x - size * .22,z + h * .18],
            [x + size * .27,z + h * .1 - tilt], end, foot, [x - size * .22,z + h * .38]]);
        if (rnd() > .56) layers[Ink.Light].push([[x - size * .4,z - h * .27], top,
            [x + size * .13,z - h * .46], [x - size * .14,z - h * .31]]);
    }

    // Tiny mineral fragments are deposited in patches where water has washed
    // finer sediment away. Avoid a regular sprinkle across the whole bank.
    function gritPocket(x: number, z: number, size: number, dip: number, count: number): void {
        for (let n = 0; n < count; n++) {
            const t = (rnd() + rnd()) * .5 - .5;
            const cx = x + t * size;
            const cy = z + t * dip + (rnd() - .5) * (6 + size * .16);
            const w = .7 + rnd() ** 2 * 4.3, h = w * (.33 + .49 * rnd());
            layers[rnd() < .49 ? Ink.Pore : Ink.Grit].push([[cx - w,cy + h * .31],
                [cx - w * .32,cy - h], [cx + w * .69,cy - h * .72],
                [cx + w,cy + h * .2], [cx + w * .13,cy + h * .72]]);
        }
    }

    // Large, overlapping areas of clay vary in hue as well as value. A dry
    // bank has leached vertical streaks; silt on a wet bank runs broadly along it.
    for (let band = 0; band < 6; band++) {
        const x = rnd() * TILE - 42, z = 38 + band * 55 + rnd() * 19;
        const size = 67 + rnd() * (wet ? 170 : 114);
        const dip = (rnd() - .82) * size * (wet ? .32 : .48);
        const thickness = 9 + rnd() * 23;
        brush(band % 3 === 0 ? Ink.Cool : Ink.Ochre, x, z, size, dip, thickness, (rnd() - .5) * 15);
        brush(Ink.Shade, x + rnd() * size * .3, z + thickness * .44,
            size * (.48 + rnd() * .52), dip * .81, thickness * .53, (rnd() - .5) * 11);
        for (let j = 0; j < 4; j++) {
            const t = rnd() * .85;
            const len = 8 + rnd() * size * .34;
            brush(j % 2 === 0 ? Ink.Silt : Ink.Ochre,
                x + t * size, z + t * dip + (rnd() - .5) * thickness * 1.7,
                len, len * dip / size, 1.2 + rnd() * 3.5, rnd() * 2, 4);
        }
    }

    const x = 14 + rnd() * (TILE - 100), z = 76 + rnd() * 79;
    if (zone === 'river') {
        // Gravel bars: rounded pebbles in a pale lens of sand, with scoured silt below.
        const bar = 95 + rnd() * 68, dip = -bar * .17;
        brush(Ink.Silt, x - 26, z + 3, bar + 38, dip, 13, 2);
        for (let i = 0; i < 25; i++) {
            const t = (rnd() + rnd()) * .5, size = 3 + rnd() ** 2 * 17;
            cobble(x + t * bar, z + t * dip + (rnd() - .5) * 22, size);
        }
        gritPocket(x + bar / 2, z + dip / 2, bar * 1.4, dip, 34);
        shale(x - 32, z + 104, 112 + rnd() * 52, 10, -24);
    } else if (zone === 'terraces') {
        // Flood-and-drain cycles leave very fine, broken sediment laminations.
        for (let j = 0; j < 3; j++) {
            const offset = rnd() * 30;
            shale(x + offset, z + j * 8, 106 + rnd() * 87 - offset, 4 + rnd() * 3, -20 - rnd() * 12);
        }
        gritPocket(x + 61, z + 16, 125, -18, 20);
    } else if (zone === 'temple') {
        // The rust-coloured laterite is porous rather than brightly faceted.
        const size = 93 + rnd() * 57;
        brush(Ink.Ochre, x - 21, z, size + 44, -12, 33, -3);
        brush(Ink.Rock, x, z, size, -16, 18, -4);
        gritPocket(x + size / 2, z - 8, size * .94, -14, 47);
        shale(x + rnd() * 65, z + 97, size * .84, 16, -12);
    } else {
        // Fine clay and schist in the forests. Only occasional bedrock windows
        // break through the iron-rich clay; most of the face stays earthy.
        if (rnd() > (zone === 'bamboo' ? .38 : .57)) {
            shale(x, z + 42, 93 + rnd() * 80, 12 + rnd() * 14, -24);
            gritPocket(x + 95, z + 30, 99, -20, 17);
        }
        const streaks = zone === 'bamboo' ? 6 : 4;
        for (let j = 0; j < streaks; j++) {
            const sx = x + 18 + rnd() * 94, sz = 14 + rnd() * 19;
            const rise = 23 + rnd() * 52, drift = 8 + rnd() * 20;
            brush(j % 3 ? Ink.Ochre : Ink.Cool, sx, sz, drift, rise, 2 + rnd() * 5, 3, 6);
        }
    }

    // Roots leave the humus in a cluster and thin out in more than one
    // direction. The highlighted side stops well above the fine root hairs.
    const roots = wet ? (rnd() < .32 ? 1 : 0) : (rnd() < .58 ? 1 : 0);
    for (let j = 0; j < roots; j++) {
        const sx = rnd() * TILE, side = rnd() < .5 ? 1 : -1, length =
            (wet ? 13 : 31) + rnd() * 30;
        const d = side * (11 + rnd() * 22), q = .4 + rnd() * .15;
        const nodes: Point[] = [[sx,5], [sx + d * .06,12],
            [sx + d * .34,9 + length * .36], [sx + d * .40,10 + length * q],
            [sx + d * .7,9 + length * .79], [sx + d,9 + length]];
        const width = 1.55 + rnd() * 1.1;
        const a: Polygon = [], b: Polygon = [];
        nodes.forEach(([rx, rz], i) => {
            const w = width * (1 - i / (nodes.length - 1));
            a.push([rx - w, rz]); b.push([rx + w, rz + w * .28]);
        });
        layers[Ink.Root].push([...a, ...b.reverse()]);
        brush(Ink.RootLight, sx - width * .48, 5, d * .34, 4 + length * .36, .65, -.7, 5);
        const [fx, fz] = nodes[2];
        layers[Ink.Root].push([[fx, fz - 2], [fx - side * 1.3, fz + 7],
            [fx - side * 6, fz + 14], [fx - side * 7.7, fz + 22],
            [fx - side * 4.7, fz + 14], [fx, fz + 8], [fx + side * 1.1, fz + 1]]);
    }

    for (let i = 0; i < 4; i++) gritPocket(rnd() * TILE, 23 + rnd() * 285,
        36 + rnd() * 79, -11 - rnd() * 11, 7 + Math.floor(rnd() * 7));
    // Stippled drybrush gathers on the rims of a wash. Individual marks vanish
    // with distance and never create extra silhouettes in the riding lane.
    for (let i = 0; i < 41; i++) {
        const cx = rnd() * TILE, cz = 14 + rnd() ** 1.25 * 360;
        const w = 1.3 + rnd() ** 1.6 * 9, v = (rnd() - .8) * w * .4;
        layers[i % 2 ? Ink.Shade : Ink.Silt].push([[cx - w,cz - v], [cx - w * .31,cz - .8 - v * .2],
            [cx + w * .64,cz - .85 + v * .6], [cx + w,cz + v], [cx - w * .17,cz + .7]]);
    }

    return { zone, pigments: layers.map(batch => batch.map(poly => {
        let left = Infinity, right = -Infinity, shallowest = Infinity;
        const contour: Polygon = [];
        let a = poly[poly.length - 1];
        for (const b of poly) {
            left = Math.min(left, b[0]); right = Math.max(right, b[0]);
            shallowest = Math.min(shallowest, b[1]);
            const pieces = Math.ceil(Math.abs(b[0] - a[0]) / 22);
            for (let k = 1; k < pieces; k++) {
                const t = k / pieces;
                contour.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            }
            contour.push(b); a = b;
        }
        for (const point of contour) point[1] = Math.max(4, point[1]);
        return { contour, left, right, shallowest: Math.max(4, shallowest) };
    })) };
}

// Clip each earth shape in world X before projecting it onto the terrain.
// Cocos Graphics does not supply a clip path. Interpolating the cut vertices
// also keeps partially visible strata continuous at both lips of a chasm.
function cut(polygon: Polygon, at: number, keepRight: boolean): Polygon {
    const out: Polygon = [];
    let a = polygon[polygon.length - 1];
    for (const b of polygon) {
        const inA = keepRight ? a[0] >= at : a[0] <= at;
        const inB = keepRight ? b[0] >= at : b[0] <= at;
        if (inA !== inB) out.push([at, a[1] + (b[1]-a[1])*(at-a[0])/(b[0]-a[0])]);
        if (inB) out.push(b);
        a = b;
    }
    return out;
}

function compound(
    p: Art2D, marks: Mark[], origin: number, start: number, end: number,
    ground: (x: number) => number, belowView: (left: number, right: number, depth: number) => boolean,
): void {
    const lo = start - origin, hi = end - origin;
    for (const mark of marks) {
        if (mark.right <= lo || mark.left >= hi) continue;
        if (belowView(origin + Math.max(lo, mark.left), origin + Math.min(hi, mark.right), mark.shallowest)) continue;
        let poly = mark.contour;
        if (mark.left < lo) poly = cut(poly, lo, true);
        if (mark.right > hi && poly.length) poly = cut(poly, hi, false);
        if (poly.length < 3) continue;
        const firstX = origin + poly[0][0];
        p.moveTo(firstX, ground(firstX) + poly[0][1]);
        for (let i = 1; i < poly.length; i++) {
            const x = origin + poly[i][0];
            p.lineTo(x, ground(x) + poly[i][1]);
        }
        p.closePath();
    }
}

/** One uninterrupted face of exposed earth, including any truncated rock at a cliff edge. */
export function drawCutbank(
    p: Art2D, start: number, end: number, ground: (x: number) => number,
    zoneFor: (x: number) => ZoneId, light: string, deep: string, bottomY = Infinity,
): void {
    if (end <= start) return;
    // Leaching pushes a moist, dark humus into lighter clay in irregular pockets.
    // Away from a pocket the boundary thins until the base colour shows through.
    const climate = zoneFor((start + end) / 2);
    const wet = climate === 'river' || climate === 'terraces';
    const profile: { x: number; y: number; humus: number; clay: number; fringe: number }[] = [];
    function sample(x: number): void {
        const pocket = noise(x, 103, 11), coarse = noise(x, 362, 70), grit = noise(x, 19, 189);
        const humus = 3.5 + pocket ** 2 * (wet ? 13 : 21) + 3 * grit;
        const clay = humus + 14 + coarse ** 2 * 41 + noise(x, 63, 31) * 17;
        profile.push({ x, y: ground(x), humus, clay, fringe: clay + 3 + 8 * grit });
    }
    sample(start);
    for (let x = (Math.floor(start / 9) + 1) * 9; x < end; x += 9) sample(x);
    sample(end);
    function strip(lower: 'humus' | 'clay' | 'fringe', color: string, scale = 1): void {
        p.setFill(color); p.beginPath(); p.moveTo(start, profile[0].y + 2);
        for (const v of profile) p.lineTo(v.x, v.y + 2);
        for (let i = profile.length - 1; i >= 0; i--) {
            const v = profile[i]; p.lineTo(v.x, v.y + v[lower] * scale);
        }
        p.closePath(); p.fill();
    }
    strip('fringe', `rgba(183,134,91,${wet ? .11 : .14})`);
    strip('clay', pigment(light, .12));
    strip('clay', pigment(light, .12), .76);
    strip('clay', pigment(light, .14), .48);
    strip('humus', pigment(deep, wet ? .38 : .31));

    // A frame samples the actual route once per 12 world pixels. Thousands
    // of small grain vertices then use this common surface on both renderers.
    const gridStart = Math.floor(start / 12) * 12;
    const surface = new Float64Array(Math.ceil((end - gridStart) / 12) + 2);
    for (let i = 0; i < surface.length; i++) surface[i] = ground(gridStart + i * 12);
    const heightAt = (x: number): number => {
        const pos = (x - gridStart) / 12, i = Math.floor(pos);
        return surface[i] + (surface[i + 1] - surface[i]) * (pos - i);
    };
    const belowView = (left: number, right: number, depth: number): boolean => {
        if (bottomY === Infinity) return false;
        // Linear terrain interpolation is bounded by the heights at both ends
        // of each grid segment. Cull only if the entire mark is below view.
        const last = Math.ceil((right - gridStart) / 12);
        for (let i = Math.floor((left - gridStart) / 12); i <= last; i++) {
            if (surface[i] + depth <= bottomY) return false;
        }
        return true;
    };
    const active: { tile: BankTile; origin: number }[] = [];
    for (let slot=Math.floor((start-TILE/2)/TILE); slot*TILE < end+TILE/2; slot++) {
        const origin = slot*TILE, zone = zoneFor(origin+TILE/2);
        let tile = tiles.get(slot);
        if (!tile || tile.zone !== zone) {
            tile = makeTile(slot, zone);
            if (tiles.size >= 36) tiles.delete(tiles.keys().next().value!);
            tiles.set(slot, tile);
        }
        active.push({ tile, origin });
    }
    // The supplied earth colours already include the regional palette and time
    // of day. Mixing them into the mineral colours keeps the cut quiet at night.
    const groups = new Map<ZoneId, typeof active>();
    for (const entry of active) {
        const list = groups.get(entry.tile.zone);
        if (list) list.push(entry);
        else groups.set(entry.tile.zone, [entry]);
    }
    for (const [zone, group] of groups) {
        const colors = bankInks(zone, light, deep);
        for (let ink = 0; ink < Ink.Count; ink++) {
            p.beginPath();
            for (const { tile, origin } of group) {
                compound(p, tile.pigments[ink], origin, start, end, heightAt, belowView);
            }
            p.setFill(colors[ink]); p.fill();
        }
    }
}

function pigment(hex: string, opacity: number): string {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacity})`;
}

// Colour offsets from the local lit clay preserve the ambience at night.
// (Ochre, green-grey silt and parent rock are different materials at each bank.)
const mineral: Record<ZoneId, [number[], number[], number[]]> = {
    jungle: [[22, -3, -12], [-35, -9, -2], [-10, -4, 3]],
    bamboo: [[9, -9, -13], [-31, -15, 0], [-20, -9, 2]],
    terraces: [[19, 3, -8], [-39, -20, -13], [-10, -6, -2]],
    temple: [[18, -17, -16], [-31, -17, -2], [2, -17, -12]],
    river: [[4, -10, -12], [-39, -11, 3], [-16, -4, 7]],
};
function bankInks(zone: ZoneId, light: string, deep: string): string[] {
    const n = parseInt(light.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const rgba = (delta: number[], a: number) =>
        `rgba(${Math.max(0,Math.min(255,r + delta[0]))},${Math.max(0,Math.min(255,g + delta[1]))},${Math.max(0,Math.min(255,b + delta[2]))},${a})`;
    const [oxide, silt, stone] = mineral[zone];
    return [pigment(deep,.18), rgba(oxide,.16), rgba(silt,.21), rgba([18,14,9],.12),
        rgba(stone,.35), pigment(deep,.32), rgba([36,35,25],.31), rgba([27,27,21],.38),
        pigment(deep,.58), pigment(deep,.83), rgba([17,12,4],.39)];
}

