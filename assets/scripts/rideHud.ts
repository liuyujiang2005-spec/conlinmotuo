import { GAP_WIDTH_PX } from './config';
import { VINE_CLEARANCE } from './core';
import { t } from './i18n';
import type { GameSim, SimEvent } from './sim';

type Feature = object | number;
export interface TrailHint { text: string; x: number; y: number }

/** Only teach the next hazard, never a vine behind a rock that still needs a jump. */
export function nearestTrailHint(sim: GameSim, seen: Record<string, number>, shown: Set<Feature>, save: () => void): TrailHint | null {
    if (sim.flying || sim.falling || sim.ridingElephant || sim.state !== 'running') return null;
    const reach = Math.min(720, Math.max(400, sim.speedNow * 1.15));
    let front = sim.x + reach;
    let key = '', item: Feature = 0;
    for (const obstacle of sim.map.obstacles) {
        if (obstacle.hit || obstacle.x < sim.x + 16 || obstacle.x > front) continue;
        front = obstacle.x;
        key = obstacle.k === 'vine' && obstacle.vineTopY === undefined ? 'vine' : '';
        item = obstacle;
    }
    for (const lip of sim.map.gaps) {
        if (lip < sim.x + 16 || lip > front) continue;
        front = lip;
        key = 'gap';
        item = lip;
    }
    if (!key) return null;
    if (!shown.has(item)) {
        if (seen[key] >= 1) return null;
        shown.add(item);
        seen[key] = 1;
        save();
    }
    const x = key === 'gap' ? front + GAP_WIDTH_PX * .23 : front;
    const rise = key === 'gap' ? 64 : VINE_CLEARANCE + 85;
    return { text:t('hint.' + key), x, y:sim.groundY(x) - rise };
}

interface LearnedControls { jumped: boolean; flipped: boolean; catJumped?: boolean }

export function learnRideControl(learned: LearnedControls, event: SimEvent): boolean {
    if (event.type !== 'jump' && event.type !== 'flip') return false;
    const lesson = event.type === 'flip' ? 'flipped' : event.double ? 'catJumped' : 'jumped';
    if (learned[lesson]) return false;
    learned[lesson] = true;
    if (event.type === 'jump') learned.jumped = true;
    return true;
}

/** Commit the cat lesson when it reaches the screen. Keep it readable for the rest of that jump. */
export class CatJumpHints {
    private visibleThisJump = false;

    constructor(private shownBefore = false) {}

    get available(): boolean { return !this.shownBefore || this.visibleThisJump; }

    markShown(): boolean {
        if (this.shownBefore) return false;
        this.shownBefore = this.visibleThisJump = true;
        return true;
    }

    observe(sim: GameSim, event: SimEvent): void {
        if (event.type === 'land' || event.type === 'crash' || event.type === 'die' ||
            (event.type === 'dismount' && event.animal === 'cat') || !sim.canFlip || !sim.hasAnimal('cat')) {
            this.visibleThisJump = false;
        }
    }
}

export function controlTip(sim: GameSim, learned: LearnedControls, keyboard: boolean, catAvailable: boolean): string {
    if (!catAvailable || learned.catJumped || sim.state !== 'running' || sim.falling || !sim.canFlip ||
        sim.grounded || !sim.jumped || !sim.hasAnimal('cat') || sim.mount.doubleJumpUsed || sim.holding) return '';
    return t(keyboard ? 'tut.keyCat' : 'tut.touchCat');
}

export function rideEventNotice(event: SimEvent): string {
    if (event.type === 'crash' && event.warning) return t('crash.warning');
    if (event.type === 'blocked' && event.by !== 'elephant') return t('blocked.' + event.by);
    if (event.type === 'dismount' && event.animal === 'elephant' && event.reason === 'gap') return t('dismount.gap');
    return '';
}

export function companionStatus(sim: GameSim): string {
    if (!sim.mount.animals.length) return '';
    const seats: string[] = [];
    if (sim.ridingElephant) seats.push(t('hud.rideElephant'));
    if (sim.hasAnimal('cat')) seats.push(t(sim.canFlip ? 'hud.catJump' : 'animal.cat'));
    if (sim.hasAnimal('dog')) seats.push(t(sim.canFlip ? 'hud.dogGuard' : 'animal.dog'));
    if (sim.hasAnimal('eagle')) seats.push(t(sim.flying ? 'hud.eagleAloft' : 'animal.eagle'));
    return seats.join(' · ');
}
