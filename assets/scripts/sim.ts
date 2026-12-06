// ============================================================================
// sim.ts — 整局游戏的纯逻辑模拟(不依赖 Cocos / DOM)。
// 浏览器原型(prototype/sim.js 是它打包出来的)和 Cocos 工程用的是同一份代码,
// 各自只负责: 画面 + 输入 + 声音 + 界面。规则改这里, 两边一起变。
//
// 坐标: 世界坐标 (x, y), y 向下(下坡 = x 越大 y 越大)。Cocos 画的时候 y 取反。
// 每帧: sim.step(dt) 返回本帧发生的事件(跳、落地、捡金币、摔跤…), 画面层据此放特效/声音/提示。
// ============================================================================

import { boarIsCharging, boarStep, boarXAfter, type BoarStep } from './boarGait';
import {
    BIKES,
    COYOTE_SEC,
    FLIP_CLEAN_BONUS_COINS,
    FLIP_DEG_PER_SEC,
    FLIP_HOLD_SEC,
    FLIP_SAFE_DEG,
    GAP_WIDTH_PX,
    GRAVITY,
    HITBOX_SCALE,
    JUMP_BUFFER_SEC,
    JUMP_VELOCITY,
    PX_PER_METER,
    REVIVE_GRACE_SEC,
    REVIVES_PER_RUN,
    START_X,
    TRIP_SLOW_FACTOR,
    TRIP_SLOW_SEC,
    speedForDistance,
    targetSpeedForDistance,
    type AnimalId,
    type BikeDef,
    type BikeId,
} from './config';
import {
    Chaser,
    ZONES,
    zoneAt,
    type ZoneDef,
    MUD_SLOW_FACTOR,
    MUD_SLOW_SEC,
    OBSTACLES,
    createMap,
    bridgeDeckSlope,
    bridgeDeckY,
    mapBridgeDeckAt,
    judgeFlipLanding,
    mapEnsure,
    mapGapAt,
    mapGroundSlope,
    mapGroundY,
    mapTrim,
    obstacleContact,
    type BridgeDeck,
    type GameMap,
    type MapObstacle,
    type ObstacleKind,
} from './core';
import { canDoubleJump, dismount, emptyMount, factorsForMount, isFlying, mountAnimal, onHitObstacle, type MountState } from './Animals';

export { START_X };
/** 老鹰飞行高度(离地, px)。 */
export const EAGLE_FLY_HEIGHT = 170;
/** 掉进断崖多深算结束(px)。 */
export const FALL_DEATH_DEPTH = 240;
/** 物理固定步长(秒)。 */
export const SIM_STEP = 1 / 120;
/** 翻跟头落地离摆正不到这么多度 = 完美落地(+1 金币)。 */
export const PERFECT_DEG = 12;
/** 大象离断崖多近自动下马(px)。 */
export const ELEPHANT_GAP_DISMOUNT_PX = 220;

/** Follow the ground with the same approach rate used by a powered eagle. */
export function eagleRideY(y: number, ground: number, time: number, dt: number): number {
    const target = ground - EAGLE_FLY_HEIGHT + Math.sin(time * 3) * 8;
    return y + (target - y) * Math.min(1, dt * 6);
}

/** A one-way board catches wheels only where their flight crosses its finite top.
 * Checking the height at the leading edge also keeps a short jump from snapping up the side. */
export function landingBridgeDeck(map: GameMap | undefined, fromX: number, fromY: number, x: number, y: number): BridgeDeck | undefined {
    if (!map?.bridges?.length) return;
    const deck = mapBridgeDeckAt(map, x);
    if (!deck || y < bridgeDeckY(deck, x)) return;
    const start = Math.max(fromX, deck.x);
    const entryY = start === fromX ? fromY : fromY + (y - fromY) * (start - fromX) / (x - fromX);
    return entryY <= bridgeDeckY(deck, start) ? deck : undefined;
}

export function advanceFlipAngle(angle: number, turning: boolean, dt: number): number {
    if (turning) return angle + FLIP_DEG_PER_SEC * dt;
    if (angle % 360 <= FLIP_SAFE_DEG) return angle;
    return Math.min(Math.ceil(angle / 360) * 360, angle + FLIP_DEG_PER_SEC * dt);
}

