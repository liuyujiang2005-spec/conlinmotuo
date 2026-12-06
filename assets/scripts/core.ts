// ============================================================================
// core.ts — 纯逻辑, 不依赖 Cocos 引擎, 可单独测试。
// 规则(计划书锁定):
//  - 断崖宽度全程固定 GAP_WIDTH_PX，挑战来自速度和障碍组合。
//  - 随机地图 = 预制小段 + 随机拼接, 每段都可跳过, 每段后必有安全落脚地。
//  - 追兵可拉回: 贴近后跑顺一会儿又拉远, 不是单向倒计时。
//  - 动物/摩托不加速度, 大象不无敌。
// ============================================================================

import type { SimEvent } from './sim';
import {
    ANIMALS,
    BIKES,
    CHASER_CATCH_DISTANCE,
    COSMETICS,
    CHASER_CLOSE_ON_SLOW,
    CHASER_MAX_DISTANCE,
    CHASER_RECOVER_DELAY_SEC,
    CHASER_RECOVER_FULL_SEC,
    CHASER_START_DISTANCE,
    CHASER_STRIKE_DISTANCE,
    ELEPHANT_JUMP_FACTOR,
    ELEPHANT_SPEED_FACTOR,
    GAP_WIDTH_PX,
    GRAVITY,
    JUMP_VELOCITY,
    PX_PER_METER,
    START_X,
    speedForDistance,
    targetSpeedForDistance,
    speedTierForDistance,
    type AnimalDef,
    type AnimalId,
    type BikeDef,
    type BikeId,
} from './config';

export { speedForDistance, speedTierForDistance };

// --- 随机地图: 下坡地形 + 节拍 ------------------------------------------------
// 与 prototype/index.html 里 MAPGEN START..END 是同一份逻辑(同一个种子出同一张图, npm test 会对比)。
// 视角: 从左上往右下俯冲的下坡。世界坐标 y 向下, x 越大 y 越大。
// 地形 = 起伏的下坡底线 + 一段段"节拍"(跳台/鼓包/洼地/断崖/障碍组合)。
// 每个危险前留随机距离、后留"一跳飞多远 + 反应距离", 保证不会出现跳不过去的死区。
// 小树已去掉(2026-12-02): 背景也是树, 玩家分不清哪棵是障碍。
export type ObstacleKind = 'rock-small' | 'rock-big' | 'log' | 'mud' | 'vine' | 'boar';

/**
 * 障碍尺寸 / 判定(原型 OBST 同一份):
 *  w = 画面宽, h = 高(脚离地面不到 h-10 就算撞上), hw = 碰撞半宽。
 *  rock-small / log: 撞上 = 摔一跤;  rock-big: 撞上 = 结束。
 *  mud: 贴地开过去 = 减速 + 巨石近一点(不算摔), 跳过去没事。
 *  vine: 低垂藤蔓, 离地 VINE_CLEARANCE 以上才有; 贴地钻过去没事, 跳起来撞上 = 摔一跤。
 */
export const OBSTACLES: Record<ObstacleKind, { w: number; h: number; hw: number }> = {
    'rock-small': { w: 46, h: 38, hw: 18 },
    'rock-big': { w: 76, h: 60, hw: 30 },
    'log': { w: 110, h: 30, hw: 50 },
    'mud': { w: 130, h: 0, hw: 58 },
    'vine': { w: 60, h: 0, hw: 16 },
    'boar': { w: 64, h: 40, hw: 24 },
};
/** 野猪: 玩家离它 BOAR_TRIGGER_PX 以内时朝玩家冲过来(px/s)。 */
export const BOAR_SPEED = 170;
export const BOAR_TRIGGER_PX = 700;

// --- 区域(每段路换一种风景 + 地形性格 + 障碍偏好) ---------------------------------
export type ZoneId = 'jungle' | 'bamboo' | 'terraces' | 'temple' | 'river';
export interface ZoneDef {
    id: ZoneId;
    /** 区域长度(米)。 */
    lengthM: number;
    /** 进区后、以及该区域特色久未出现时，优先选这些路形。 */
    signature: BeatId[];
    /** 节拍权重倍数(没写的 = 1)。 */
    mul: Partial<Record<BeatId, number>>;
}
export const ZONES: ZoneDef[] = [
    { id: 'jungle', lengthM: 450, signature: ['bump', 'rollers', 'boar', 'vine-log', 'gap'], mul: {} },
    { id: 'bamboo', lengthM: 500, signature: ['vine', 'rock-vine', 'vine-log', 'log-vine-gap', 'boar'], mul: { vine: 2.2, 'rock-vine': 2, steep: 1.6, boar: 1.6, rock: 0.7 } },
    { id: 'terraces', lengthM: 550, signature: ['ledge', 'mud', 'flat', 'rollers'], mul: { ledge: 3, mud: 2.5, flat: 1.8, gap: 0.6, 'gap-gap': 0.5, ramp: 0.7 } },
    { id: 'temple', lengthM: 600, signature: ['big-rock', 'rock-pair', 'triple', 'rise'], mul: { 'big-rock': 1.8, rock: 1.3, 'rock-pair': 1.5, rise: 1.8, ramp: 0.6, mud: 0.4 } },
    { id: 'river', lengthM: 650, signature: ['gap', 'gap-gap', 'ramp-gap', 'gap-rock', 'rock-gap', 'rock-gap-close', 'dip'], mul: { gap: 1.8, 'gap-gap': 1.8, log: 2, dip: 2, mud: 0.5, boar: 0.5 } },
];
const ZONE_CYCLE_M = ZONES.reduce((a, z) => a + z.lengthM, 0);
/** 某个距离(米)所在的区域, 和在区域里走了多远(0-1)。区域循环出现。 */
export function zoneAt(distanceM: number): { zone: ZoneDef; index: number; t: number; startM: number } {
    const loops = Math.floor(Math.max(0, distanceM) / ZONE_CYCLE_M);
    let d = Math.max(0, distanceM) - loops * ZONE_CYCLE_M, start = loops * ZONE_CYCLE_M;
    for (let i = 0; i < ZONES.length; i++) {
        const z = ZONES[i];
        if (d < z.lengthM) return { zone: z, index: loops * ZONES.length + i, t: d / z.lengthM, startM: start };
        d -= z.lengthM; start += z.lengthM;
    }
    return { zone: ZONES[0], index: 0, t: 0, startM: 0 };
}
/** 藤蔓最下端离地多高(px)。 */
export const VINE_CLEARANCE = 85;
/** 骑手(含摩托)多高(px): 离地高度 + 这个 > VINE_CLEARANCE 就撞藤。 */
export const RIDER_HEIGHT = 60;
export const MUD_SLOW_SEC = 0.6;
export const MUD_SLOW_FACTOR = 0.6;

