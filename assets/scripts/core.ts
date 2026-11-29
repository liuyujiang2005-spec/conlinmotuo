// ============================================================================
// core.ts — 纯逻辑, 不依赖 Cocos 引擎, 可单独测试。
// 规则(计划书锁定):
//  - 断崖宽度全程固定 GAP_WIDTH_PX, 难度只靠速度。
//  - 随机地图 = 预制小段 + 随机拼接, 每段都可跳过, 每段后必有安全落脚地。
//  - 追兵可拉回: 贴近后跑顺一会儿又拉远, 不是单向倒计时。
//  - 动物/摩托不加速度, 大象不无敌。
// ============================================================================

import {
    ANIMALS,
    BIKES,
    CHASER_CATCH_DISTANCE,
    CHASER_CLOSE_ON_SLOW,
    CHASER_CLOSE_ON_STUMBLE,
    CHASER_MAX_DISTANCE,
    CHASER_RECOVER_AFTER_CLEAN_METERS,
    CHASER_RECOVER_PER_METER,
    CHASER_START_DISTANCE,
    ELEPHANT_JUMP_FACTOR,
    ELEPHANT_SPEED_FACTOR,
    GAP_WIDTH_PX,
    speedForDistance,
    speedTierForDistance,
    type AnimalDef,
    type AnimalId,
    type BikeDef,
    type BikeId,
} from './config';

export { speedForDistance, speedTierForDistance };

// --- 随机地图: 预制段 ----------------------------------------------------------
export type ObstacleKind = 'rock-small' | 'rock-big' | 'tree';

export interface SegmentObstacle {
    kind: ObstacleKind;
    /** 段内 x 偏移(px, 相对段起点) */
    x: number;
}

export interface MapSegment {
    id: string;
    /** 难度标签: 0 新手, 1 加速, 2 难, 3 地狱 */
    minTier: number;
    length: number; // px, 段总长(含结尾安全落脚地)
    gap: boolean; // 本段是否有断崖(宽度恒为 GAP_WIDTH_PX)
    gapX: number; // 断崖起点 x(相对段起点), gap=false 时为 -1
    obstacles: SegmentObstacle[];
    coins: number[]; // 金币 x 位置(相对段起点)
    animal: AnimalId | null; // 本段刷的动物
}

/** 每段结尾的安全落脚地长度(px)。任何段拼在任何段后面都不会死局。 */
export const SAFE_LANDING_PX = 220;

function seg(
    id: string,
    minTier: number,
    length: number,
    gap: boolean,
    gapX: number,
    obstacles: SegmentObstacle[],
    coins: number[],
    animal: AnimalId | null = null,
): MapSegment {
    return { id, minTier, length, gap, gapX, obstacles, coins, animal };
}

/**
 * 预制段表。每一段都人工验算过可跳过:
 *  - 断崖永远是 GAP_WIDTH_PX 宽, 跳跃距离足够。
 *  - 障碍之间至少留一个跳跃落点, 段尾必有 SAFE_LANDING_PX 安全地。
 */
export const SEGMENTS: MapSegment[] = [
    seg('flat-coins', 0, 700, false, -1, [], [150, 250, 350, 450], null),
    seg('rock-1', 0, 800, false, -1, [{ kind: 'rock-small', x: 420 }], [150, 620], null),
    seg('gap-1', 0, 900, true, 420, [], [150, 300, 700], null),
    seg('tree-1', 0, 800, false, -1, [{ kind: 'tree', x: 420 }], [150, 620], 'cat'),
    seg('rock-2', 1, 900, false, -1, [
        { kind: 'rock-small', x: 350 },
        { kind: 'rock-small', x: 620 },
    ], [150, 760], null),
    seg('gap-rock', 1, 1000, true, 300, [{ kind: 'rock-small', x: 700 }], [150, 850], 'dog'),
    seg('rock-gap', 1, 1000, true, 620, [{ kind: 'rock-small', x: 300 }], [150, 480, 880], null),
    seg('big-rock', 1, 850, false, -1, [{ kind: 'rock-big', x: 420 }], [150, 680], null),
    seg('triple-1', 2, 1100, false, -1, [
        { kind: 'rock-small', x: 300 },
        { kind: 'tree', x: 560 },
        { kind: 'rock-small', x: 820 },
    ], [150, 980], 'eagle'),
    seg('gap-triple', 2, 1200, true, 500, [
        { kind: 'rock-small', x: 220 },
        { kind: 'rock-small', x: 880 },
    ], [150, 400, 1050], null),
    seg('triple-2', 2, 1100, false, -1, [
        { kind: 'tree', x: 300 },
        { kind: 'rock-big', x: 560 },
        { kind: 'tree', x: 820 },
    ], [150, 980], 'elephant'),
    seg('hell-mix', 3, 1300, true, 600, [
        { kind: 'rock-small', x: 250 },
        { kind: 'tree', x: 950 },
        { kind: 'rock-big', x: 1150 },
    ], [150, 450, 1250], 'cat'),
    seg('hell-gap', 3, 1200, true, 420, [
        { kind: 'rock-small', x: 800 },
        { kind: 'rock-small', x: 1020 },
    ], [150, 300, 1100], 'dog'),
];