/** Route numbers printed on the finish card are unsigned 32-bit decimals. */
export function parseRouteSeed(value: string | null): number | undefined {
    if (value === null || !/^\d+$/.test(value)) return undefined;
    const seed = Number(value);
    return seed <= 0xffffffff ? seed : undefined;
}
export type CrashReason = 'rock' | 'log' | 'vine' | 'boar' | 'flip' | 'elephant';
export type DeathCause = 'gap' | 'obstacle' | 'chaser';

export type SimEvent =
    | BoarStep
    | { type: 'jump'; x: number; y: number; double: boolean }
    /** impact = 落地时往下的速度(px/s), 越大落得越狠。 */
    | { type: 'land'; x: number; y: number; impact: number }
    /** perfect = 落地角度几乎正好摆正(多给 1 金币)。 */
    | { type: 'flip'; x: number; y: number; flips: number; coins: number; perfect: boolean }
    | { type: 'zone'; zone: ZoneDef }
    /** 摔一跤。warning = 这是第一次(巨石追近, 再摔就被追上)。 */
    | { type: 'crash'; x: number; y: number; reason: CrashReason; warning: boolean }
    | { type: 'blocked'; x: number; y: number; by: 'dog' | 'shield' | 'elephant'; kind: ObstacleKind }
    | { type: 'shatter'; x: number; y: number; kind: ObstacleKind }
    | { type: 'mud'; x: number; y: number; slowed: boolean }
    | { type: 'gap-clear' }
    | { type: 'coin'; x: number; y: number }
    | { type: 'mount'; animal: AnimalId }
    | { type: 'perch'; animal: 'eagle' }
    | { type: 'dismount'; animal: AnimalId; reason: 'time' | 'gap' | 'hit' }
    | { type: 'recovered' }
    | { type: 'die'; cause: DeathCause }
    | { type: 'revive' };

export interface SimOptions {
    seed: number;
    bikeId?: BikeId;
}

export class GameSim {
    readonly seed: number;
    readonly bike: BikeDef;
    map: GameMap;
    state: 'running' | 'dead' = 'running';
    dieCause: DeathCause | null = null;
    lastCrash: CrashReason | null = null;

    // 进度
    distanceM = 0;
    runCoins = 0;
    revivesUsed = 0;
    time = 0;
    /** 当前水平速度(px/s): 平滑地追目标速度, 不会突变。 */
    speedNow = 0;
    /** 当前区域下标(进入新区域时发 'zone' 事件)。 */
    zoneIndex = 0;

    // 玩家(世界坐标, 脚底)
    x = START_X;
    y = 0;
    vy = 0;
    grounded = true;
    /** Upper board currently supporting the wheels; groundY always describes the lower trail. */
    bridgeDeck?: BridgeDeck;
    /** 掉进断崖中。 */
    falling = false;
    fallFromY = 0;
    /** 这次离地是不是自己跳的(不是被地形颠起来的)。 */
    jumped = false;
    airT = 0;
    jumpBufT = 0;

    // 输入 / 翻跟头
    holding = false;
    holdT = 0;
    /** 本次腾空累计旋转角度(度)。 */
    flipAngle = 0;

    // 坐骑 / 护盾 / 追兵
    mount: MountState = emptyMount();
    shield: boolean;
    chaser = new Chaser();

    // 计时
    stumbleT = 0;
    mudT = 0;
    graceT = 0;

    private jumpFromX: number | null = null;
    private events: SimEvent[] = [];
    private stepRemainder = 0;
    private nextZoneX = START_X + ZONES[0].lengthM * PX_PER_METER;

    constructor(opts: SimOptions) {
        this.seed = opts.seed >>> 0;
        this.bike = BIKES.find((b) => b.id === opts.bikeId) ?? BIKES[0];
        this.shield = this.bike.startShield;
        this.map = createMap(this.seed);
        this.ensureMap();
        this.speedNow = targetSpeedForDistance(0);
        this.resetPose();
    }

