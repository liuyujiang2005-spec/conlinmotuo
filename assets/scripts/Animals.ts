// 猫、狗和老鹰有独立座位。大象替代摩托成为坐骑，已上车的伙伴继续随行。
import { animalById, mountFactors, type ObstacleKind } from './core';
import { ANIMALS, type AnimalId } from './config';

export class MountState {
    constructor(
        public animals: readonly AnimalId[] = [],
        public timeLeftSec = 0,
        public doubleJumpUsed = false,
    ) {}

    /** 单只动物图鉴和旧调用方使用的主要坐骑。游戏判定通过 animals 读取各自的座位。 */
    get animal(): AnimalId | null {
        if (this.animals.includes('elephant')) return 'elephant';
        if (isFlying(this)) return 'eagle';
        return this.animals[this.animals.length - 1] ?? null;
    }

    set animal(id: AnimalId | null) {
        this.animals = id ? [id] : [];
        this.timeLeftSec = 0;
        this.doubleJumpUsed = false;
    }

    get dogShield(): boolean {
        return this.animals.includes('dog');
    }
}

export function emptyMount(): MountState {
    return new MountState();
}

export function mountAnimal(state: MountState, id: AnimalId): MountState {
    if (state.animals.includes(id)) return state;
    let flight = state.timeLeftSec;
    if (id === 'elephant') flight = 0;
    if (id === 'eagle' && !state.animals.includes('elephant')) flight = animalById(id).durationSec;
    return new MountState([...state.animals, id], flight, id === 'cat' ? false : state.doubleJumpUsed);
}

export function dismount(state: MountState, id: AnimalId): MountState {
    return new MountState(
        state.animals.filter(animal => animal !== id),
        id === 'eagle' ? 0 : state.timeLeftSec,
        id === 'cat' ? false : state.doubleJumpUsed,
    );
}

export function isFlying(state: MountState): boolean {
    return state.timeLeftSec > 0 && state.animals.includes('eagle');
}

export function canDoubleJump(state: MountState): boolean {
    return state.animals.includes('cat') && !state.doubleJumpUsed && !isFlying(state) && !state.animals.includes('elephant');
}

export type HitResult = 'blocked' | 'dismount' | 'stumble' | 'dead';
type HitOutcome =
    | { result: 'blocked'; by: 'dog' | 'shield' | 'elephant'; state: MountState }
    | { result: Exclude<HitResult, 'blocked'>; state: MountState };

/** 狗在摩托上先挡撞。骑象的伙伴留在象背，仍按原顺序由摩托护盾、大象承受碰撞。 */
export function onHitObstacle(state: MountState, kind: ObstacleKind, shield = false): HitOutcome {
    const onElephant = state.animals.includes('elephant');
    if (!onElephant && state.dogShield) return { result: 'blocked', by: 'dog', state: dismount(state, 'dog') };
    if (shield) return { result: 'blocked', by: 'shield', state };
    if (onElephant && kind !== 'rock-big') return { result: 'blocked', by: 'elephant', state };
    if (onElephant) return { result: 'dismount', state: dismount(state, 'elephant') };
    // 裸车真撞时，前篮的猫和收翅的老鹰都会离开。飞行中的骑手不会触发障碍碰撞。
    return { result: kind === 'rock-big' ? 'dead' : 'stumble', state: emptyMount() };
}

export function factorsForMount(state: MountState): { speed: number; jump: number } {
    return mountFactors(state.animals.includes('elephant') ? 'elephant' : null);
}

export { ANIMALS };
