// ============================================================================
// 丛林摩托 / Jungle Moto / มอเตอร์ไซค์ป่า — 锁定设计常量
// 来源: 计划书.md (2026-11-30, GitHub: liuyujiang2005-spec/conlinmotuo)
// 规则: 断崖宽度全程不变, 难度只靠加速; 道具不加速度; 动物不无敌。
// ============================================================================

// 游戏名、摩托名、衣服名、区域名等所有给玩家看的文字都在 lang/ 的文字表里(i18n.ts 的 t())。

// --- 速度 / 难度 (只靠加速, 断崖不加宽) ---------------------------------------
export const BASE_SPEED = 500; // px/s, 新手期速度(2026-12-03 从 420 提到 500: 原来太简单)
/** 断崖宽度(米) — 全程固定, 任何难度段都不加宽。 */
export const GAP_WIDTH_METERS = 3.2;
/** 断崖宽度(px, 原型/场景内) — 全程固定。 */
export const GAP_WIDTH_PX = 150;
/** 1 米 = 多少 px(距离/难度都按水平距离算)。 */
export const PX_PER_METER = 50;
/** 开局车轮的世界 x。分区、路牌与赛道生成都从这里开始量距离。 */
export const START_X = 210;

export interface SpeedTier {
    minDistance: number; // 米
    multiplier: number; // 相对 BASE_SPEED
}

export const SPEED_TIERS: SpeedTier[] = [
    { minDistance: 0, multiplier: 1.0 },
    { minDistance: 500, multiplier: 1.2 }, // +20%
    { minDistance: 1500, multiplier: 1.44 }, // 再 +20%
    { minDistance: 3000, multiplier: 1.7 }, // 最快
];

export function speedTierForDistance(distanceM: number): SpeedTier {
    let tier = SPEED_TIERS[0];
    for (const t of SPEED_TIERS) {
        if (distanceM >= t.minDistance) tier = t;
    }
    return tier;
}

export function speedForDistance(distanceM: number): number {
    return BASE_SPEED * speedTierForDistance(distanceM).multiplier;
}

/** 进入下一段前多少米开始平滑加速(不再一下子跳 20%)。 */
export const SPEED_RAMP_M = 150;
/**
 * 实际用的目标速度: 跟 speedForDistance 同样的分段倍率, 但每段之前 SPEED_RAMP_M 米内线性过渡,
 * 到段起点正好是锁定倍率。难度仍然只靠距离加速。
 */
export function targetSpeedForDistance(distanceM: number): number {
    for (let i = 1; i < SPEED_TIERS.length; i++) {
        const b = SPEED_TIERS[i].minDistance;
        if (distanceM >= b - SPEED_RAMP_M && distanceM < b) {
            const t = (distanceM - (b - SPEED_RAMP_M)) / SPEED_RAMP_M;
            const m0 = SPEED_TIERS[i - 1].multiplier, m1 = SPEED_TIERS[i].multiplier;
            return BASE_SPEED * (m0 + (m1 - m0) * t);
        }
    }
    return speedForDistance(distanceM);
}

// --- 玩家手感 -----------------------------------------------------------------
/** 判定框相对画面的缩放: 判定框比画面小, 容错。 */
export const HITBOX_SCALE = 0.7;
export const JUMP_VELOCITY = 820; // px/s(原 980: 跳得太高, 地图显得挤; 降到 820, 离地最高约低 27%, 空中时间约 0.75 秒, 仍够翻一圈)
export const GRAVITY = 2600; // px/s^2
/** 翻跟头: 空中按住超过这么久开始转; 松手后自动把当前这圈转完。 */
export const FLIP_HOLD_SEC = 0.12;
export const FLIP_DEG_PER_SEC = 720;
/** 落地时离摆正超过这个角度 = 摔一跤(追兵贴近), 不致死。 */
export const FLIP_SAFE_DEG = 40;
/** 绊一下(小石头/倒木/藤蔓/落地没摆正): 短暂减速。 */
export const TRIP_SLOW_SEC = 0.5;
export const TRIP_SLOW_FACTOR = 0.55;
/** 路面不平常被颠起来: 落地前这么久按的跳先记着, 落地就跳(秒)。 */
export const JUMP_BUFFER_SEC = 0.15;
/** 被地形颠离地面这么久之内按跳照样能跳(秒)。 */
export const COYOTE_SEC = 0.1;
/** 复活后无敌时间(秒), 避免一复活就撞。 */
export const REVIVE_GRACE_SEC = 1.5;