    // ---------------------------------------------------------------- 查询
    groundY(x: number): number {
        return mapGroundY(this.map, x);
    }
    groundSlope(x: number): number {
        return mapGroundSlope(this.map, x);
    }
    gapAt(x: number): number | null {
        return mapGapAt(this.map, x);
    }
    isGapAt(x: number): boolean {
        return mapGapAt(this.map, x) !== null;
    }
    get canFlip(): boolean {
        return !this.flying && !this.ridingElephant;
    }
    get flying(): boolean {
        return isFlying(this.mount);
    }
    get ridingElephant(): boolean {
        return this.hasAnimal('elephant');
    }
    get eagleOnShoulder(): boolean {
        return this.hasAnimal('eagle') && !this.flying && (this.ridingElephant || this.hasAnimal('dog'));
    }
    hasAnimal(id: AnimalId): boolean {
        return this.mount.animals.includes(id);
    }
    canPickAnimal(id: AnimalId): boolean {
        return this.state === 'running' && !this.falling && !this.flying && !this.hasAnimal(id);
    }
    /** 本帧尚未积分的秒数，供画面细分移动。坠落或结束时为零，复活时重置。 */
    get renderAheadSec(): number {
        return this.state === 'running' && !this.falling ? this.stepRemainder : 0;
    }

    // ---------------------------------------------------------------- 输入
    /** 按下: 跳(地上 / 刚被颠起 / 猫二段跳), 否则先记着落地就跳; 一直按住 = 翻跟头。 */
    press(): void {
        if (this.state !== 'running' || this.holding) return;
        this.holding = true;
        this.holdT = 0;
        this.jump();
    }

    release(): void {
        this.holding = false;
    }

    jump(): void {
        if (this.state !== 'running' || this.falling || this.flying) return;
        const jv = JUMP_VELOCITY * factorsForMount(this.mount).jump * (1 + this.bike.jumpBonus);
        const coyote = !this.grounded && !this.jumped && this.airT < COYOTE_SEC;
        if (this.grounded || coyote) {
            this.jumpFromX = this.x;
            this.bridgeDeck = undefined;
            // 在跳台上坡段起跳: 保留往上的速度, 跳得更高。
            this.vy = Math.min(0, this.vy) - jv;
            this.grounded = false;
            this.jumped = true;
            this.jumpBufT = 0;
            this.emit({ type: 'jump', x: this.x, y: this.y, double: false });
        } else if (canDoubleJump(this.mount)) {
            this.mount.doubleJumpUsed = true;
            this.vy = -jv;
            this.emit({ type: 'jump', x: this.x, y: this.y, double: true });
        } else {
            this.jumpBufT = JUMP_BUFFER_SEC;
        }
    }

    // ---------------------------------------------------------------- 主循环
    /** 推进 dt 秒。内部按固定小步长(1/120 秒)算, 帧率波动不影响手感。返回这段时间里的事件。 */
    step(dt: number): SimEvent[] {
        // 注意: 不在这里清空事件 —— press() 在两帧之间产生的"起跳"事件要留到这一帧一起交出去。
        if (dt > 0) {
            const elapsed = this.stepRemainder + Math.min(dt, 0.1);
            const ticks = Math.floor(elapsed / SIM_STEP + 1e-9);
            this.stepRemainder = Math.max(0, elapsed - ticks * SIM_STEP);
            for (let i = 0; i < ticks; i++) this.tick(SIM_STEP);
        }
        const out = this.events;
        this.events = [];
        return out;
    }

