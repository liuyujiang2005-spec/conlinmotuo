// ============================================================================
// 丛林摩托 / Jungle Moto / มอเตอร์ไซค์ป่า — 锁定设计常量
// 来源: 计划书.md (2026-11-30, GitHub: liuyujiang2005-spec/conlinmotuo)
// 规则: 断崖宽度全程不变, 难度只靠加速; 道具不加速度; 动物不无敌。
// ============================================================================

export const GAME_NAME_ZH = '丛林摩托';
export const GAME_NAME_EN = 'Jungle Moto';
export const GAME_NAME_TH = 'มอเตอร์ไซค์ป่า';

// --- 速度 / 难度 (只靠加速, 断崖不加宽) ---------------------------------------
export const BASE_SPEED = 420; // px/s, 新手期速度
/** 断崖宽度(米) — 全程固定, 任何难度段都不加宽。 */
export const GAP_WIDTH_METERS = 3.2;
/** 断崖宽度(px, 原型/场景内) — 全程固定。 */
export const GAP_WIDTH_PX = 150;

export interface SpeedTier {
    minDistance: number; // 米
    label: string;
    multiplier: number; // 相对 BASE_SPEED
}

export const SPEED_TIERS: SpeedTier[] = [
    { minDistance: 0, label: '新手期', multiplier: 1.0 },
    { minDistance: 500, label: '加速期', multiplier: 1.2 }, // +20%
    { minDistance: 1500, label: '难期', multiplier: 1.44 }, // 再 +20%
    { minDistance: 3000, label: '地狱期', multiplier: 1.7 }, // 最快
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

// --- 玩家手感 -----------------------------------------------------------------
/** 判定框相对画面的缩放: 判定框比画面小, 容错。 */
export const HITBOX_SCALE = 0.7;
export const JUMP_VELOCITY = 980; // px/s
export const GRAVITY = 2600; // px/s^2

// --- 追兵: 巨石 / 山体滑坡 ------------------------------------------------------
export const CHASER_START_DISTANCE = 320; // px, 开局追兵离玩家多远
export const CHASER_CATCH_DISTANCE = 0; // px, 追上 = 结束
export const CHASER_CLOSE_ON_STUMBLE = 90; // 绊一下 / 撞一下, 追兵贴近多少
export const CHASER_CLOSE_ON_SLOW = 45; // 落地失误(没跳过去又爬回来)贴近多少
export const CHASER_RECOVER_PER_METER = 1.6; // 跑顺 1 米, 追兵拉远多少(px)
export const CHASER_MAX_DISTANCE = 420; // 追兵最远不超过这个距离
/** 连续跑顺多少米后追兵开始拉远(容错窗口, 避免刚失误就立刻拉回)。 */
export const CHASER_RECOVER_AFTER_CLEAN_METERS = 30;

// --- 动物坐骑 (不加速度, 不无敌) ----------------------------------------------
export type AnimalId = 'cat' | 'dog' | 'eagle' | 'elephant';

export interface AnimalDef {
    id: AnimalId;
    nameZh: string;
    nameEn: string;
    emoji: string;
    ability: string;
    /** 骑乘时长(秒), 0 = 直到触发条件结束 */
    durationSec: number;
}

export const ANIMALS: AnimalDef[] = [
    { id: 'cat', nameZh: '猫', nameEn: 'Cat', emoji: '🐱', ability: '二段跳: 空中可再跳一次', durationSec: 12 },
    { id: 'dog', nameZh: '狗', nameEn: 'Dog', emoji: '🐶', ability: '护盾一次: 撞一下不死, 狗跑了', durationSec: 12 },
    { id: 'eagle', nameZh: '老鹰', nameEn: 'Eagle', emoji: '🦅', ability: '飞 5 秒: 飞过所有石头和断崖', durationSec: 5 },
    {
        id: 'elephant', nameZh: '大象', nameEn: 'Elephant', emoji: '🐘',
        ability: '慢坦克: 更慢、跳得更低, 只撞碎小石头/小树, 断崖照样掉, 撞一下大的就下来',
        durationSec: 12,
    },
];

/** 大象速度系数(比平时慢) / 跳跃系数(跳得更低)。 */
export const ELEPHANT_SPEED_FACTOR = 0.85;
export const ELEPHANT_JUMP_FACTOR = 0.7;

// --- 摩托解锁 (金币, 属性只加保命/捡钱, 不加速度) ------------------------------
export type BikeId = 'starter' | 'jungle' | 'thai' | 'gold' | 'blackgold';

export interface BikeDef {
    id: BikeId;
    nameZh: string;
    nameEn: string;
    price: number; // 金币
    color: string;
    jumpBonus: number; // 跳跃高度加成(比例), 0 = 无
    startShield: boolean; // 开局自带一次护盾
    magnetRadius: number; // 金币磁铁半径(px), 0 = 无
}

export const BIKES: BikeDef[] = [
    { id: 'starter', nameZh: '破旧摩托', nameEn: 'Old Bike', price: 0, color: '#8a8a8a', jumpBonus: 0, startShield: false, magnetRadius: 0 },
    { id: 'jungle', nameZh: '丛林绿摩托', nameEn: 'Jungle Green', price: 500, color: '#2e9e4f', jumpBonus: 0.12, startShield: false, magnetRadius: 0 },
    { id: 'thai', nameZh: '泰式花纹摩托', nameEn: 'Thai Pattern', price: 1500, color: '#e8a020', jumpBonus: 0, startShield: true, magnetRadius: 0 },
    { id: 'gold', nameZh: '金色摩托', nameEn: 'Golden Bike', price: 3000, color: '#ffd700', jumpBonus: 0, startShield: false, magnetRadius: 130 },
    // 终极: 三样都有, 但每样都比单买的弱一点, 不直接无敌。
    { id: 'blackgold', nameZh: '终极黑金摩托', nameEn: 'Black-Gold', price: 8000, color: '#1a1a1a', jumpBonus: 0.08, startShield: true, magnetRadius: 90 },
];

// --- 换装 (纯外观, 不加任何属性) ----------------------------------------------
export interface CosmeticDef {
    id: string;
    target: 'rider' | AnimalId;
    nameZh: string;
    price: number; // 金币
}

export const COSMETICS: CosmeticDef[] = [
    { id: 'rider-floral', target: 'rider', nameZh: '泰式花衬衫', price: 300 },
    { id: 'rider-explorer', target: 'rider', nameZh: '丛林探险服', price: 500 },
    { id: 'rider-apron', target: 'rider', nameZh: '夜市摊主围裙', price: 400 },
    { id: 'rider-songkran', target: 'rider', nameZh: '宋干节花衬衫', price: 600 },
    { id: 'cat-bandana', target: 'cat', nameZh: '猫·小头巾', price: 200 },
    { id: 'cat-vest', target: 'cat', nameZh: '猫·小背心', price: 250 },
    { id: 'cat-glasses', target: 'cat', nameZh: '猫·墨镜', price: 300 },
    { id: 'dog-bandana', target: 'dog', nameZh: '狗·泰式头巾', price: 200 },
    { id: 'dog-cape', target: 'dog', nameZh: '狗·小披风', price: 300 },
    { id: 'dog-collar', target: 'dog', nameZh: '狗·项圈', price: 150 },
    { id: 'eagle-gold', target: 'eagle', nameZh: '老鹰·金色羽毛', price: 400 },
    { id: 'eagle-band', target: 'eagle', nameZh: '老鹰·红色头带', price: 250 },
    { id: 'elephant-blanket', target: 'elephant', nameZh: '大象·彩色披毯', price: 500 },
    { id: 'elephant-headdress', target: 'elephant', nameZh: '大象·头饰', price: 500 },
];

// --- 金币 / 广告 ---------------------------------------------------------------
export const DAILY_LOGIN_BONUS = 50; // 每天登录送一点
export const REVIVES_PER_RUN = 1; // 每局看广告复活一次
export const FLIP_CLEAN_BONUS_COINS = 1; // 空中翻跟头干净落地, +1 金币(不加速度)
