import { GAP_WIDTH_PX } from './config';
import type { GameSim } from './sim';
import type { PartPainter } from './rig';
import { drawBoulder } from './art';

export const STONE_RADIUS = 54;

/** The camera pivots around the rider. At speed it can reveal a boulder
 * which was entirely offscreen at the starting zoom. */
export function stoneInView(x: number, riderX: number, zoom: number): boolean {
    return riderX+(x+STONE_RADIUS+3-riderX)*zoom >= -2;
}

export function drawChasingStone(p: PartPainter, x: number, y: number, roll: number): void {
    p.save(); p.translate(x,y);
    if (p.has('chaser-granite')) {
        p.save(); p.rotate(roll); p.part('chaser-granite'); p.restore();
        if (p.has('boulder-shade')) p.part('boulder-shade');
    } else drawBoulder(p.vec,STONE_RADIUS,roll);
    p.restore();
}

interface RollingStone {
    boulderVisX: number;
    boulderRoll: number;
    stoneWorldX: number;
    stoneDustDistance: number;
}

export function resetStone(view: RollingStone, sim: GameSim, riderX: number): void {
    view.boulderVisX = riderX - sim.chaser.distance;
    view.boulderRoll = 0;
    view.stoneWorldX = sim.x - sim.chaser.distance;
    view.stoneDustDistance = 0;
}

/** The rotation comes from wheel-like travel along the slope, including the catch-up after a crash. */
export function advanceStone(view: RollingStone, sim: GameSim, dt: number, riderX: number): boolean {
    const target = riderX - sim.chaser.distance;
    const change = (target - view.boulderVisX) * -Math.expm1(-7 * dt);
    view.boulderVisX += Math.max(-Math.max(0, sim.speedNow) * dt * 0.9, change);
    const x = sim.x - riderX + view.boulderVisX;
    const traveled = Math.max(0, x - view.stoneWorldX);
    view.stoneWorldX = x;
    if (!traveled) return false;
    const arc = traveled * Math.hypot(1, sim.groundSlope(x));
    view.boulderRoll += arc / STONE_RADIUS;
    view.stoneDustDistance += arc;
    if (view.stoneDustDistance < 28) return false;
    view.stoneDustDistance %= 28;
    return !sim.isGapAt(x);
}

export function stoneContact(sim: GameSim, x: number): { centerY: number; x: number; y: number; angle: number; grounded: boolean } {
    const slope = sim.groundSlope(x), angle = Math.atan(slope);
    let centerY = sim.groundY(x) - STONE_RADIUS * Math.hypot(1, slope);
    const contactX = x - STONE_RADIUS * Math.sin(angle);
    const lip = sim.map.gaps.find(g => x > g && x < g + GAP_WIDTH_PX);
    if (lip !== undefined) {
        const u = (x - lip) / GAP_WIDTH_PX;
        centerY -= 4 * u * (1 - u) * 23;
    }
    return { centerY, x: contactX, y: sim.groundY(contactX), angle, grounded: lip === undefined && !sim.isGapAt(contactX) };
}