    private tick(dt: number): void {
        this.time += dt;
        if (this.state === 'dead') {
            if (this.dieCause === 'gap') {
                this.vy += GRAVITY * dt;
                this.y += this.vy * dt;
            }
            return;
        }

        this.stumbleT = Math.max(0, this.stumbleT - dt);
        this.mudT = Math.max(0, this.mudT - dt);
        this.graceT = Math.max(0, this.graceT - dt);
        this.jumpBufT = Math.max(0, this.jumpBufT - dt);
        if (this.holding) this.holdT += dt;
        if (!this.grounded) this.airT += dt;

        // 目标速度只由距离决定(分段倍率, 段前平滑过渡); 大象更慢; 绊一下 / 泥坑短暂减速。
        // 实际速度平滑地追目标(减速快、加速稍慢), 画面不会猛顿; 掉崖时停住横向往下掉。
        let target = targetSpeedForDistance(this.distanceM) * factorsForMount(this.mount).speed;
        if (this.stumbleT > 0) target *= TRIP_SLOW_FACTOR;
        if (this.mudT > 0) target *= MUD_SLOW_FACTOR;
        const rate = target < this.speedNow ? 9 : 3;
        this.speedNow += (target - this.speedNow) * Math.min(1, dt * rate);
        const speed = this.falling ? 0 : this.speedNow;
        this.distanceM += (speed * dt) / PX_PER_METER;
        const fromX = this.x;
        this.x += speed * dt;
        if (!this.falling) {
            const wasWarned = this.chaser.warned;
            this.chaser.update(dt);
            if (wasWarned && !this.chaser.warned) this.emit({ type: 'recovered' });
        }
        this.ensureMap();
        if (this.x >= this.nextZoneX) {
            const { zone, index, startM } = zoneAt((this.x - START_X) / PX_PER_METER);
            this.nextZoneX = START_X + (startM + zone.lengthM) * PX_PER_METER;
            this.zoneIndex = index % ZONES.length;
            this.emit({ type: 'zone', zone });
        }
        // 野猪: 玩家靠近就朝玩家冲(过了玩家就停)。
        for (const o of this.map.obstacles) {
            if (o.k === 'boar' && !o.hit && boarIsCharging(o.x, this.x)) {
                const previous = o.x;
                o.x = boarXAfter(o.x, dt);
                const contact = boarStep(this, previous, o.x);
                if (contact) this.emit(contact);
            }
        }

        const x = this.x;
        const gy = this.groundY(x);

        // 大象不敢跳断崖: 快到断崖时自动下马。
        if (this.ridingElephant) {
            for (const g of this.map.gaps) {
                if (g - x > 0 && g - x < ELEPHANT_GAP_DISMOUNT_PX) { this.releaseAnimals(dismount(this.mount, 'elephant'), 'gap'); break; }
            }
        }
        // 老鹰飞行计时。到点时若前方有危险，继续飞到安全处再放人。
        if (this.flying) {
            this.mount.timeLeftSec -= dt;
            if (this.mount.timeLeftSec <= 0) {
                if (this.eagleMustKeepFlying(speed)) {
                    this.mount.timeLeftSec = 0.01;
                } else {
                    this.mount.timeLeftSec = 0;
                    this.grounded = false;
                    this.vy = 0;
                    this.emit({ type: 'perch', animal: 'eagle' });
                }
            }
        }

        if (this.flying) {
            // 老鹰飞: 贴着地形上方平滑飞。
            this.bridgeDeck = undefined;
            this.y = eagleRideY(this.y, gy, this.time, dt);
            this.vy = 0;
            this.grounded = false;
            this.flipAngle = 0;
        } else if (this.grounded) {
            if (this.bridgeDeck && (x < this.bridgeDeck.x || x > this.bridgeDeck.endX)) this.bridgeDeck = undefined;
            const surface = this.bridgeDeck ? bridgeDeckY(this.bridgeDeck, x) : gy;
            if (!this.bridgeDeck && this.isGapAt(x)) {
                this.grounded = false;
                this.falling = true;
                this.fallFromY = gy;
                this.vy = Math.max(0, this.vy);
            } else {
                // 贴地跑: 地面掉得比重力还快(冲出跳台 / 坡顶 / 台阶)就自然腾空。
                const free = this.y + (this.vy + GRAVITY * dt) * dt;
                if (free < surface - 2) {
                    this.grounded = false;
                    this.vy += GRAVITY * dt;
                    this.y = free;
                } else {
                    this.vy = (surface - this.y) / dt;
                    this.y = surface;
                }
            }
        } else {
            const fromY = this.y;
            this.vy += GRAVITY * dt;
            this.y += this.vy * dt;
            // 翻跟头: 空中按住就转; 松手时已接近摆正就停, 否则把这圈转完。
            if (this.canFlip && !this.falling) {
                this.flipAngle = advanceFlipAngle(this.flipAngle, this.holding && this.holdT >= FLIP_HOLD_SEC, dt);
            }
            const deck = this.falling ? undefined : landingBridgeDeck(this.map, fromX, fromY, x, this.y);
            if (!this.falling && (deck || this.y >= gy)) {
                const g = deck ? null : this.gapAt(x);
                if (g !== null) {
                    this.falling = true; // 没跳过去: 继续往断崖里掉
                    this.fallFromY = this.groundY(g);
                } else {
                    this.bridgeDeck = deck;
                    this.land(deck ? bridgeDeckY(deck, x) : gy);
                    if (this.jumpBufT > 0 && this.state === 'running') {
                        this.jump(); // 落地前按的跳: 落地就跳
                        this.holdT = 0;
                    }
                }
            }
        }
        if (this.state !== 'running') return;
        if (this.falling && this.y > this.fallFromY + FALL_DEATH_DEPTH) { this.die('gap'); return; }
        if (this.chaser.caught) { this.die('chaser'); return; }

        this.collide();
    }