/**
 * 玩家跟障碍横向重叠时, 按离地高度判断碰没碰到。
 * heightAboveGround = 障碍所在那点的地面 - 玩家脚(px, 往上为正)。
 * 返回 'hit'(撞上) / 'mud'(开进泥坑) / null(没事)。
 */
export function obstacleContact(kind: ObstacleKind, heightAboveGround: number, grounded: boolean): 'hit' | 'mud' | null {
    if (kind === 'mud') return grounded ? 'mud' : null;
    if (kind === 'vine') return heightAboveGround + RIDER_HEIGHT > VINE_CLEARANCE ? 'hit' : null;
    return heightAboveGround < OBSTACLES[kind].h - 10 ? 'hit' : null;
}

export const MAP_STEP = 10; // 地形采样间隔(px)
export const BASE_SLOPE = 0.3;
export const SLOPE_VAR = 0.14; // 底线坡度 0.16–0.44(约 9°–24°), 三层起伏叠加
export const RAMP_LEN = 160;
export const RAMP_H = 60;
export const GAP_DROP_MIN = 30;
export const GAP_DROP_MAX = 70;
export const MAP_INTRO_PX = 700;
export const ANIMAL_COOLDOWN_PX = 1800;
export const ANIMAL_CHANCE = [0.35, 0.25, 0.18, 0.12];
export const ANIMAL_WEIGHTS: [AnimalId, number][] = [['cat', 3], ['dog', 3], ['eagle', 2], ['elephant', 2]];
/** 每个危险后至少留的安全落脚地(px)。 */
export const SAFE_LANDING_PX = 220;
export type BeatId =
    | 'coins' | 'ramp' | 'bump' | 'dip' | 'rock' | 'gap'
    | 'big-rock' | 'rock-pair' | 'rock-gap' | 'gap-rock' | 'triple' | 'gap-gap'
    | 'log' | 'mud' | 'vine' | 'rock-vine' | 'vine-log' | 'log-vine-gap'
    | 'steep' | 'flat' | 'rise' | 'ledge' | 'rollers' | 'boar' | 'rock-gap-close' | 'ramp-gap';
/** 节拍权重 [新手, 加速, 难, 地狱], 0 = 该段位不出。 */
export const BEATS: { id: BeatId; w: [number, number, number, number] }[] = [
    { id: 'coins', w: [3, 2, 1.5, 1] },
    { id: 'ramp', w: [2, 2, 2, 1.5] },
    { id: 'bump', w: [1.5, 1.5, 1, 1] },
    { id: 'dip', w: [1, 1, 1, 0.5] },
    { id: 'rock', w: [3, 3, 2, 2] },
    { id: 'gap', w: [2, 2.5, 3, 3] },
    { id: 'big-rock', w: [0.6, 1.5, 2, 2] },
    { id: 'rock-pair', w: [1, 1.5, 2, 2] },
    { id: 'rock-gap', w: [0.5, 1.2, 1.5, 2] },
    { id: 'gap-rock', w: [0.5, 1.2, 1.5, 2] },
    { id: 'triple', w: [0, 0.8, 1.5, 2] },
    { id: 'gap-gap', w: [0, 0.6, 1, 2] },
    { id: 'log', w: [2, 2, 1.5, 1.5] },
    { id: 'mud', w: [1.5, 1.5, 1.5, 1] },
    { id: 'vine', w: [1, 1.5, 2, 2] },
    { id: 'rock-vine', w: [0.8, 1.2, 1.5, 1.5] },
    { id: 'vine-log', w: [1.3, 1.4, 1.4, 1.5] },
    { id: 'log-vine-gap', w: [0.6, 1.1, 1.5, 1.8] },
    // 地形节拍: 让下坡不规则(不放危险)
    { id: 'steep', w: [1.5, 1.5, 1.5, 1.5] },
    { id: 'flat', w: [1, 1, 1, 0.8] },
    { id: 'rise', w: [1, 1, 1, 1] },
    { id: 'ledge', w: [1.2, 1.2, 1.2, 1.2] },
    { id: 'rollers', w: [1, 1, 1, 1] },
    { id: 'boar', w: [0.8, 1.2, 1.5, 1.8] },
    // 组合: 石头紧贴崖口(一跳飞过两个, 得早跳) / 跳台口就是断崖(冲上去就能飞过去)
    { id: 'rock-gap-close', w: [0.6, 1, 1.6, 2] },
    { id: 'ramp-gap', w: [0.6, 1, 1.2, 1.2] },
];
/** 开局热身段长度(米)和热身段允许的节拍。 */
export const WARMUP_M = 65;
const FIRST_ANIMAL_DUE_M = 90;
const REGIONAL_BEAT_INTERVAL_M = 105;
export const WARMUP_BEATS: BeatId[] = ['coins', 'rock', 'gap', 'ramp', 'bump', 'dip', 'log', 'mud', 'flat', 'steep', 'rollers'];
// 保留地形和收币的喘息段，同时限制连着几拍都不用做决定的情况。
const QUIET_BEATS = new Set<BeatId>(['coins', 'ramp', 'bump', 'dip', 'steep', 'flat', 'rise', 'ledge', 'rollers']);
const VINE_BEATS = new Set<BeatId>(['vine', 'rock-vine', 'vine-log', 'log-vine-gap']);
/** 危险前额外留的随机距离 = 速度 × 秒数区间(越到后面越短 = 越密)。 */
export const LEAD_SEC: [number, number][] = [[0.1, 0.4], [0, 0.3], [0, 0.2], [0, 0.1]]; // 2026-12-03 收紧
export const JUMP_BONUS_MAX = 0.12; // 按最能跳的摩托(丛林绿)算最远的跳
export const REACT_SEC = 0.22; // 落地后留给玩家反应的时间(2026-12-03 从 0.35 收紧)
export const MAP_LOOKAHEAD_PX = 3000; // 生成一段时按前面这么远的速度算(一段最长约 3000px)

