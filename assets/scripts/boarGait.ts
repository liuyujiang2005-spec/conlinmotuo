import type { Art2D } from './art';
import { BOAR_SPEED, BOAR_TRIGGER_PX } from './core';
import type { GameSim } from './sim';

// The boar faces left. During stance its hoof moves right relative to its body.
const STRIDE = 72, STANCE = .32;
export const BOAR_LEGS = [[-15, 0], [-7, .18], [10, .5], [17, .68]] as const;
export function boarIsCharging(x: number, riderX: number): boolean {
    return x - riderX < BOAR_TRIGGER_PX && x > riderX - 80;
}
export function boarXAfter(x: number, seconds: number): number { return x - BOAR_SPEED * seconds; }
export function boarCycle(worldX: number): number { return -worldX / STRIDE; }

export function boarHoof(leg: number, cycle: number, slopeAngle: number): {x: number; y: number} {
    const [hip, offset] = BOAR_LEGS[leg];
    const phase = cycle + offset - Math.floor(cycle + offset);
    const swing = Math.max(0, (phase - STANCE) / (1 - STANCE));
    const recover = swing * swing * (3 - 2 * swing);
    return {
        x: hip + STRIDE * (phase - STANCE / 2 - recover) / Math.max(.6, Math.cos(slopeAngle)),
        y: -5.6 * Math.sin(Math.PI * swing) ** 2,
    };
}

export interface BoarStep { type: 'boar-step'; x: number; y: number; time: number; angle: number; hind: boolean }

/** The two near hooves land half a stride apart. The fixed physics tick moves less than one hoof spacing. */
export function boarStep(sim: GameSim, before: number, after: number): BoarStep | undefined {
    if (after >= before) return;
    const halfStride = STRIDE / 2, stamp = Math.floor(-after / halfStride);
    if (stamp === Math.floor(-before / halfStride)) return;
    const center = -stamp * halfStride, hind = stamp % 2 !== 0;
    const angle = Math.atan(sim.groundSlope(center));
    const heel = boarHoof(hind ? 2 : 0, boarCycle(center), angle);
    const x = center + heel.x * Math.cos(angle);
    if (sim.isGapAt(x)) return;
    return {type:'boar-step', x, y:sim.groundY(x), time:sim.time - (center - after) / BOAR_SPEED, angle, hind};
}

const DUST_LIFE = .36;
export class BoarDust {
    private readonly trails = new WeakMap<GameSim, BoarStep[]>();
    add(run: GameSim, step: BoarStep): void {
        const marks = this.trails.get(run) ?? [];
        while (marks.length && step.time - marks[0].time >= DUST_LIFE) marks.shift();
        marks.push(step);
        this.trails.set(run, marks);
    }
    draw(art: Art2D, run: GameSim, scrollX: number, cameraY: number): void {
        const marks = this.trails.get(run);
        if (!marks) return;
        for (const m of marks) {
            const age = run.time + run.renderAheadSec - m.time;
            if (age < 0 || age >= DUST_LIFE) continue;
            const kick = m.hind ? 62 : 46, lift = m.hind ? 38 : 31;
            const cs = Math.cos(m.angle), sn = Math.sin(m.angle);
            const x = m.x + (kick * cs + lift * sn) * -Math.expm1(-4 * age) / 4;
            const y = m.y - 1 + (kick * sn - lift * cs) * age + 23 * age * age;
            const r = (m.hind ? 3.2 : 2.5) + 13 * age;
            art.beginPath(); art.ellipse(x - scrollX, y - cameraY, r, r * .8, m.angle);
            art.setFill(`rgba(205,180,138,${.64 * (1 - age / DUST_LIFE)})`); art.fill();
        }
    }
}