    /** 复活(看完广告): 掉崖的放到对岸, 追兵重置, 给一小段无敌。 */
    revive(): boolean {
        if (this.state !== 'dead' || this.revivesUsed >= REVIVES_PER_RUN) return false;
        this.revivesUsed += 1;
        const g = this.gapAt(this.x);
        if (g !== null) this.x = g + GAP_WIDTH_PX + 40;
        this.resetPose();
        this.mount = emptyMount();
        this.chaser = new Chaser();
        this.graceT = REVIVE_GRACE_SEC;
        this.state = 'running';
        this.dieCause = null;
        this.lastCrash = null;
        this.emit({ type: 'revive' });
        return true;
    }

    get canRevive(): boolean {
        return this.state === 'dead' && this.revivesUsed < REVIVES_PER_RUN;
    }

    // ---------------------------------------------------------------- 内部
    private emit(e: SimEvent): void {
        this.events.push(e);
    }

    private ensureMap(): void {
        const ahead = this.x + 2200;
        if (this.map.x >= ahead) return;
        mapEnsure(this.map, ahead);
        mapTrim(this.map, this.x - 800);
    }

    private resetPose(): void {
        this.stepRemainder = 0;
        this.bridgeDeck = undefined;
        this.jumpFromX = null;
        this.y = this.groundY(this.x);
        this.vy = this.groundSlope(this.x) * (this.speedNow || targetSpeedForDistance(this.distanceM));
        this.grounded = true;
        this.falling = false;
        this.holding = false;
        this.holdT = 0;
        this.flipAngle = 0;
        this.stumbleT = 0;
        this.mudT = 0;
        this.jumped = false;
        this.airT = 0;
        this.jumpBufT = 0;
    }

    private releaseAnimals(remaining: MountState, reason: 'gap' | 'hit'): void {
        const previous = this.mount;
        this.mount = remaining;
        for (const animal of previous.animals) {
            if (!this.hasAnimal(animal)) this.emit({ type: 'dismount', animal, reason });
        }
    }

    private pickAnimal(id: AnimalId): void {
        const firstAnimal = this.mount.animals.length === 0;
        this.mount = mountAnimal(this.mount, id);
        if (this.flying) this.jumpFromX = null;
        if (firstAnimal || id === 'elephant' || this.flying) this.flipAngle = 0;
        this.emit({ type: 'mount', animal: id });
    }

    /** 老鹰放人后要下落 + 落地反应, 这段距离里有断崖或障碍就先不放。 */
    private eagleMustKeepFlying(speed: number): boolean {
        const ahead = speed * 0.9 + 60;
        const x = this.x;
        for (const g of this.map.gaps) if (g + GAP_WIDTH_PX > x - 20 && g < x + ahead) return true;
        for (const o of this.map.obstacles) if (!o.hit && o.x > x - 60 && o.x < x + ahead) return true; // 身后 60px 也算(还在碰撞范围里)
        return false;
    }

    private land(gy: number): void {
        const slope = this.bridgeDeck ? bridgeDeckSlope(this.bridgeDeck) : this.groundSlope(this.x);
        const impact = Math.max(0, this.vy - slope * this.speedNow);
        this.y = gy;
        // 落地后竖直速度 = 顺着坡的速度(设 0 的话下一帧地面"掉下去", 会误判成腾空、一路弹跳)。
        this.vy = slope * this.speedNow;
        this.grounded = true;
        this.mount.doubleJumpUsed = false;
        this.jumped = false;
        this.airT = 0;
        this.emit({ type: 'land', x: this.x, y: gy, impact });
        const flipDeg = this.flipAngle;
        const landing = judgeFlipLanding(flipDeg, FLIP_SAFE_DEG);
        this.flipAngle = 0;
        if (this.jumpFromX !== null && landing.result !== 'crash') {
            for (const lip of this.map.gaps) {
                if (this.jumpFromX <= lip && this.x >= lip + GAP_WIDTH_PX) this.emit({type: 'gap-clear'});
            }
        }
        this.jumpFromX = null;
        if (landing.result === 'crash') {
            this.crash('flip');
        } else if (landing.result === 'clean') {
            const rem = flipDeg % 360;
            const perfect = rem <= PERFECT_DEG || rem >= 360 - PERFECT_DEG;
            const coins = landing.flips * FLIP_CLEAN_BONUS_COINS + (perfect ? 1 : 0);
            this.runCoins += coins;
            this.chaser.pushBack(20 * landing.flips + (perfect ? 20 : 0));
            this.emit({ type: 'flip', x: this.x, y: gy, flips: landing.flips, coins, perfect });
        }
    }