/**
 * 两个危险之间的最小间距: 一跳飞多远(最陡坡 + 最能跳的摩托) + 落地反应距离 + 余量。
 * 比这小又比"一跳连过"大 = 死区(跳过第一个正好落在第二个上), 生成器绝不出。
 */
export function hazardSpacing(v: number): number {
    const jv = JUMP_VELOCITY * (1 + JUMP_BONUS_MAX);
    const air = (2 * (jv + (BASE_SLOPE + SLOPE_VAR) * v)) / GRAVITY;
    return v * (air + REACT_SEC) + 60;
}

export interface MapObstacle {
    k: ObstacleKind;
    x: number;
    hit: boolean;
    /** World y of a vine tied underneath a bridge. Ordinary canopy vines have no upper limit. */
    vineTopY?: number;
}
/** 金币: h = 离地面多高。 */
export interface MapCoin { x: number; h: number; taken?: boolean }
export interface MapAnimal { k: AnimalId; x: number; taken: boolean }
export interface MapRamp { x: number; len: number }

/** The endpoints are the upper wheel-contact edge, in world coordinates. */
export interface BridgeDeck { x: number; endX: number; y: number; endY: number }
export interface MapBambooBridge {
    approachX: number;
    decks: [BridgeDeck, BridgeDeck];
    vineX: number;
    mudX: number;
}

export function bridgeDeckSlope(deck: BridgeDeck): number {
    return (deck.endY - deck.y) / (deck.endX - deck.x);
}

export function bridgeDeckY(deck: BridgeDeck, x: number): number {
    return deck.y + (x - deck.x) * bridgeDeckSlope(deck);
}

export function mapBridgeDeckAt(map: GameMap, x: number): BridgeDeck | undefined {
    if (!map.bridges?.length) return;
    for (const bridge of map.bridges) {
        for (const deck of bridge.decks) if (x >= deck.x && x <= deck.endX) return deck;
    }
    return undefined;
}

export interface GameMap {
    seed: number;
    rng: () => number;
    /** 已生成到的世界 x。 */
    x: number;
    /** ys[0] 对应的世界 x。 */
    x0: number;
    baseY: number;
    ys: number[];
    /** 断崖起点(宽度恒为 GAP_WIDTH_PX)。 */
    gaps: number[];
    obstacles: MapObstacle[];
    coins: MapCoin[];
    animals: MapAnimal[];
    ramps: MapRamp[];
    bridges: MapBambooBridge[];
    lastBridgeZone: number;
    lastAnimalX: number;
    previousBeat: BeatId | null;
    quietBeats: number;
    beatsSinceVine: number;
    hasGeneratedVine: boolean;
    lastRegionalBeatX: number;
    p1: number;
    p2: number;
    p3: number;
}

/** 可复现的随机数(mulberry32), 同一个种子出同一张图。 */
export function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function tierIndexForDistance(distanceM: number): number {
    return distanceM >= 3000 ? 3 : distanceM >= 1500 ? 2 : distanceM >= 500 ? 1 : 0;
}

export function createMap(seed: number): GameMap {
    const rng = mulberry32(seed);
    const m: GameMap = {
        seed, rng, x: -800, x0: -800, baseY: 0, ys: [],
        gaps: [], obstacles: [], coins: [], animals: [], ramps: [], bridges: [], lastBridgeZone: -1,
        lastAnimalX: -1e9, previousBeat: null, quietBeats: 0, beatsSinceVine: 0,
        hasGeneratedVine: false, lastRegionalBeatX: -Infinity,
        p1: rng() * 6.283, p2: rng() * 6.283, p3: rng() * 6.283,
    };
    mapEmit(m, 800 + MAP_INTRO_PX, null);
    for (let i = 0; i < 5; i++) m.coins.push({ x: 300 + i * 45, h: 40 });
    return m;
}

function mapSlopeBase(m: GameMap, x: number): number {
    // 三层起伏(波长约 1400 / 570 / 270px): 一屏里就能看到坡度变化, 不是一条直线。
    return BASE_SLOPE + SLOPE_VAR * (0.5 * Math.sin(x * 0.0045 + m.p1) + 0.3 * Math.sin(x * 0.011 + m.p2) + 0.2 * Math.sin(x * 0.023 + m.p3));
}

/** 往后生成 len 像素地形; offsetFn(t∈[0,1)) = 在坡面基础上的额外高度(负 = 往上鼓)。 */
function mapEmit(m: GameMap, len: number, offsetFn: ((t: number) => number) | null): void {
    const n = Math.max(1, Math.ceil(len / MAP_STEP)); // 向上取整：间距只会多不会少
    for (let i = 0; i < n; i++) {
        m.baseY += mapSlopeBase(m, m.x) * MAP_STEP;
        m.ys.push(m.baseY + (offsetFn ? offsetFn(i / n) : 0));
        m.x += MAP_STEP;
    }
}

function mapRand(m: GameMap, a: number, b: number): number {
    return a + m.rng() * (b - a);
}

/** 形状节拍: 这一段额外坡度 = A·sin²(πt)(首尾平滑过渡), 结束后整体高度接上。A>0 更陡, A<0 变缓 / 上坡。 */
function mapShape(m: GameMap, L: number, A: number): void {
    mapEmit(m, L, (t) => A * L * (t / 2 - Math.sin(2 * Math.PI * t) / (4 * Math.PI)));
    m.baseY += A * L / 2;
}