// --- 追兵: 巨石 / 山体滑坡 ------------------------------------------------------
// 一次容错(已定 2026-12-02): 摔第一次巨石追近(警告), 跑顺一会儿恢复;
// 恢复之前再摔一次 = 被追上。泥坑 / 护盾挡住只让巨石近一点, 不算摔。
export const CHASER_START_DISTANCE = 320; // px, 开局 / 完全恢复时追兵离玩家多远
export const CHASER_MAX_DISTANCE = 320; // 追兵最远不超过这个距离
export const CHASER_CATCH_DISTANCE = 0; // px, 追上 = 结束
/** 摔第一次后追兵贴到多近(px)。 */
export const CHASER_STRIKE_DISTANCE = 130;
/** 小失误(泥坑 / 护盾挡了一下): 追兵贴近多少(px), 不算摔, 不会被追上。 */
export const CHASER_CLOSE_ON_SLOW = 45;
/** 摔了之后跑顺多少秒开始恢复。 */
export const CHASER_RECOVER_DELAY_SEC = 2;
/** 从最近恢复到最远要多少秒(恢复完 = 容错回来了)。 */
export const CHASER_RECOVER_FULL_SEC = 9; // 2026-12-03 从 6 秒改 9 秒: 原来太简单

// --- 动物坐骑 (不加速度, 不无敌) ----------------------------------------------
export type AnimalId = 'cat' | 'dog' | 'eagle' | 'elephant';

export interface AnimalDef {
    id: AnimalId;
    emoji: string;
    /** 老鹰的基础飞行时长，单位为秒。其余动物不限时，值为 0。 */
    durationSec: number;
}

export const ANIMALS: AnimalDef[] = [
    { id: 'cat', emoji: '🐱', durationSec: 0 },
    { id: 'dog', emoji: '🐶', durationSec: 0 },
    { id: 'eagle', emoji: '🦅', durationSec: 5 },
    { id: 'elephant', emoji: '🐘', durationSec: 0 },
];

/** 大象速度系数(比平时慢) / 跳跃系数(跳得更低)。 */
export const ELEPHANT_SPEED_FACTOR = 0.85;
export const ELEPHANT_JUMP_FACTOR = 0.7;

// --- 摩托解锁 (金币, 属性只加保命/捡钱, 不加速度) ------------------------------
export type BikeId = 'starter' | 'jungle' | 'thai' | 'gold' | 'blackgold';

export interface BikeDef {
    id: BikeId;
    price: number; // 金币
    color: string;
    jumpBonus: number; // 跳跃高度加成(比例), 0 = 无
    startShield: boolean; // 开局自带一次护盾
    magnetRadius: number; // 金币磁铁半径(px), 0 = 无
}

export const BIKES: BikeDef[] = [
    { id: 'starter', price: 0, color: '#8a8a8a', jumpBonus: 0, startShield: false, magnetRadius: 0 },
    { id: 'jungle', price: 500, color: '#2e9e4f', jumpBonus: 0.12, startShield: false, magnetRadius: 0 },
    { id: 'thai', price: 1500, color: '#e8a020', jumpBonus: 0, startShield: true, magnetRadius: 0 },
    { id: 'gold', price: 3000, color: '#ffd700', jumpBonus: 0, startShield: false, magnetRadius: 130 },
    // 终极: 三样都有, 但每样都比单买的弱一点, 不直接无敌。
    { id: 'blackgold', price: 8000, color: '#1a1a1a', jumpBonus: 0.08, startShield: true, magnetRadius: 90 },
];

// --- 换装 (纯外观, 不加任何属性) ----------------------------------------------
export interface CosmeticDef {
    id: string;
    target: 'rider' | AnimalId;
    price: number; // 金币
}

export const COSMETICS: CosmeticDef[] = [
    { id: 'rider-floral', target: 'rider', price: 300 },
    { id: 'rider-explorer', target: 'rider', price: 500 },
    { id: 'rider-apron', target: 'rider', price: 400 },
    { id: 'rider-songkran', target: 'rider', price: 600 },
    { id: 'cat-bandana', target: 'cat', price: 200 },
    { id: 'cat-vest', target: 'cat', price: 250 },
    { id: 'cat-glasses', target: 'cat', price: 300 },
    { id: 'dog-bandana', target: 'dog', price: 200 },
    { id: 'dog-cape', target: 'dog', price: 300 },
    { id: 'dog-collar', target: 'dog', price: 150 },
    { id: 'eagle-gold', target: 'eagle', price: 400 },
    { id: 'eagle-band', target: 'eagle', price: 250 },
    { id: 'elephant-blanket', target: 'elephant', price: 500 },
    { id: 'elephant-headdress', target: 'elephant', price: 500 },
];

// --- 金币 / 广告 ---------------------------------------------------------------
export const DAILY_LOGIN_BONUS = 50; // 每天登录送一点
export const REVIVES_PER_RUN = 1; // 每局看广告复活一次
export const FLIP_CLEAN_BONUS_COINS = 1; // 每转满一圈并摆正落地, +1 金币(不加速度)