    /** 摔一跤: 第一次 = 警告(巨石追近), 没恢复前第二次 = 被追上。 */
    private crash(reason: CrashReason): void {
        this.lastCrash = reason;
        const wasWarned = this.chaser.warned;
        this.chaser.stumble(true);
        this.stumbleT = TRIP_SLOW_SEC;
        this.flipAngle = 0;
        this.emit({ type: 'crash', x: this.x, y: this.y, reason, warning: !wasWarned });
    }

    private die(cause: DeathCause): void {
        if (this.state !== 'running') return;
        this.state = 'dead';
        this.dieCause = cause;
        this.holding = false;
        this.emit({ type: 'die', cause });
    }

    private hitObstacle(o: MapObstacle): void {
        const oy = this.groundY(o.x);
        const shatter = (): void => { o.hit = true; this.emit({ type: 'shatter', x: o.x, y: oy, kind: o.k }); };
        const res = onHitObstacle(this.mount, o.k, this.shield);
        if (res.result === 'blocked') {
            shatter();
            if (res.by === 'shield') this.shield = false;
            if (res.by !== 'elephant') this.chaser.stumble(false);
            this.emit({ type: 'blocked', x: this.x, y: this.y, by: res.by, kind: o.k });
            this.releaseAnimals(res.state, 'hit');
            return;
        }
        if (res.result === 'dismount') {
            shatter();
            this.releaseAnimals(res.state, 'hit');
            this.crash('elephant');
            return;
        }
        this.releaseAnimals(res.state, 'hit');
        if (res.result === 'dead') { this.die('obstacle'); return; }
        shatter();
        this.crash(o.k === 'log' ? 'log' : o.k === 'vine' ? 'vine' : o.k === 'boar' ? 'boar' : 'rock');
    }

    private collide(): void {
        const x = this.x;
        const halfW = 26 * HITBOX_SCALE;
        const m = this.map;
        if (!this.flying && this.graceT <= 0 && !this.falling) {
            for (const o of m.obstacles) {
                if (o.hit) continue;
                if (Math.abs(o.x - x) >= OBSTACLES[o.k].hw + halfW) continue;
                if (o.vineTopY !== undefined) {
                    const deck = mapBridgeDeckAt(m, o.x);
                    const top = o.vineTopY + (deck ? (x - o.x) * bridgeDeckSlope(deck) : 0);
                    if (this.y <= top) continue;
                }
                const c = obstacleContact(o.k, this.groundY(o.x) - this.y, this.grounded && !this.bridgeDeck);
                if (c === 'mud') {
                    o.hit = true;
                    const slowed = !this.ridingElephant;
                    if (slowed) { this.mudT = MUD_SLOW_SEC; this.chaser.stumble(false); }
                    this.emit({ type: 'mud', x: o.x, y: this.groundY(o.x), slowed });
                } else if (c === 'hit') {
                    this.hitObstacle(o);
                    if (this.state !== 'running') return;
                }
            }
        }
        const magnet = this.bike.magnetRadius;
        const reach = Math.max(30, magnet);
        for (const c of m.coins) {
            const dx = c.x - x;
            if (c.taken || Math.abs(dx) >= reach) continue;
            const cy = this.groundY(c.x) - c.h;
            const dy = cy - (this.y - 35);
            if ((Math.abs(dx) < 30 && Math.abs(dy) < 50) || (magnet > 0 && Math.abs(dx) < magnet && Math.abs(dy) < magnet)) {
                c.taken = true;
                this.runCoins += 1;
                this.emit({ type: 'coin', x: c.x, y: cy });
            }
        }
        for (const a of m.animals) {
            if (a.taken || Math.abs(a.x - x) >= 40 || !this.canPickAnimal(a.k)) continue;
            if (this.groundY(a.x) - this.y < 60) {
                a.taken = true;
                this.pickAnimal(a.k);
                break;
            }
        }
    }
}