function mapMaybeAnimal(m: GameMap, x: number, tier: number, firstAnimalDue: boolean): boolean {
    if (x - m.lastAnimalX < ANIMAL_COOLDOWN_PX) return false;
    if (!firstAnimalDue && m.rng() >= ANIMAL_CHANCE[tier]) return false;
    let total = 0;
    for (const a of ANIMAL_WEIGHTS) total += a[1];
    let r = m.rng() * total;
    let kind: AnimalId = ANIMAL_WEIGHTS[0][0];
    for (const a of ANIMAL_WEIGHTS) { r -= a[1]; if (r < 0) { kind = a[0]; break; } }
    m.animals.push({ k: kind, x, taken: false });
    m.lastAnimalX = x;
    return true;
}

interface JumpFeature { x: number; kind: ObstacleKind | 'gap' }

/** A line of coins follows one actual unassisted jump. Nearby stones and lips
 * that share a takeoff form a single arc. Collecting the whole line is optional. */
function placeJumpCoins(m: GameMap, features: JumpFeature[]): void {
    for (let i = 0; i < features.length;) {
        const first = features[i++];
        const speed = targetSpeedForDistance((first.x - START_X) / PX_PER_METER);
        let last = first, count = 3;
        while (i < features.length && features[i].x - first.x <= speed * .23) {
            last = features[i++]; count += 3;
        }
        if (count === 3 && (first.kind === 'rock-small' || first.kind === 'log' || first.kind === 'mud')) {
            // A low, compact arc rewards a late hop over a single low obstacle.
            for (let n = -1; n <= 1; n++) m.coins.push({ x: first.x + n * 42, h: n === 0 ? 102 : 80 });
            continue;
        }
        const nearEdge = first.kind === 'gap' ? 0 : OBSTACLES[first.kind].hw;
        const farEdge = last.kind === 'gap' ? GAP_WIDTH_PX : OBSTACLES[last.kind].hw;
        const launch = first.x - nearEdge - 30 - speed * .23;
        const startY = mapGroundY(m, launch);
        const launchVY = Math.min(0, mapGroundSlope(m, launch) * speed) - JUMP_VELOCITY;
        const clear = last.x + farEdge + speed * .07;
        const endT = Math.max(.55, (clear - launch) / speed);
        for (let n = 0; n < count; n++) {
            const t = .10 + (endT - .10) * n / (count - 1);
            const x = launch + speed * t, wheelY = startY + launchVY * t + .5 * GRAVITY * t * t;
            m.coins.push({ x, h: Math.max(58, mapGroundY(m, x) - wheelY + 60) });
        }
    }
}

/** Place a coin at the rider's pickup point along a ballistic wheel path. */
function placeFlightCoin(m: GameMap, launch: number, speed: number, vy: number, x: number, startY = mapGroundY(m, launch)): void {
    const t = (x - launch) / speed;
    const wheelY = startY + vy * t + .5 * GRAVITY * t * t;
    m.coins.push({ x, h: Math.max(35, mapGroundY(m, x) - wheelY + 35) });
}

/** On an intact landing the board offers a short rolling line and a higher
 * stunt line. At a broken crossing its coins instead mark the safe roll to
 * the far bank. Both use the generated road and the speed at this ramp. */
function placeRampCoins(m: GameMap, lip: number, gapLip?: number): void {
    const speed = targetSpeedForDistance((lip - START_X) / PX_PER_METER);
    const takeoff = lip - RAMP_LEN * .2;
    const deckEnd = lip - MAP_STEP * 1.5;
    // The final sampled board surface turns down sharply into the landing.
    // The wheels have already left its uphill tangent at that point.
    const rollVY = Math.max(-JUMP_VELOCITY * .8, Math.min(0, mapGroundSlope(m, deckEnd - 2) * speed));
    m.coins.push({ x: takeoff, h: 35 });
    if (gapLip !== undefined) {
        placeFlightCoin(m, deckEnd, speed, rollVY, gapLip + GAP_WIDTH_PX * .4);
        placeFlightCoin(m, deckEnd, speed, rollVY, gapLip + GAP_WIDTH_PX + 38);
        return;
    }
    const jumpVY = Math.min(0, mapGroundSlope(m, takeoff)) * speed - JUMP_VELOCITY;
    // Interleave the two arcs by world position so their glow and pickup
    // events keep travelling down the trail in the same order as the rider.
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * .24);
    placeFlightCoin(m, deckEnd, speed, rollVY, deckEnd + speed * .27);
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * .46);
    placeFlightCoin(m, takeoff, speed, jumpVY, takeoff + speed * .70);
    placeFlightCoin(m, deckEnd, speed, rollVY, deckEnd + speed * .73);
}

/** Two flooded furrows and the dry earthen ridge between them. The existing
 * landing reserve covers both pools and the exit to the next course feature. */
function placeTerracePools(m: GameMap, reserve: number): void {
    const first = m.x;
    const speed = targetSpeedForDistance((first - START_X) / PX_PER_METER);
    const launch = first - OBSTACLES.mud.hw - 30 - speed * .08;
    const grade = (mapSlopeBase(m, first + speed * .2) + mapSlopeBase(m, first + speed * .55)) * .5;
    const flight = 2 * (JUMP_VELOCITY + grade * speed) / GRAVITY;
    // A single well-timed hop lands past the second pool. An early takeoff
    // can leave room for a second tap on the ridge between the muddy edges.
    const landing = launch + speed * flight;
    const lastPool = landing - OBSTACLES.mud.hw - 28 - speed * .07;
    const second = Math.round(lastPool / MAP_STEP) * MAP_STEP;
    m.obstacles.push({ k: 'mud', x: first, hit: false }, { k: 'mud', x: second, hit: false });
    const width = second - first - OBSTACLES.mud.w;
    const ridgeHeight = Math.min(11, width * .12);
    const length = Math.ceil(reserve / MAP_STEP) * MAP_STEP;
    mapEmit(m, length, t => {
        const u = (t * length - OBSTACLES.mud.w / 2) / width;
        return u > 0 && u < 1 ? -ridgeHeight * Math.sin(Math.PI * u) ** 2 : 0;
    });
    const vy = Math.min(0, mapGroundSlope(m, launch) * speed) - JUMP_VELOCITY;
    for (const x of [launch, launch + speed * flight / 2, second + OBSTACLES.mud.hw + 32]) {
        placeFlightCoin(m, launch, speed, vy, x);
    }
}

