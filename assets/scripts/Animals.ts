// Animals.ts — 动物坐骑效果(计划书锁定)。
// 猫=二段跳, 狗=挡一次, 老鹰=飞5秒, 大象=慢坦克(只撞小障碍, 断崖照样掉)。
// 全部不加速度。
import { animalById, mountFactors } from './core';
import { ANIMALS, type AnimalId } from './config';

export interface MountState {
    animal: AnimalId | null;
    /** 狗的护盾是否还在 */
    dogShield: boolean;
    /** 剩余骑乘秒数(老鹰 5 秒, 其他动物 12 秒, 到时间就下来) */
    timeLeftSec: number;
    /** 猫的二段跳是否已用 */
    doubleJumpUsed: boolean;
}

export function emptyMount(): MountState {
    return { animal: null, dogShield: false, timeLeftSec: 0, doubleJumpUsed: false };
}

/** 捡到动物, 开始骑。 */
export function mountAnimal(state: MountState, id: AnimalId): MountState {
    const def = animalById(id);
    return {
        animal: id,
        dogShield: id === 'dog',
        timeLeftSec: def.durationSec,
        doubleJumpUsed: false,
    };
}

/** 骑乘结束(时间到 / 撞一下大的 / 掉断崖前下马)。 */
export function dismount(state: MountState): MountState {
    return emptyMount();
}

export function isFlying(state: MountState): boolean {
    return state.animal === 'eagle' && state.timeLeftSec > 0;
}

export function canDoubleJump(state: MountState): boolean {
    return state.animal === 'cat' && !state.doubleJumpUsed;
}

/**
 * 撞到障碍时的处理。返回 'blocked'(狗挡住了) / 'dismount'(下马但人没死)
 * / 'dead'(死了)。
 *  - 狗: 挡一次, 狗跑了, 人继续。
 *  - 大象: 小障碍直接撞碎; 大障碍/大石头: 下马, 人继续跑(追兵贴近)。
 *  - 其他: 死了。
 */
export function onHitObstacle(
    state: MountState,
    kind: 'rock-small' | 'rock-big' | 'tree',
): { result: 'blocked' | 'dismount' | 'dead'; state: MountState } {
    if (state.animal === 'dog' && state.dogShield) {
        return { result: 'blocked', state: { ...state, animal: null, dogShield: false } };
    }
    if (state.animal === 'elephant') {
        if (kind === 'rock-small' || kind === 'tree') {
            return { result: 'blocked', state }; // 撞碎小障碍, 继续骑
        }
        return { result: 'dismount', state: emptyMount() }; // 大石头: 下马
    }
    return { result: 'dead', state };
}

export function factorsForMount(state: MountState): { speed: number; jump: number } {
    return mountFactors(state.animal);
}

export { ANIMALS };