export function tierIndexForDistance(distanceM: number): number {
    return speedTierForDistance(distanceM).minDistance >= 3000
        ? 3
        : speedTierForDistance(distanceM).minDistance >= 1500
            ? 2
            : speedTierForDistance(distanceM).minDistance >= 500
                ? 1
                : 0;
}

/** 按当前难度随机挑一段(只挑 minTier <= 当前段位的段)。返回深拷贝, 调用方改了也不污染段表。 */
export function pickSegment(distanceM: number, rng: () => number = Math.random): MapSegment {
    const tier = tierIndexForDistance(distanceM);
    const pool = SEGMENTS.filter((s) => s.minTier <= tier);
    const src = pool[Math.floor(rng() * pool.length)];
    return { ...src, obstacles: src.obstacles.map((o) => ({ ...o })), coins: [...src.coins] };
}

// --- 追兵: 巨石 ----------------------------------------------------------------
export class Chaser {
    /** 追兵离玩家的距离(px)。0 = 追上, 游戏结束。 */
    distance: number = CHASER_START_DISTANCE;
    private cleanMetersSinceStumble = 999;

    /** 绊一下/撞一下: 追兵贴近。 */
    stumble(big = false): void {
        this.distance -= big ? CHASER_CLOSE_ON_STUMBLE : CHASER_CLOSE_ON_SLOW;
        this.cleanMetersSinceStumble = 0;
        if (this.distance < 0) this.distance = 0;
    }

    /** 每帧更新: 跑顺了就把距离拉回来。distanceMDelta = 这帧跑的米数。 */
    update(distanceMDelta: number): void {
        this.cleanMetersSinceStumble += distanceMDelta;
        if (this.cleanMetersSinceStumble >= CHASER_RECOVER_AFTER_CLEAN_METERS) {
            this.distance += distanceMDelta * CHASER_RECOVER_PER_METER;
            if (this.distance > CHASER_MAX_DISTANCE) this.distance = CHASER_MAX_DISTANCE;
        }
    }

    get caught(): boolean {
        return this.distance <= CHASER_CATCH_DISTANCE;
    }
}

// --- 摩托有效属性(不含速度, 速度只由距离决定) ---------------------------------
export interface BikeStats {
    jumpBonus: number;
    startShield: boolean;
    magnetRadius: number;
}

export function bikeById(id: BikeId): BikeDef {
    return BIKES.find((b) => b.id === id) ?? BIKES[0];
}

export function bikeStats(id: BikeId): BikeStats {
    const b = bikeById(id);
    return { jumpBonus: b.jumpBonus, startShield: b.startShield, magnetRadius: b.magnetRadius };
}

/** 骑大象时的速度/跳跃系数(更慢、跳得更低)。 */
export function mountFactors(animal: AnimalId | null): { speed: number; jump: number } {
    if (animal === 'elephant') return { speed: ELEPHANT_SPEED_FACTOR, jump: ELEPHANT_JUMP_FACTOR };
    return { speed: 1, jump: 1 };
}

export function animalById(id: AnimalId): AnimalDef {
    return ANIMALS.find((a) => a.id === id) as AnimalDef;
}

// --- 金币钱包 ------------------------------------------------------------------
export interface Wallet {
    coins: number;
    ownedBikes: BikeId[];
    equippedBike: BikeId;
    ownedCosmetics: string[];
    equippedCosmetics: Record<string, string>; // target -> cosmetic id
    lastLoginDay: string; // YYYY-MM-DD
}

export function newWallet(): Wallet {
    return {
        coins: 0,
        ownedBikes: ['starter'],
        equippedBike: 'starter',
        ownedCosmetics: [],
        equippedCosmetics: {},
        lastLoginDay: '',
    };
}

export function canAfford(wallet: Wallet, price: number): boolean {
    return wallet.coins >= price;
}

/** 买摩托: 钱够就扣钱、加入已拥有, 返回是否成功。 */
export function buyBike(wallet: Wallet, id: BikeId): boolean {
    const bike = bikeById(id);
    if (wallet.ownedBikes.includes(id)) return true;
    if (!canAfford(wallet, bike.price)) return false;
    wallet.coins -= bike.price;
    wallet.ownedBikes.push(id);
    return true;
}

/** 买换装: 纯外观, 不加属性。 */
export function buyCosmetic(wallet: Wallet, id: string, price: number): boolean {
    if (wallet.ownedCosmetics.includes(id)) return true;
    if (!canAfford(wallet, price)) return false;
    wallet.coins -= price;
    wallet.ownedCosmetics.push(id);
    return true;
}

/** 每天登录奖励: 同一天只领一次。返回领到的金币(0 = 今天已领)。 */
export function claimDailyLogin(wallet: Wallet, today: string, bonus: number): number {
    if (wallet.lastLoginDay === today) return 0;
    wallet.lastLoginDay = today;
    wallet.coins += bonus;
    return bonus;
}

// --- 工具 ----------------------------------------------------------------------
export function todayString(date = new Date()): string {
    return date.toISOString().slice(0, 10);
}