function mapAddNaturalBeat(m: GameMap): void {
    const meters = (m.x - START_X) / PX_PER_METER;
    // 速度按"现在"和"前面 3000px"取大: 跨难度段时按更快的那段留间距。
    const tier = tierIndexForDistance(meters);
    const v = Math.max(speedForDistance(meters), speedForDistance(meters + MAP_LOOKAHEAD_PX / PX_PER_METER));
    const { zone, startM } = zoneAt(meters);
    // 开局热身段: 只出基础障碍(没有大石头 / 野猪 / 藤蔓 / 组合), 新玩家不会第一个障碍就秒死。
    const warmup = meters < WARMUP_M;
    const first = m.previousBeat === null;
    const needsContrast = !warmup && m.beatsSinceVine >= 5;
    const firstAnimalDue = m.lastAnimalX < 0 && meters >= FIRST_ANIMAL_DUE_M;
    let choices = BEATS.filter(({ id, w }) => {
        if (w[tier] === 0) return false;
        if (first) return id === 'rock' || id === 'log';
        if (id === m.previousBeat || (warmup && !WARMUP_BEATS.includes(id))) return false;
        if (!m.hasGeneratedVine && (id === 'rock-vine' || id === 'log-vine-gap')) return false;
        if (needsContrast) return VINE_BEATS.has(id);
        return m.quietBeats < 2 || !QUIET_BEATS.has(id);
    });
    // 动物放在宽松的缓冲段里，前后都留出主动跳过它的空间。
    // 已经该出现藤蔓或需要打破连续空段时，完成那一拍再安排首遇。
    if (firstAnimalDue && !needsContrast && m.quietBeats < 2) {
        choices = choices.filter(({ id }) => id === 'coins' || id === 'bump');
    } else if (!warmup && (m.lastRegionalBeatX < START_X + startM * PX_PER_METER ||
        m.x - m.lastRegionalBeatX >= REGIONAL_BEAT_INTERVAL_M * PX_PER_METER)) {
        const local = choices.filter(({ id }) => zone.signature.includes(id));
        if (local.length) choices = local;
        else if (needsContrast) choices = choices.filter(({ id }) => id === 'vine');
    }
    const weight = (b: (typeof BEATS)[number]): number => b.w[tier] * (zone.mul[b.id] ?? 1);
    const total = choices.reduce((sum, beat) => sum + weight(beat), 0);
    let r = m.rng() * total;
    let beat = choices[0];
    for (const choice of choices) {
        r -= weight(choice);
        if (r < 0) { beat = choice; break; }
    }
    m.previousBeat = beat.id;
    m.quietBeats = QUIET_BEATS.has(beat.id) ? m.quietBeats + 1 : 0;
    m.beatsSinceVine = VINE_BEATS.has(beat.id) ? 0 : m.beatsSinceVine + 1;
    if (VINE_BEATS.has(beat.id)) m.hasGeneratedVine = true;
    if (zone.signature.includes(beat.id)) m.lastRegionalBeatX = m.x;
    const lead = (): void => mapEmit(m, Math.max(120, v * mapRand(m, LEAD_SEC[tier][0], LEAD_SEC[tier][1])), null);
    const space = hazardSpacing(v);
    const safe = (): void => mapEmit(m, Math.max(SAFE_LANDING_PX, space), null);
    const far = (): void => mapEmit(m, space, null);
    const offerAnimal = (x: number): void => {
        const firstOffer = m.lastAnimalX < 0;
        if (mapMaybeAnimal(m, x, tier, firstAnimalDue) && firstOffer && m.x < x + space) {
            mapEmit(m, x + space - m.x, null);
        }
    };
    const jumps: JumpFeature[] = [];
    const obs = (k: ObstacleKind): void => {
        // 野猪会冲过来: 放在更远处, 让它跟玩家正好在 m.x 相遇(间距规则按相遇点算)。
        const x = k === 'boar' ? m.x + (BOAR_SPEED * BOAR_TRIGGER_PX) / (v + BOAR_SPEED) : m.x;
        m.obstacles.push({ k, x, hit: false });
        if (k !== 'vine') jumps.push({ x: m.x, kind: k });
    };
    // 藤蔓下面放一排贴地金币: 提示"别跳, 从下面钻过去"。
    const vine = (): void => {
        obs('vine');
        for (let i = -1; i <= 1; i++) m.coins.push({ x: m.x + i * 30, h: 28 });
    };
    const gap = (jumpLine = true): void => {
        m.gaps.push(m.x);
        if (jumpLine) jumps.push({ x: m.x, kind: 'gap' });
        mapEmit(m, GAP_WIDTH_PX, null);
        m.baseY += mapRand(m, GAP_DROP_MIN, GAP_DROP_MAX);
        // 加速期以后: 对岸近处有时藏一个泥坑 —— 跳得太近会落进泥里减速(不算摔), 奖励跳得远。
        if (tier >= 1 && m.rng() < 0.35) m.obstacles.push({ k: 'mud', x: m.x + Math.round(v * 0.35), hit: false });
    };
    switch (beat.id) {
        case 'coins': {
            const len = mapRand(m, 300, 500), x0 = m.x;
            mapEmit(m, len, null);
            for (let i = 0; i < 7; i++) m.coins.push({ x: x0 + len / 2 + (i - 3) * 42, h: 40 });
            offerAnimal(x0 + len - 40);
            break;
        }
        case 'ramp':
        case 'ramp-gap': {
            mapEmit(m, 200, null);
            const boardStart = m.x;
            mapEmit(m, RAMP_LEN, t => -RAMP_H * t * t);
            m.ramps.push({ x: boardStart, len: RAMP_LEN });
            const lip = m.x;
            let gapLip: number | undefined;
            if (beat.id === 'ramp-gap') {
                mapEmit(m, 40, null);
                gapLip = m.x;
                gap(false);
            }
            mapEmit(m, space * (gapLip === undefined ? 1.4 : 1.3), null);
            placeRampCoins(m, lip, gapLip);
            break;
        }
        case 'bump': {
            const H = mapRand(m, 30, 55), L = mapRand(m, 260, 420), x0 = m.x;
            mapEmit(m, L, (t) => -H * Math.pow(Math.sin(Math.PI * t), 2));
            for (let i = -1; i <= 1; i++) m.coins.push({ x: x0 + L / 2 + i * 40, h: 40 });
            const animalX = m.x + 60;
            mapEmit(m, Math.max(120, v * 0.5), null); // 坡顶可能被颠起来, 留落地空间
            offerAnimal(animalX);
            break;
        }
        case 'dip': {
            const H = mapRand(m, 25, 45), L = mapRand(m, 240, 380);
            mapEmit(m, L, (t) => H * Math.pow(Math.sin(Math.PI * t), 2));
            break;
        }
        case 'rock': lead(); obs('rock-small'); safe(); break;
        case 'big-rock': lead(); obs('rock-big'); safe(); break;
        case 'rock-pair': lead(); obs('rock-small'); mapEmit(m, mapRand(m, 70, 100), null); obs('rock-small'); safe(); break;
        case 'triple': lead(); obs('rock-small'); far(); obs('rock-small'); far(); obs('rock-small'); safe(); break;
        case 'gap': lead(); gap(); safe(); break;
        case 'rock-gap': lead(); obs('rock-small'); far(); gap(); safe(); break;
        case 'gap-rock': lead(); gap(); far(); obs('rock-small'); safe(); break;
        case 'gap-gap': lead(); gap(); far(); gap(); safe(); break;
        case 'log': lead(); obs('log'); safe(); break;
        case 'mud':
            lead();
            if (zone.id === 'terraces' && mapSlopeBase(m, m.x) < BASE_SLOPE) {
                placeTerracePools(m, Math.max(SAFE_LANDING_PX, space));
            } else {
                obs('mud');
                safe();
            }
            break;
        case 'vine': lead(); vine(); safe(); break;
        case 'rock-vine': lead(); obs('rock-small'); far(); vine(); safe(); break;
        case 'vine-log': lead(); vine(); far(); obs('log'); safe(); break;
        case 'log-vine-gap': lead(); obs('log'); far(); vine(); far(); gap(); safe(); break;
        case 'boar': lead(); obs('boar'); safe(); break;
        case 'rock-gap-close': lead(); obs('rock-small'); mapEmit(m, 55, null); gap(); safe(); break;
        // 陡降: 坡突然变陡, 冲过坡顶会轻轻飞起来; 后面留落地区。
        case 'steep': { const L = mapRand(m, 300, 480), A = mapRand(m, 0.3, 0.45); mapShape(m, L, A); mapEmit(m, Math.max(120, v * 0.6), null); break; }
        // 缓坡: 坡突然变平, 放一排金币。
        case 'flat': {
            const L = mapRand(m, 260, 420), A = mapRand(m, -0.28, -0.22), x0 = m.x;
            mapShape(m, L, A);
            for (let i = 0; i < 4; i++) m.coins.push({ x: x0 + L / 2 + (i - 1.5) * 45, h: 40 });
            break;
        }
        // 短上坡: 下坡中间冒一小段上坡, 坡顶会被颠起来。
        case 'rise': { const L = mapRand(m, 220, 320), A = mapRand(m, -0.65, -0.5); mapShape(m, L, A); mapEmit(m, Math.max(120, v * 0.6), null); break; }
        // 台阶: 路面突然往下掉一截, 人直接冲出去。
        case 'ledge': mapEmit(m, 120, null); m.baseY += mapRand(m, 25, 45); mapEmit(m, Math.max(160, v * 0.7), null); break;
        // 连续小鼓包。
        case 'rollers': {
            const n = 2 + Math.floor(m.rng() * 2);
            for (let i = 0; i < n; i++) { const H = mapRand(m, 16, 30), L = mapRand(m, 190, 260); mapEmit(m, L, (t) => -H * Math.pow(Math.sin(Math.PI * t), 2)); }
            mapEmit(m, Math.max(120, v * 0.5), null);
            break;
        }
    }
    placeJumpCoins(m, jumps);
}

/** A local replacement between two ordinary beat boundaries. Advance the original
 * generator first so the random stream, the exit elevation and subsequent trail
 * are identical when replaying a route number. The lower path has solid ground. */
function placeBambooBridge(m: GameMap, meters: number): void {
    const start = m.x, speed = targetSpeedForDistance(meters);
    const approachX = start + speed * .72;
    const firstX = approachX + speed * .31, firstEnd = approachX + speed * .99;
    const secondX = firstEnd + speed * .33, secondEnd = firstEnd + speed * 1.05;
    const mudX = secondEnd + speed * .38;
    const reserveEnd = mudX + hazardSpacing(speed) + 80;
    const terrainStart = m.ys.length;
    const obstacles = m.obstacles.length, coins = m.coins.length, gaps = m.gaps.length;
    const animals = m.animals.length, ramps = m.ramps.length;
    while (m.x < reserveEnd) mapAddNaturalBeat(m);
    m.obstacles.length = obstacles; m.coins.length = coins; m.gaps.length = gaps;
    m.animals.length = animals; m.ramps.length = ramps;

    // Blend the two existing road tangents into a continuous clearing. The low
    // earth bank with a softly rounded crest is rideable without pressing jump.
    const fromX = start - MAP_STEP, toX = m.x - MAP_STEP, span = toX - fromX;
    const y0 = m.ys[terrainStart - 1], y1 = m.ys[m.ys.length - 1];
    const entrySlope = mapSlopeBase(m, fromX), exitSlope = mapSlopeBase(m, toX);
    const halfBank = 106;
    for (let i = terrainStart; i < m.ys.length; i++) {
        const x = m.x0 + i * MAP_STEP;
        const t = (x - fromX) / span, u = 1 - t;
        const center = (x - approachX) / halfBank;
        const bank = Math.abs(center) < 1 ? 28 * (.5 + .5 * Math.cos(center * Math.PI)) : 0;
        m.ys[i] = y0 * u*u*(1+2*t) + y1 * t*t*(3-2*t) +
            span * (entrySlope*t*u*u - exitSlope*t*t*u) - bank;
    }
    const deck = (x: number, endX: number): BridgeDeck => ({
        x, endX, y: mapGroundY(m, x) - 146, endY: mapGroundY(m, endX) - 146,
    });
    const first = deck(firstX, firstEnd), second = deck(secondX, secondEnd);
    const vineX = first.x + (first.endX - first.x) * .48;
    m.bridges.push({ approachX, decks: [first, second], vineX, mudX });
    m.obstacles.push({ k: 'vine', x: vineX, hit: false, vineTopY: bridgeDeckY(first, vineX) + 7 },
        { k: 'mud', x: mudX, hit: false });
    // A pair of airborne coins outlines the ordinary motorbike's two takeoffs.
    // Coins near the far end of each deck reward settling the wheels before the next jump.
    m.coins.push({ x: approachX, h: 42 });
    const entryVY = Math.min(0, mapGroundSlope(m, approachX) * speed) - JUMP_VELOCITY;
    placeFlightCoin(m, approachX, speed, entryVY, approachX + speed * .22);
    for (const deck of [first, second]) {
        if (deck === second) {
            const launch = first.endX - speed * .12;
            const vy = Math.min(0, bridgeDeckSlope(first) * speed) - JUMP_VELOCITY;
            placeFlightCoin(m, launch, speed, vy, launch + speed * .29, bridgeDeckY(first, launch));
        }
        for (const t of [.70, .88]) {
            const x = deck.x + (deck.endX - deck.x) * t;
            m.coins.push({ x, h: mapGroundY(m, x) - bridgeDeckY(deck, x) + 35 });
        }
    }
    for (const x of [vineX - 52, vineX, vineX + 52]) m.coins.push({ x, h: 30 });
    const takeoff = mudX - OBSTACLES.mud.hw - 30 - speed * .10;
    placeFlightCoin(m, takeoff, speed, -JUMP_VELOCITY, mudX);
}

function mapAddBeat(m: GameMap): void {
    const meters = (m.x - START_X) / PX_PER_METER;
    const { zone, index, startM } = zoneAt(meters);
    if (zone.id === 'bamboo' && m.lastBridgeZone !== index && meters >= startM + 155) {
        m.lastBridgeZone = index;
        placeBambooBridge(m, meters);
    } else {
        mapAddNaturalBeat(m);
    }
}

/** 保证地图至少生成到 untilX。 */
export function mapEnsure(m: GameMap, untilX: number): void {
    while (m.x < untilX) mapAddBeat(m);
}

/** 回收 behindX 之前很远的地形和物件(不影响随机序列)。 */
export function mapTrim(m: GameMap, behindX: number): void {
    const cut = behindX - 1500;
    const k = Math.floor((cut - m.x0) / MAP_STEP);
    if (k > 200) { m.ys.splice(0, k); m.x0 += k * MAP_STEP; }
    const keep = (o: { x: number }): boolean => o.x > cut;
    m.obstacles = m.obstacles.filter(keep);
    m.coins = m.coins.filter(keep);
    m.animals = m.animals.filter(keep);
    m.ramps = m.ramps.filter((r) => r.x + r.len > cut);
    m.bridges = m.bridges.filter(bridge => bridge.mudX + OBSTACLES.mud.hw >= cut);
    m.gaps = m.gaps.filter((g) => g + GAP_WIDTH_PX > cut);
}

/** 地面高度(世界 y, 向下为正)。断崖里也返回插值, 用 mapGapAt 判断能不能站。 */
export function mapGroundY(m: GameMap, x: number): number {
    const f = (x - m.x0) / MAP_STEP;
    const last = m.ys.length - 1;
    if (f <= 0) return m.ys[0] + f * MAP_STEP * BASE_SLOPE;
    if (f >= last) return m.ys[last] + (f - last) * MAP_STEP * BASE_SLOPE;
    // Catmull-Rom 曲线插值: 坡度连续, 车身不会一节一节抖(原来是折线)。
    const i = Math.floor(f), t = f - i;
    const p0 = m.ys[Math.max(0, i - 1)], p1 = m.ys[i], p2 = m.ys[i + 1], p3 = m.ys[Math.min(last, i + 2)];
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** 地面坡度 dy/dx(下坡为正)。 */
export function mapGroundSlope(m: GameMap, x: number): number {
    return (mapGroundY(m, x + 2) - mapGroundY(m, x - 2)) / 4;
}

/** x 在断崖里就返回断崖起点, 否则 null。 */
export function mapGapAt(m: GameMap, x: number): number | null {
    for (const g of m.gaps) if (x >= g && x < g + GAP_WIDTH_PX) return g;
    return null;
}

// --- 追兵: 巨石 ----------------------------------------------------------------
export class Chaser {
    /** 追兵离玩家的距离(px)。0 = 追上, 游戏结束。 */
    distance: number = CHASER_START_DISTANCE;
    /** 已经摔过一次、还没恢复: 再摔一次就被追上。 */
    warned = false;
    private cleanSec = 999;

    /**
     * big = 摔一跤(石头/倒木/藤蔓/落地没摆正): 第一次 → 警告, 贴近到 CHASER_STRIKE_DISTANCE;
     *       没恢复前第二次 → 追上。
     * 小失误(泥坑 / 护盾挡了一下): 只贴近一点, 永远不会因此被追上。
     */
    stumble(big = false): void {
        this.cleanSec = 0;
        if (big) {
            if (this.warned) {
                this.distance = 0;
                return;
            }
            this.warned = true;
            this.distance = Math.min(this.distance, CHASER_STRIKE_DISTANCE);
            return;
        }
        const floor = this.warned ? 60 : CHASER_STRIKE_DISTANCE;
        this.distance = Math.max(floor, this.distance - CHASER_CLOSE_ON_SLOW);
    }

    /** 每帧更新(按时间): 跑顺 CHASER_RECOVER_DELAY_SEC 秒后开始拉远, 拉满 = 容错恢复。 */
    update(dt: number): void {
        this.cleanSec += dt;
        if (this.cleanSec >= CHASER_RECOVER_DELAY_SEC) {
            this.pushBack(((CHASER_MAX_DISTANCE - CHASER_STRIKE_DISTANCE) / CHASER_RECOVER_FULL_SEC) * dt);
        }
    }

    /** 把追兵推远(翻跟头奖励也用这个)。推满就恢复容错。 */
    pushBack(px: number): void {
        this.distance = Math.min(CHASER_MAX_DISTANCE, this.distance + px);
        if (this.distance >= CHASER_MAX_DISTANCE) this.warned = false;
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
export type DailyId = 'coins' | 'distance' | 'flips' | 'perfect' | 'gaps' | AnimalId;
export interface DailyGoal { id: DailyId; key: string; target: number; reward: number }
export interface DailySave { day: string; progress: Partial<Record<DailyId, number>>; claimed: DailyId[] }

function goal(id: DailyId, target: number, reward: number): DailyGoal {
    return { id, key: 'dailyTasks.' + id, target, reward };
}

// One route, one riding skill and one companion keep the three objectives distinct.
const dailyPools = [
    [goal('distance', 300, 25), goal('coins', 35, 20)],
    [goal('flips', 2, 30), goal('perfect', 2, 35), goal('gaps', 3, 30)],
    [goal('cat', 1, 20), goal('dog', 1, 20), goal('eagle', 1, 25), goal('elephant', 1, 25)],
];

export function dailySelection(day: string): DailyGoal[] {
    const rng = mulberry32(Number(day.replace(/-/g, '')));
    return dailyPools.map(pool => pool[Math.floor(rng() * pool.length)]);
}

export function restoreDaily(day: string, raw: unknown): DailySave {
    const state: DailySave = { day, progress: {}, claimed: [] };
    if (!raw || typeof raw !== 'object') return state;
    const record = raw as Partial<DailySave>;
    if (record.day !== day) return state;
    for (const {id, target} of dailySelection(day)) {
        const value = record.progress?.[id];
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
            state.progress[id] = Math.min(target, Math.floor(value));
        }
        if (Array.isArray(record.claimed) && record.claimed.includes(id)) {
            state.claimed.push(id);
            state.progress[id] = target;
        }
    }
    return state;
}

/** Reduce one frame of real simulation feedback. Distance and flips use the best single run. */
export function advanceDaily(state: DailySave, goals: DailyGoal[], events: readonly SimEvent[], meters: number, flips: number): DailySave {
    let next = state;
    for (const {id, target} of goals) {
        const old = state.progress[id] || 0;
        if (old >= target) continue;
        let value = old;
        if (id === 'distance') value = Math.max(old, Math.floor(meters));
        else if (id === 'flips') value = Math.max(old, flips);
        else for (const event of events) {
            if ((id === 'coins' && event.type === 'coin') ||
                (id === 'perfect' && event.type === 'flip' && event.perfect) ||
                (id === 'gaps' && event.type === 'gap-clear') ||
                (event.type === 'mount' && id === event.animal)) value++;
        }
        if (value <= old) continue;
        if (next === state) next = {...state, progress: {...state.progress}};
        next.progress[id] = Math.min(target, value);
    }
    return next;
}

export interface Wallet {
    dailyChallenges?: DailySave;
    /** Total daily challenge coins already included in this balance, including coins since spent. */
    dailyRewardTotal?: number;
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

/** Read known fields independently so one damaged inventory list does not cost the player their coins. */
export function restoreWallet(value: unknown): Wallet {
    const wallet = newWallet();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return wallet;
    const saved = value as Record<string, unknown>;
    const coins = typeof saved.coins === 'string' && /^\d+$/.test(saved.coins) ? Number(saved.coins) : saved.coins;
    if (typeof coins === 'number' && Number.isSafeInteger(coins) && coins >= 0) wallet.coins = coins;
    if (typeof saved.lastLoginDay === 'string') wallet.lastLoginDay = saved.lastLoginDay;

    const dailyRewardTotal = saved.dailyRewardTotal;
    if (typeof dailyRewardTotal === 'number' && Number.isSafeInteger(dailyRewardTotal) && dailyRewardTotal > 0) wallet.dailyRewardTotal = dailyRewardTotal;
    const daily = saved.dailyChallenges as Partial<DailySave> | null;
    if (daily && typeof daily.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(daily.day)) {
        wallet.dailyChallenges = restoreDaily(daily.day, daily);
    }

    const bikeList = Array.isArray(saved.ownedBikes) ? saved.ownedBikes : [saved.equippedBike];
    for (const bike of BIKES) if (bike.id !== 'starter' && bikeList.includes(bike.id)) wallet.ownedBikes.push(bike.id);
    wallet.equippedBike = wallet.ownedBikes.find(id => id === saved.equippedBike) ?? 'starter';

    const worn = saved.equippedCosmetics && typeof saved.equippedCosmetics === 'object'
        ? saved.equippedCosmetics as Record<string, unknown> : {};
    const clothes = Array.isArray(saved.ownedCosmetics) ? saved.ownedCosmetics : Object.values(worn);
    for (const item of COSMETICS) {
        if (!clothes.includes(item.id)) continue;
        wallet.ownedCosmetics.push(item.id);
        if (worn[item.target] === item.id) wallet.equippedCosmetics[item.target] = item.id;
    }
    return wallet;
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
/** 本地日期 YYYY-MM-DD(泰国 UTC+7 本地午夜刷新, 不用 UTC)。 */
export function todayString(date = new Date()): string {
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${m}-${d}`;
}

// --- 翻跟头落地判定 ------------------------------------------------------------
export type FlipLanding = { result: 'none' } | { result: 'clean'; flips: number } | { result: 'crash' };

/**
 * 落地时按累计旋转角度判定:
 *  - 没翻: none
 *  - 离摆正超过 safeDeg: crash(摔一跤, 追兵贴近, 不致死)
 *  - 否则: clean, flips = 转满的圈数(每圈 +1 金币)
 */
export function judgeFlipLanding(totalDeg: number, safeDeg: number): FlipLanding {
    if (totalDeg <= 0) return { result: 'none' };
    const rem = totalDeg % 360;
    if (rem > safeDeg && rem < 360 - safeDeg) return { result: 'crash' };
    const flips = Math.round(totalDeg / 360);
    return flips >= 1 ? { result: 'clean', flips } : { result: 'none' };
}
