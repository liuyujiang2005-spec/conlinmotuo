// Cocos 根据 GameSim 的赛道和骑乘状态绘制场景。手绘贴图、角色骨架和动作与浏览器原型共用。
// SpritePainter 放置贴图，Pen 将地形与特效转换到同一套屏幕坐标。
import { Color, Graphics, Label, Mask, Node, UITransform } from 'cc';
import { Pen, PenArt } from './Pen';
import { boarCycle, boarIsCharging, boarXAfter, BoarDust } from './boarGait';
import { SpritePainter } from './SpritePainter';
import { CAMERA_GROUND_Y, RIDE_ZOOM, impactOffset, updateRideCamera } from './rideCamera';
import { advanceStone, drawChasingStone, stoneContact, stoneInView, STONE_RADIUS } from './rollingStone';
import { bikeGeometry, HOP_SECONDS, PLAYER_ART_SCALE, emissionPoint, landingLoad, rideFrame, rideRenderY, presentedRideFrame, beginPickupRotation, type RideRotation, ridePoint, type PickupOrigin, type Boarding } from './ridePose';
import { drawRoadsideAnimal, drawRideActors, drawRideGroundShadow, drawLeavingCompanion, drawRideShield, startActorBoarding, startEaglePerch, leavingAnimal, stepLeavingAnimal, strideAdvance, type LeavingAnimal, type ActorMotion } from './actorStage';
import { ART_PARTS } from './artParts';
import { drawCutbank } from './trailStrata';
import { drawBambooBridges, drawBridgeVines } from './bambooBridge';
import { drawTrailRamp } from './trailRamp';
import { drawCliffWarning, drawWaysideShade, drawRecordPennant, drawZoneGate, waysideFoot, drawDistantPeaks, drawRavineDepth, drawRavineLips, earthGlaze, drawTrailEdge, drawTrailFireflies, drawTrailWind, drawValleySlope, drawValleyWater, drawValleyBirds, drawVineTrunk, drawVergeLeaves, drawValleyDetails, lightValley, paintValleyPanorama, visitEarthTiles, visitLandmarks, visitSediment, visitTrailMaterial, visitHangingVines, obstacleNightShade, waysideBase, waysidePlant, waysideSway } from './scenery';
import { t, zoneName } from './i18n';
import { ELEPHANT_STRIDE, rigBike, rigBoar, rigRider } from './rig';
import { drawCoinArt, drawBike as artBike, drawBoar as artBoar, drawRider as artRider, type RiderPose } from './art';
import {
    MAP_STEP,
    OBSTACLES,
    VINE_CLEARANCE,
    animalById,
    mapGroundY,
    zoneAt,
    type GameMap,
    type ObstacleKind,
    type ZoneId,
} from './core';
import { START_X } from './sim';
import { RutSplash, drawTrailFragment, dustyContact, rideContactDust, rollingDust, impactFragments, landFragment, turnFragment, tyreGrit, type TrailMaterial } from './trailDebris';
import { GAP_WIDTH_PX, PX_PER_METER, type AnimalId } from './config';
import type { GameSim, SimEvent } from './sim';

export const PLAYER_SCREEN_X = 210;
export const CAM_GROUND_Y = CAMERA_GROUND_Y;
export const BASE_ZOOM = RIDE_ZOOM;
const eagleFlightSec = animalById('eagle').durationSec;


interface Particle {
    kind: 'dust' | 'spark' | 'debris'; material?: TrailMaterial; variant?: number;
    x: number; y: number; vx: number; vy: number; grav: number;
    life: number; max: number; r: number; color: string; rot: number; vr: number;
}
interface Floater { x: number; y: number; text: string; color: string; life: number }

/** 背景装饰 / 障碍物用哪张画好的图(跟浏览器原型同一套)。 */
const OB_ART: Partial<Record<ObstacleKind, string>> = { 'rock-small': 'ob-rock-small', 'rock-big': 'ob-rock-big', log: 'ob-log', mud: 'ob-mud', vine: 'ob-vine-canopy' };
const OB_ART_TEMPLE: Partial<Record<ObstacleKind, string>> = { 'rock-small': 'ob-block', 'rock-big': 'ob-pillar' };

/** 每个区域的配色(跟浏览器原型同一套)。 */
interface Palette { sky: string[]; far: string; near: string; tree: string; trunk: string; dirt: string; dirtLight: string; grassDark: string; grass: string }
const ZONE_PAL: Record<ZoneId, Palette> = {
    jungle: { sky: ['#4fb9ec', '#7ccbea', '#b4e6e2', '#e4f5c8'], far: '#9ccfb8', near: '#6fb18a', tree: '#86bf95', trunk: '#8fa884', dirt: '#82583c', dirtLight: '#ac7953', grassDark: '#445b3a', grass: '#718b48' },
    bamboo: { sky: ['#6fc0d6', '#9fd6d3', '#c8ead0', '#eef7d6'], far: '#a9d3b0', near: '#7fbf86', tree: '#9fd08a', trunk: '#a8c98a', dirt: '#765335', dirtLight: '#a07c4b', grassDark: '#53633a', grass: '#8a9a53' },
    terraces: { sky: ['#62bdf0', '#90d3f0', '#bfe9f0', '#f3f7d2'], far: '#b7d9a0', near: '#9cc874', tree: '#9ccf7a', trunk: '#9aaa7a', dirt: '#886444', dirtLight: '#b68e5e', grassDark: '#646936', grass: '#9ca747' },
    temple: { sky: ['#e9a46a', '#efbd85', '#f4d6a0', '#f9ecc9'], far: '#c9b48e', near: '#a99a72', tree: '#9fb886', trunk: '#a49a7c', dirt: '#82624e', dirtLight: '#b18b69', grassDark: '#5d6240', grass: '#8b995d' },
    river: { sky: ['#4eb0e0', '#7bc6e8', '#a8dcef', '#d8f1ef'], far: '#8cc2c4', near: '#5fa58f', tree: '#6fae8a', trunk: '#7f9a80', dirt: '#6c5140', dirtLight: '#a58165', grassDark: '#3e624b', grass: '#719752' },
};
function mixHex(a: string, b: string, t: number): string {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const p = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    let out = '#';
    for (let i = 0; i < 3; i++) out += Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0');
    return out;
}
/** 时间: 跟着距离走, 每 6000 米循环一次(白天 → 黄昏 → 夜晚 → 黎明), 和网页原型同一套。 */
export function timeOfDay(d: number): { dusk: number; night: number } {
    const p = (((d % 6000) + 6000) % 6000) / 6000;
    const ramp = (a: number, b: number): number => Math.max(0, Math.min(1, (p - a) / (b - a)));
    let dusk = 0, night = 0;
    if (p < 0.3) { /* 白天 */ }
    else if (p < 0.42) dusk = ramp(0.3, 0.42);
    else if (p < 0.52) { dusk = 1 - ramp(0.42, 0.52); night = ramp(0.42, 0.52); }
    else if (p < 0.75) night = 1;
    else if (p < 0.85) { night = 1 - ramp(0.75, 0.85); dusk = ramp(0.75, 0.85); }
    else dusk = 1 - ramp(0.85, 1);
    return { dusk, night };
}
const SKY_DUSK = ['#f08a5d', '#f4a273', '#f7b98b', '#fbe0b0'];
const SKY_NIGHT = ['#0b1a3a', '#152750', '#1f3460', '#36507a'];
function paletteAt(distanceM: number): Palette {
    const raw = zonePalette(distanceM), tod = timeOfDay(distanceM);
    // 世界里的颜色都跟着时间变: 黄昏偏暖橙, 夜里偏深蓝
    const tint = (c: string): string => mixHex(mixHex(c, '#d98a6a', tod.dusk * 0.3), '#1c2a48', tod.night * 0.5);
    return {
        sky: raw.sky.map((c, i) => mixHex(mixHex(c, SKY_DUSK[i], tod.dusk), SKY_NIGHT[i], tod.night)),
        far: tint(raw.far), near: tint(raw.near), tree: tint(raw.tree), trunk: tint(raw.trunk), dirt: tint(raw.dirt),
        dirtLight: tint(raw.dirtLight), grassDark: tint(raw.grassDark), grass: tint(raw.grass),
    };
}
function zonePalette(distanceM: number): Palette {
    const z = zoneAt(distanceM);
    const next = zoneAt(z.startM + z.zone.lengthM + 1).zone;
    const k = Math.max(0, (z.t - 0.88) / 0.12);
    const a = ZONE_PAL[z.zone.id], b = ZONE_PAL[next.id];
    return {
        sky: a.sky.map((c, i) => mixHex(c, b.sky[i], k)), far: mixHex(a.far, b.far, k), near: mixHex(a.near, b.near, k),
        tree: mixHex(a.tree, b.tree, k), trunk: mixHex(a.trunk, b.trunk, k), dirt: mixHex(a.dirt, b.dirt, k),
        dirtLight: mixHex(a.dirtLight, b.dirtLight, k), grassDark: mixHex(a.grassDark, b.grassDark, k),
        grass: mixHex(a.grass, b.grass, k),
    };
}

function hash(i: number): number {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
}
function ridge(x: number): number {
    return 0.5 + 0.25 * Math.sin(x * 0.004) + 0.15 * Math.sin(x * 0.011 + 1.3) + 0.1 * Math.sin(x * 0.027 + 0.7);
}
function rand(a: number, b: number): number {
    return a + Math.random() * (b - a);
}

export class GameView {
    private readonly boarDust = new BoarDust();
    readonly pen: Pen;
    scrollX = 0;
    camY = 0;
    time = 0;
    wheelA = 0;
    wheelSweep = 0;
    visAngle = 0;
    private readonly motionPreference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    shake = 0;
    flash = 0;
    landT = 0;
    crashT = 0;
    landK = 1;
    fallT = 0;
    /** 刚升到新的速度段(GameManager 设): 风线变密、镜头往后拉一点。 */
    boostT = 0;
    trail: { x: number; y: number; life: number }[] = [];
    rings: { x: number; y: number; life: number; rot: number }[] = [];
    /** 结束动画进行中(巨石压过来): 骑手手脚乱挥。 */
    dying = false;
    dazeT = 0;
    squashed = false;
    boulderVisX = PLAYER_SCREEN_X - 320;
    boulderRoll = 0;
    stoneWorldX = 0;
    stoneDustDistance = 0;
    /** 'running' 时画追兵贴近的红边 / 风线。 */
    running = false;
    best = 0;
    outfit: string | null = null;
    particles: Particle[] = [];
    private rutSplash?: RutSplash;
    /** 换装(纯外观): target -> 衣服 id。 */
    wear: Record<string, string> = {};
    tuck = 0;
    airPose = 0;
    /** 结束动画: 被撞飞 / 掉崖时人和车各自打着转飞出去。 */
    wreck: { kind: 'bike' | 'rider'; x: number; y: number; vx: number; vy: number; rot: number; vr: number }[] | null = null;
    trumpetT = 0;
    rideRotation: RideRotation = {};
    pickup?: PickupOrigin;
    seatSample?: ActorMotion['seatSample'];
    eagleLanding?: ActorMotion['eagleLanding'];
    elephantPilot?: ActorMotion['elephantPilot'];
    eaglePerchedAt = -Infinity;
    eagleBoardAt = -Infinity;
    elephantBoardAt = -Infinity;
    elephantWalk = 0;
    hopIn: Boarding | null = null;
    runaways: LeavingAnimal[] = [];
    private art!: PenArt;
    camV = 0;
    /** 镜头缩放(默认 0.8 = 比原来多看 25%; 快 / 飞高时再拉远)。 */
    zoom = BASE_ZOOM;
    /** 这一帧世界里看得见的横向范围(世界 x)和底边(屏幕 y)。 */
    private vx0 = 0;
    private vx1 = 960;
    private vBottom = 600;
    /** 画文字时当前的世界缩放(在世界层里 = zoom, 在界面层 = 1)。 */
    private textZoom = 1;
    private pal: Palette = ZONE_PAL.jungle;
    private tod = { dusk: 0, night: 0 };
    floaters: Floater[] = [];

    private readonly labels: { parent: Node; nodes: Label[]; used: number };
    private readonly signLabels: { parent: Node; nodes: Label[]; used: number };
    readonly signs: SpritePainter;

    /** 角色零件贴图(画好的 PNG); 没加载到就退回 art.ts 矢量画法。 */
    readonly sprites: SpritePainter;
    /** 背景装饰贴图(树 / 竹子 / 茅草屋…), 在地面下面一层。 */
    readonly decor: SpritePainter;
    readonly panorama: SpritePainter;
    private gSky: Graphics;
    private gBack: Graphics;
    private gEarth: Graphics;
    private gEarthMask?: Graphics;
    readonly earth?: SpritePainter;
    private gMid: Graphics;
    private gFront: Graphics;

    /**
     * 画面分层(从下到上): back = 天空/地形/障碍; mid = 角色身上的矢量小件(围巾、篮子); spriteLayer = 角色零件贴图;
     * front = 藤蔓/巨石/粒子; textLayer = 文字。
     */
    constructor(graphicsNode: Node, textLayer: Node, midNode?: Node, spriteLayer?: Node, frontNode?: Node, skyNode?: Node, decorLayer?: Node, panoramaLayer?: Node, earthNodes?: { base: Node; mask: Node }, boards?: { art: Node; labels: Node }) {
        this.gBack = graphicsNode.getComponent(Graphics) ?? graphicsNode.addComponent(Graphics);
        this.gSky = skyNode ? (skyNode.getComponent(Graphics) ?? skyNode.addComponent(Graphics)) : this.gBack;
        this.gMid = midNode ? (midNode.getComponent(Graphics) ?? midNode.addComponent(Graphics)) : this.gBack;
        this.gFront = frontNode ? (frontNode.getComponent(Graphics) ?? frontNode.addComponent(Graphics)) : this.gBack;
        this.pen = new Pen(this.gBack);
        this.gEarth = earthNodes ? earthNodes.base.addComponent(Graphics) : this.gBack;
        if (earthNodes) {
            const mask = earthNodes.mask.addComponent(Mask);
            mask.type = Mask.Type.GRAPHICS_STENCIL;
            this.gEarthMask = earthNodes.mask.getComponent(Graphics)!;
            this.earth = new SpritePainter(this.pen, earthNodes.mask);
        }
        this.art = new PenArt(this.pen);
        this.labels = { parent: textLayer, nodes: [], used: 0 };
        this.signLabels = { parent: boards?.labels ?? textLayer, nodes: [], used: 0 };
        this.signs = new SpritePainter(this.pen,boards?.art ?? spriteLayer ?? textLayer);
        this.sprites = new SpritePainter(this.pen, spriteLayer ?? textLayer);
        this.decor = new SpritePainter(this.pen, decorLayer ?? spriteLayer ?? textLayer);
        this.panorama = new SpritePainter(this.pen, panoramaLayer ?? decorLayer ?? textLayer);
    }

    setSize(w: number, h: number): void {
        this.pen.W = w;
        this.pen.H = h;
    }
    get W(): number { return this.pen.W; }
    get H(): number { return this.pen.H; }
    /** 世界坐标 → 屏幕坐标(考虑镜头缩放, 缩放中心是玩家)。给 HUD 用(金币飞向金币栏)。 */
    worldToScreen(s: GameSim, x: number, y: number): [number, number] {
        const z = this.zoom, pivotY = this.SY(rideRenderY(s));
        return [PLAYER_SCREEN_X + (this.SX(x) - PLAYER_SCREEN_X) * z, pivotY + (this.SY(y) - pivotY) * z];
    }
    private SX(x: number): number { return x - this.scrollX; }
    private SY(y: number): number { return y - this.camY; }

    // ------------------------------------------------------------ 每帧
    /** 相机 + 姿态 + 粒子推进。 */
    update(dt: number, s: GameSim): void {
        this.time += dt;
        this.scrollX = s.x + s.speedNow * s.renderAheadSec - PLAYER_SCREEN_X;
        this.wheelSweep = s.speedNow * dt / (bikeGeometry(s.bike.id).tyre * PLAYER_ART_SCALE * Math.max(.55, Math.cos(this.visAngle)));
        this.wheelA += this.wheelSweep;
        updateRideCamera(this, s, dt, this.boostT);
        if (this.running) {
            if (advanceStone(this, s, dt, PLAYER_SCREEN_X) && stoneInView(this.boulderVisX,PLAYER_SCREEN_X,this.zoom)) {
                const contact = stoneContact(s, this.stoneWorldX);
                if (contact.grounded) this.dust(contact.x, contact.y - 2, 1, '#ad875e');
            }
            const onBike = !s.ridingElephant && !s.flying;
            const emit = (exhaust: boolean) => emissionPoint(s,this.visAngle,this.fallT,this.crashT,
                this.wheelA,landingLoad(this.landT,this.landK),exhaust);
            if (onBike && Math.random() < 12*dt) {
                const at=emit(true);
                this.particles.push({ kind:'dust', x:at.x, y:at.y, vx:rand(-70,-30), vy:rand(-30,-5), grav:-20, life:rand(.3,.5), max:.5, r:rand(2,3.5), color:'#c8ccd2', rot:0, vr:0 });
            }
            if (s.grounded && onBike && s.speedNow > 560 && Math.random() < 17*dt) {
                const at=emit(false);
                if (dustyContact(s,at.x,at.y)) this.particles.push(tyreGrit(at.x, s.groundY(at.x)));
            }
        }
        for (const p of this.particles) {
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.life -= dt;
            if (p.kind === 'dust') { p.r += 16 * dt; p.vx *= 0.96; }
            if (p.kind === 'debris') {
                turnFragment(p, dt);
                const g = s.groundY(p.x);
                if (p.y > g && !s.isGapAt(p.x)) landFragment(p, g);
            }
        }
        this.particles = this.particles.filter((p) => p.life > 0);
        if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
        for (const f of this.floaters) { f.y -= 55 * dt; f.life -= dt; }
        this.floaters = this.floaters.filter((f) => f.life > 0);
        this.shake = Math.max(0, this.shake - dt * 30);
        this.flash = Math.max(0, this.flash - dt);
        this.landT = Math.max(0, this.landT - dt);
        this.crashT = Math.max(0, this.crashT - dt);
        this.dazeT = Math.max(0, this.dazeT - dt);
        this.boostT = Math.max(0, this.boostT - dt);
        for (const r of this.rings) r.life -= dt;
        this.rings = this.rings.filter((r) => r.life > 0);
        for (const point of this.trail) point.life -= dt;
        this.trail = this.trail.filter(point => point.life > 0);
        if (this.hopIn && s.time - this.hopIn.startedAt >= HOP_SECONDS) this.hopIn = null;
        if (s.ridingElephant && s.grounded) this.elephantWalk += strideAdvance(s.speedNow, dt, this.visAngle, .95*PLAYER_ART_SCALE, ELEPHANT_STRIDE);
        this.trumpetT = Math.max(0, this.trumpetT - dt);
        for (const r of this.runaways) stepLeavingAnimal(s, r, dt);
        this.runaways = this.runaways.filter((r) => r.life > 0);
        const wantTuck = !s.grounded && s.flipAngle > 0 ? 1 : 0;
        this.tuck += (wantTuck - this.tuck) * Math.min(1, dt * 14);
        this.fallT = s.falling ? this.fallT + dt : 0;
        const wantAir = !s.grounded && !s.flying && !s.falling && s.airT > 0.12 ? 1 : 0;
        this.airPose += (wantAir - this.airPose) * Math.min(1, dt * (wantAir ? 6 : 14));
        if (this.running && s.grounded && Math.random() < (s.ridingElephant ? 13 : 22) * dt) {
            const powder = rollingDust(s, this);
            if (powder) this.particles.push(powder);
        }
        if (this.rutSplash && (!this.running || !this.rutSplash.advance(s, this, this.particles))) {
            this.rutSplash = undefined;
        }
    }

    /** sim 事件 → 粒子 / 飘字。返回要显示的提示文字(没有 = null)。 */
    onEvent(e: SimEvent, s: GameSim): void {
        switch (e.type) {
            case 'boar-step': this.boarDust.add(s, e); break;
            case 'jump': if (e.double) this.spark(e.x, e.y - 20, 8, '#fff3b0'); else this.particles.push(...rideContactDust(s,e.x,e.y,'jump',0,this.elephantWalk)); break;
            case 'land': {
                // 落得越狠: 尘土越多、压得越扁、镜头震一下, 地上荡开一圈冲击波
                const k = Math.min(1, (e.impact || 0) / 1400);
                const wet = RutSplash.landing(s, e.x, this.elephantWalk, e.impact, this.rutSplash);
                if (wet) this.rutSplash = wet;
                if (!wet || !s.ridingElephant) this.particles.push(...rideContactDust(s, e.x, e.y, 'land', e.impact, this.elephantWalk));
                this.landT = 0.16; this.landK = 0.5 + k * 0.8;
                if (k > 0.55) {
                    this.shake = Math.max(this.shake, 4 * k);
                    if (!wet) this.rings.push({ x: e.x, y: e.y, life: .45, rot: Math.atan(s.groundSlope(e.x)) });
                }
                break;
            }
            case 'flip':
                this.floaters.push({ x: e.x, y: e.y - 110, text: (e.perfect ? t('flip.perfect') : '') + (e.flips > 1 ? t('flip.many', { n: e.flips, coins: e.coins }) : t('flip.one', { coins: e.coins })), color: e.perfect ? '#7dffb0' : '#ffe066', life: 1.1 });
                this.spark(e.x, e.y - 30, 10 + e.flips * 4 + (e.perfect ? 10 : 0), e.perfect ? '#7dffb0' : '#ffe066');
                break;
            case 'crash': this.shake = Math.max(this.shake, 9); this.crashT = 0.55; this.dazeT = 1.3; this.dust(e.x, e.y, 14); break;
            case 'blocked': if (e.by === 'shield') this.spark(e.x, e.y - 30, 16, '#8be9ff'); this.shake = Math.max(this.shake, 4); break;
            case 'shatter':
                // 野猪不会"碎": 被撞得翻着跟头往前上方飞出画面(比车快, 不会砸到骑手)
                if (e.kind === 'boar') { this.runaways.push({ animal: 'boar', x: e.x, y: s.groundY(e.x) - 4, vx: (s.speedNow || 500) + 240, vy: -520, g: 1400, life: 1.0, spin: 0 }); this.dust(e.x, e.y, 10); }
                else this.shatter(s, e.kind, e.x, e.y);
                break;
            case 'mud':
                this.rutSplash = RutSplash.at(s, e.x, this.rutSplash);
                break;
            case 'coin': this.spark(e.x, e.y, 6, '#ffd23f'); break; // 金币本身会飞向金币栏(GameManager), 不再冒 +1
            case 'mount':
                beginPickupRotation(s,rideFrame(s,this.visAngle,this.fallT,this.crashT),this.rideRotation);
                startActorBoarding(s, this, e.animal);
                this.spark(s.x, s.y - 40, 14, '#ffe066');
                if (e.animal === 'elephant') { this.elephantBoardAt = s.time; this.elephantWalk = 0; this.trumpetT = 0.9; this.dust(s.x, s.y - 10, 16, '#e8dcc0'); this.landT = 0.16; } // 大象扬鼻子叫一声, 扑一团土
                if (e.animal === 'eagle') { this.eagleBoardAt = s.time; this.dust(s.x - 10, s.y - 70, 10, '#f4efe2'); }
                break;
            case 'perch':
                this.eaglePerchedAt = s.time;
                startEaglePerch(s, rideFrame(s,this.visAngle,this.fallT,this.crashT), this);
                break;
            case 'dismount':
                if (e.animal === 'eagle' && e.reason !== 'hit') break;
                this.dust(s.x, s.y - 20, 10);
                this.runaways.push(leavingAnimal(s,rideFrame(s,this.visAngle,this.fallT,this.crashT),this,e.animal,landingLoad(this.landT,this.landK)));
                break;
            default: break;
        }
    }

    // ------------------------------------------------------------ 特效
    dust(x: number, y: number, n: number, color = '#d9c39a'): void {
        for (let i = 0; i < n; i++) {
            this.particles.push({ kind: 'dust', x: x + rand(-14, 14), y: y - rand(0, 10), vx: rand(-90, 40), vy: rand(-90, -10), grav: 60, life: rand(0.35, 0.7), max: 0.7, r: rand(4, 9), color, rot: 0, vr: 0 });
        }
    }
    spark(x: number, y: number, n: number, color: string): void {
        for (let i = 0; i < n; i++) {
            const a = rand(0, Math.PI * 2), v = rand(80, 260);
            this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 200, life: rand(0.3, 0.6), max: 0.6, r: rand(2, 4), color, rot: 0, vr: 0 });
        }
    }
    debris(x: number, y: number, n: number, colors: string[], spread: number, up: number): void {
        for (let i = 0; i < n; i++) {
            this.particles.push({ kind: 'debris', x: x + rand(-spread, spread), y: y - rand(0, up), vx: rand(80, 420), vy: rand(-420, -120), grav: 1500, life: rand(0.6, 1), max: 1, r: rand(3, 7), color: colors[i % colors.length], rot: rand(0, 6), vr: rand(-12, 12) });
        }
    }
    private shatter(s: GameSim, kind: ObstacleKind, x: number, y: number): void {
        this.particles.push(...impactFragments(kind, x, y, zoneAt((x - START_X) / PX_PER_METER).zone.id, wx => s.groundY(wx)));
        if (kind !== 'vine' && kind !== 'mud') this.dust(x, y, 4, '#cdb48a');
    }

    // ------------------------------------------------------------ 画
    draw(s: GameSim, hints: { text: string; x: number; y: number }[]): void {
        const p = this.pen;
        this.gMid.clear(); this.gFront.clear(); this.gBack.clear();
        this.gEarth.clear(); this.gEarthMask?.clear();
        p.setTarget(this.gSky);
        p.clear();
        this.sprites.begin();
        this.decor.begin();
        this.panorama.begin();
        this.earth?.begin();
        this.signs.begin(); this.labels.used = this.signLabels.used = 0;
        const midM = (this.scrollX + this.W / 2 - START_X) / PX_PER_METER;
        this.pal = paletteAt(midM);
        this.tod = timeOfDay(midM);
        // 贴图层的色调: 黄昏偏暖, 夜里偏暗蓝(和地面颜色的变化一致); 背景装饰再淡一点、偏青灰, 显得远
        const d = this.tod.dusk, n = this.tod.night;
        const tintRGB = (r: number, g: number, b: number): [number, number, number] => [
            Math.round(r * (1 - d * 0.12) * (1 - n * 0.5) + 28 * n * 0.5), Math.round(g * (1 - d * 0.25) * (1 - n * 0.5) + 42 * n * 0.5), Math.round(b * (1 - d * 0.35) * (1 - n * 0.5) + 72 * n * 0.5)];
        const ambient = tintRGB(255, 255, 255);
        // Foreground riders and animals catch more moonlight than the distant hillside.
        const actors: [number, number, number] = n > 0 ? [
            ambient[0] + (250 - ambient[0]) * n * .50,
            ambient[1] + (245 - ambient[1]) * n * .50,
            ambient[2] + (255 - ambient[2]) * n * .50,
        ] : ambient;
        this.sprites.tint = this.signs.tint = ambient;
        this.decor.tint = tintRGB(237, 244, 235);
        p.save();
        const reduced = this.motionPreference?.matches;
        if (this.shake > 0 && !reduced) {
            const [x, y] = impactOffset(this.time, this.shake);
            p.translate(x, y);
        }
        this.drawSky(s.seed);
        // 世界层: 以玩家为中心缩放(视野更大)
        const z = this.zoom, pivotY = this.SY(rideRenderY(s));
        this.vx0 = this.scrollX + PLAYER_SCREEN_X - PLAYER_SCREEN_X / z - 40;
        this.vx1 = this.scrollX + PLAYER_SCREEN_X + (this.W - PLAYER_SCREEN_X) / z + 40;
        this.vBottom = pivotY + (this.H - pivotY) / z + 60;
        p.save();
        p.translate(PLAYER_SCREEN_X, pivotY); p.scale(z, z); p.translate(-PLAYER_SCREEN_X, -pivotY);
        this.textZoom = z;
        this.drawBackTrees(s);
        p.setTarget(this.gBack);
        drawTrailFireflies(this.art, this.vx0, this.vx1, this.scrollX, this.camY, x => s.groundY(x),
            x => s.isGapAt(x), this.time, this.tod.night, !!reduced);
        this.drawTerrain(s);
        visitTrailMaterial(s,this.vx0,this.vx1,(name,x,y,angle,sx,sy) => {
            if (!this.signs.has(name)) return;
            this.signs.save(); this.signs.translate(this.SX(x),this.SY(y)); this.signs.rotate(angle);
            this.signs.scale(sx,sy); this.signs.part(name); this.signs.restore();
        });
        this.drawRamps(s);
        this.drawSigns(s);
        this.drawBestFlag(s);
        this.drawObjects(s, actors);
        p.setTarget(this.gMid);
        this.drawRunaways();
        this.drawTrail(s);
        this.drawPlayer(s);
        this.drawWreck(s);
        this.sprites.tint = ambient;
        p.setTarget(this.gFront);
        this.drawVines(s.map);
        this.drawBoulder(s);
        this.boarDust.draw(this.art, s, this.scrollX, this.camY);
        this.drawParticles();
        if (this.dazeT > 0 && !s.mount.animal && !this.squashed) this.drawDazeStars(PLAYER_SCREEN_X + 6, this.SY(rideRenderY(s)) - 102 * PLAYER_ART_SCALE);
        for (const h of hints) this.text(h.text, this.SX(h.x), this.SY(h.y), 15, '#ffffff', true);
        p.restore();
        this.textZoom = 1;
        this.drawForeground(s);
        if (this.running) { if (!reduced) this.drawSpeedLines(s); this.drawDanger(s); }
        p.restore();
        if (this.flash > 0 && !reduced) p.fillRect(0, 0, this.W, this.H, `rgba(255,255,255,${Math.min(1, this.flash * 4)})`);
        for (const pool of [this.labels,this.signLabels]) {
            for (let i=pool.used; i<pool.nodes.length; i++) pool.nodes[i].node.active = false;
        }
        this.signs.end();
        this.sprites.end();
        this.decor.end();
        this.panorama.end();
        this.earth?.end();
        p.setTarget(this.gBack);
    }

    /** 文字 / emoji 用 Label 节点池(Graphics 画不了字)。x, y 是屏幕坐标。 */
    text(str: string, x: number, y: number, size: number, color: string, bubble = false, scaleX = 1, pool = this.labels): void {
        if (bubble) {
            const w = str.length * size * 0.95 + 18;
            this.pen.fill = 'rgba(20,20,20,.72)';
            this.pen.roundRect(x - w / 2, y - 14, w, 28, 14);
            this.pen.doFill();
        }
        let label = pool.nodes[pool.used];
        if (!label) {
            const n = new Node('txt');
            n.layer = pool.parent.layer;
            pool.parent.addChild(n);
            label = n.addComponent(Label);
            pool.nodes.push(label);
        }
        pool.used++;
        label.node.active = true;
        label.string = str;
        label.fontSize = size;
        label.lineHeight = Math.ceil(size * 1.25); // emoji 比字高, 行高给够免得被裁
        label.color = new Color().fromHEX(color);
        const [sx, sy] = this.pen.toScreen(x, y); // 在世界层里时跟着镜头缩放
        label.node.setPosition(sx - this.W / 2, this.H / 2 - sy, 0);
        label.node.setScale(scaleX * this.textZoom, this.textZoom, 1);
    }

    private drawSky(seed: number): void {
        const p = this.pen, W = this.W, H = this.H;
        const painted = paintValleyPanorama(this.scrollX, W, H, name => this.panorama.has(name),
            (name, x, y, sx, sy, alpha) => {
                p.save(); p.translate(x, y); p.scale(sx, sy); p.alpha = alpha;
                this.panorama.part(name); p.restore();
            }, this.motionPreference?.matches ? undefined : (name,x,y,sx,sy,alpha) =>
                drawValleyWater(this.art,name,x,y,sx,sy,alpha,this.time,W));
        if (painted) {
            lightValley(this.art, W, H, this.tod.dusk, this.tod.night, this.time);
            drawValleyDetails(this.art,this.scrollX,W,H,name => this.panorama.has(name),
                this.tod.night,this.time,!!this.motionPreference?.matches);
            drawValleyBirds(this.art, this.scrollX, W, H, this.time, this.tod.night, !!this.motionPreference?.matches);
            return;
        }
        // 天空: 24 段色带拼出渐变(段多了看不出接缝)
        const sk = this.pal.sky, N = 24;
        for (let i = 0; i < N; i++) {
            const u = (i / (N - 1)) * 3, k = Math.min(2, Math.floor(u));
            p.fillRect(-30, -30 + (i * (H + 60)) / N, W + 60, (H + 60) / N + 1, mixHex(sk[k], sk[k + 1], u - k));
        }
        const tod = this.tod;
        // 星星(夜里, 一闪一闪)
        if (tod.night > 0.05) {
            for (let i = 0; i < 40; i++) {
                const tw = 0.5 + 0.5 * Math.sin(this.time * (1 + hash(i + 7) * 2) + i);
                p.fillRect(hash(i) * W, hash(i + 3) * H * 0.55, 2, 2, `rgba(255,255,255,${(tod.night * tw).toFixed(2)})`);
            }
        }
        // 太阳(黄昏时往下沉、变红) / 月亮(夜里, 弯月)
        const sunY = 80 + tod.dusk * 90 + tod.night * 300;
        if (tod.night < 0.95) {
            const a = 1 - tod.night;
            p.fillCircle(W - 160, sunY, 70, `rgba(255,${Math.round(240 - tod.dusk * 90)},${Math.round(170 - tod.dusk * 90)},${(0.35 * a).toFixed(2)})`);
            p.fillCircle(W - 160, sunY, 40, mixHex('#fff8c8', '#ffb070', tod.dusk));
        }
        if (tod.night > 0.05) {
            p.alpha = tod.night;
            // 满月 + 几个浅色环形山(不用“挖缺口”做弯月: 色带天空上挖的那块颜色对不齐)
            p.fillCircle(170, 90, 50, 'rgba(245,245,225,.12)');
            p.fillCircle(170, 90, 30, '#f2f0da');
            p.fillCircle(160, 82, 7, '#e0dcc0'); p.fillCircle(180, 100, 5, '#e0dcc0'); p.fillCircle(181, 79, 3.5, '#e0dcc0');
            p.alpha = 1;
        }
        for (let i = 0; i < 4; i++) {
            const x = ((i * 300 - this.scrollX * 0.05 - this.time * 8) % 1200 + 1200) % 1200 - 120;
            const y = 50 + hash(i + 40) * 60;
            const cloud = mixHex(mixHex('#f4fbff', '#ffd9c0', this.tod.dusk * 0.7), '#4a5a80', this.tod.night * 0.8); // 黄昏染橙, 夜里变暗
            const name = i % 2 ? 'sky-cloud-b' : 'sky-cloud-a';
            if (this.decor.has(name)) { // 画好的云(贴图层的色调会跟着黄昏 / 夜里变)
                const k = 0.75 + hash(i + 7) * 0.3;
                this.decor.save(); this.decor.translate(x, y + 12); this.decor.scale(k, k); this.decor.part(name); this.decor.restore();
                continue;
            }
            p.blobs([[x, y, 46, 16], [x + 30, y - 8, 30, 16], [x - 28, y - 4, 24, 12]], cloud); // 不透明: 重叠处不会变深
        }
        drawValleyBirds(this.art, this.scrollX, W, H, this.time, this.tod.night, !!this.motionPreference?.matches, false);
        this.drawSkyHills(seed);
    }
    private drawSkyHills(seed: number): void {
        const W = this.W;
        const skyBase = this.pal.sky[this.pal.sky.length - 1];
        drawDistantPeaks(this.art, this.scrollX, W, mixHex(skyBase, this.pal.far, 0.56), mixHex(skyBase, this.pal.far, 0.82));
        this.drawRidge(0.06, 250, 120, this.pal.far, 0.12);
        drawValleySlope(this.art, this.scrollX, W, mixHex(this.pal.far, this.pal.near, 0.38), mixHex(this.pal.far, this.pal.near, 0.56));
        this.drawRidge(0.15, 330, 110, this.pal.near, 0.22);
        visitLandmarks(this.scrollX, W, seed, (name, x, y, scale) => {
            if (!this.decor.has(name)) return;
            this.decor.save(); this.decor.translate(x, y); this.decor.scale(scale, scale);
            this.decor.part(name); this.decor.restore();
        });
    }
    private drawRidge(factor: number, baseY: number, amp: number, color: string, tilt: number): void {
        const p = this.pen;
        p.fill = color;
        p.beginPath();
        p.moveTo(-10, this.H + 10);
        for (let x = -10; x <= this.W + 16; x += 16) p.lineTo(x, baseY + x * tilt - amp * ridge(x + this.scrollX * factor + factor * 9000));
        p.lineTo(this.W + 16, this.H + 10);
        p.closePath();
        p.doFill();
    }
    private drawBackTrees(s: GameSim): void {
        const p = this.pen, step = 70;
        const first = Math.floor((this.vx0 - 80) / step);
        for (let i = first; i < Math.ceil((this.vx1 + 80) / step); i++) {
            const wx = i * step + hash(i) * 40;
            const zid = zoneAt((wx - START_X) / PX_PER_METER).zone.id;
            const name = waysidePlant(zid, i, s.seed);
            if (!name || s.isGapAt(wx) || s.map.obstacles.some((o) => !o.hit && Math.abs(o.x - wx) < 70)) continue;
            const sc = (0.8 + hash(i + 2) * 0.45) * (ART_PARTS[name]?.vb[2] > 250 ? 0.66 : 1);
            const foot = waysideBase(s,name,wx,sc);
            if (foot === null) continue;
            const x = this.SX(wx), base = this.SY(foot);
            const sway = waysideSway(name,i,this.time,!!this.motionPreference?.matches);
            if (this.decor.has(name)) {
                this.decor.save(); this.decor.translate(x, base); this.decor.rotate(sway); this.decor.scale(hash(i + 9) > 0.5 ? sc : -sc, sc);
                this.decor.part(name);
                this.decor.restore();
                continue;
            }
            if (this.panorama.has('vista-'+zid)) continue;
            const h = 110 + hash(i + 2) * 110, r = 26 + hash(i + 7) * 18;
            p.save(); p.translate(x, base); p.rotate(sway);
            p.fillRect(-4, -h, 8, h, this.pal.trunk);
            if (hash(i + 3) > 0.5) {
                for (let k = 0; k < 5; k++) {
                    const a = -Math.PI / 2 + (k - 2) * 0.55;
                    p.strokeStyle = this.pal.tree; p.lineWidth = 7;
                    p.beginPath(); p.moveTo(0, -h);
                    p.quadraticCurveTo(Math.cos(a) * r, -h + Math.sin(a) * r * 0.6, Math.cos(a) * r * 1.5, -h + Math.sin(a) * r * 0.2 + 18);
                    p.doStroke();
                }
            } else {
                p.blobs([[0, -h, r, r], [-r * 0.7, -h + r * 0.4, r * 0.7, r * 0.7], [r * 0.7, -h + r * 0.4, r * 0.7, r * 0.7]], hash(i + 5) > 0.5 ? this.pal.tree : mixHex(this.pal.tree, '#ffffff', 0.12));
            }
            p.restore();
        }
    }
    private solidSpans(m: GameMap, a: number, b: number): [number, number][] {
        const spans: [number, number][] = [[a, b]];
        const gaps = m.gaps.filter((g) => g + GAP_WIDTH_PX > a && g < b).sort((x, y) => x - y);
        for (const g of gaps) {
            const last = spans[spans.length - 1];
            if (g > last[0]) { spans.push([g + GAP_WIDTH_PX, last[1]]); last[1] = g; } else last[0] = g + GAP_WIDTH_PX;
        }
        return spans.filter((sp) => sp[1] > sp[0]);
    }
    private surface(s: GameSim, a: number, b: number, dy = 0): void {
        const p = this.pen;
        p.moveTo(this.SX(a), this.SY(s.groundY(a)) + dy);
        for (let x = Math.ceil(a / 10) * 10; x < b; x += 10) p.lineTo(this.SX(x), this.SY(s.groundY(x)) + dy);
        p.lineTo(this.SX(b), this.SY(s.groundY(b)) + dy);
    }
    private drawTerrain(s: GameSim): void {
        const p = this.pen;
        for (const g of s.map.gaps) {
            const end = g + GAP_WIDTH_PX;
            if (end < this.vx0 || g > this.vx1) continue;
            drawRavineDepth(this.art, this.SX(g), this.SY(s.groundY(g)), this.SX(end), this.SY(s.groundY(end)),
                this.vBottom, zoneAt((g - START_X) / PX_PER_METER).zone.id === 'river', this.tod.night, Math.floor(g), this.time,
                this.decor.has('bg-ravine-bank') ? (x,y,sx,sy) => {
                    this.decor.save(); this.decor.translate(x,y); this.decor.scale(sx,sy);
                    this.decor.part('bg-ravine-bank'); this.decor.restore();
                } : undefined);
        }
        const left = this.vx0 - 110, right = this.vx1 + 110, bottom = this.camY + this.vBottom;
        const spans = this.solidSpans(s.map, left, right);
        const silhouette = () => {
            p.beginPath();
            for (const [s0, s1] of spans) {
                this.surface(s, s0, s1); p.lineTo(this.SX(s1), this.vBottom); p.lineTo(this.SX(s0), this.vBottom); p.closePath();
            }
            p.doFill();
        };
        p.setTarget(this.gEarth); p.fill = this.pal.dirt; silhouette();
        if (this.gEarthMask && this.earth?.has('trail-earth')) {
            const earth = this.earth;
            p.setTarget(this.gEarthMask); silhouette();
            const top = this.camY + this.SY(s.y) * (1 - 1 / this.zoom) - 24;
            visitEarthTiles(left, right, top, bottom, (x, y, sx, sy) => {
                p.save(); p.translate(this.SX(x), this.SY(y)); p.scale(sx, sy);
                p.alpha *= .84 - this.tod.night * .53; earth.part('trail-earth'); p.restore();
            });
            if (earth.has('trail-seam')) {
                visitSediment(left, right, bottom, x => s.groundY(x), (x, y, rotation, sx, sy, opacity) => {
                    p.save(); p.translate(this.SX(x), this.SY(y)); p.rotate(rotation); p.scale(sx, sy);
                    p.alpha *= opacity * (1 - this.tod.night * .69); earth.part('trail-seam'); p.restore();
                });
            }
        }
        p.setTarget(this.gBack);
        p.fill = earthGlaze((left + right) / 2, this.tod.night); silhouette();
        p.save(); p.translate(-this.scrollX, -this.camY);
        for (const [s0, s1] of spans) {
            drawCutbank(this.art, s0, s1, x => s.groundY(x), x => zoneAt((x - START_X) / PX_PER_METER).zone.id,
                this.pal.dirtLight, mixHex(this.pal.dirt, '#281e21', .34), bottom);
            drawTrailEdge(this.art, s0, s1, x => s.groundY(x), mixHex(this.pal.dirt, this.pal.grassDark, .45),
                this.pal.grass, mixHex(this.pal.dirtLight, this.tc('#ead197'), .63), this.time);
        }
        p.restore();
        for (const g of s.map.gaps) {
            const end = g + GAP_WIDTH_PX;
            if (end < this.vx0 || g > this.vx1) continue;
            drawRavineLips(this.art, this.SX(g), this.SY(s.groundY(g)), this.SX(end), this.SY(s.groundY(end)),
                this.vBottom, zoneAt((g - START_X) / PX_PER_METER).zone.id === 'river', Math.floor(g), this.time, this.tod.night);
        }
    }
    private drawRamps(s: GameSim): void {
        const p = this.pen;
        p.save(); p.translate(-this.scrollX,-this.camY);
        drawBambooBridges(this.art,s,this.vx0,this.vx1,c=>this.tc(c));
        for (const ramp of s.map.ramps) {
            if (ramp.x+ramp.len < this.vx0 || ramp.x > this.vx1) continue;
            drawTrailRamp(this.art,s,ramp,c=>this.tc(c));
        }
        p.restore();
    }
    /** 每 100 米一块路牌，每个区域开头一座区域牌坊（画好的图，字用 Label 写在板面上）。 */
    private drawSigns(s: GameSim): void {
        const gaps = s.map.gaps;
        for (const lip of gaps) {
            const x = lip-70;
            if (x > this.vx0-20 && x < this.vx1+20) drawCliffWarning(this.signs,this.SX(x),this.SY(s.groundY(x)));
        }
        const mAt = (wx: number): number => (wx - START_X) / PX_PER_METER;
        const d0 = Math.max(100, Math.ceil(mAt(this.vx0-132)/100)*100), d1 = mAt(this.vx1+132);
        for (let d = d0; d <= d1; d += 100) {
            const wx = waysideFoot(gaps,START_X+d*PX_PER_METER,5);
            if (wx < this.vx0-28 || wx > this.vx1+28 || !this.signs.has('prop-sign')) continue;
            const x = this.SX(wx), y = this.SY(s.groundY(wx));
            this.signs.save(); this.signs.translate(x,y+2); this.signs.part('prop-sign'); this.signs.restore();
            this.text(d+t('hud.unit'),x,y-49,11,'#3a2500',false,1,this.signLabels);
        }
        let start = zoneAt(Math.max(0,mAt(this.vx0)-5)).startM;
        for (let k = 0; k < 3; k++) {
            const z = zoneAt(start+1), wx = waysideFoot(gaps,START_X+start*PX_PER_METER+120,40);
            if (wx > this.vx1+100) break;
            if (start > 0 && wx > this.vx0-100) {
                const x = this.SX(wx), y = this.SY(s.groundY(wx));
                drawZoneGate(this.signs,x,y,this.SY(s.groundY(wx-36)),this.SY(s.groundY(wx+36)));
                this.text(zoneName(z.zone.id),x,y-75,15,'#3a2500',false,1,this.signLabels);
            }
            start = z.startM + z.zone.lengthM;
        }
    }
    private drawBestFlag(s: GameSim): void {
        if (!this.running || this.best < 30) return;
        const mark = START_X+this.best*PX_PER_METER;
        if (mark < this.vx0-100 || mark > this.vx1+100) return;
        const foot = waysideFoot(s.map.gaps,mark,6), x = this.SX(mark), y = this.SY(s.groundY(mark));
        drawRecordPennant(this.art,this.SX(foot),this.SY(s.groundY(foot)),x,y,this.motionPreference?.matches ? 0 : this.time);
        this.text(t('hud.bestFlag'),x+19,y-78,11,'#403c2d',false,1,this.signLabels);
    }
    /** 代码画的东西跟着时间变色(黄昏偏暖, 夜里偏深蓝), 和地面颜色同一套。 */
    private tc(c: string): string { return mixHex(mixHex(c, '#d98a6a', this.tod.dusk * 0.3), '#1c2a48', this.tod.night * 0.5); }
    private drawObjects(s: GameSim, actorTint: [number, number, number]): void {
        const p = this.pen, ambient = this.sprites.tint;
        const reflected: [number,number,number] = [0,0,0];
        const vis = (x: number): boolean => x > this.vx0 - 80 && x < this.vx1 + 80;
        for (const o of s.map.obstacles) {
            if ((o.hit && o.k !== 'mud') || !vis(o.x)) continue;
            if (o.vineTopY !== undefined) continue; // The hanging vine grows from the bridge sill.
            const charging = o.k === 'boar' && boarIsCharging(o.x, s.x);
            const worldX = charging ? boarXAfter(o.x, s.renderAheadSec) : o.x;
            const x = this.SX(worldX), y = this.SY(s.groundY(worldX)), tilt = Math.atan(s.groundSlope(worldX));
            const d = OBSTACLES[o.k];
            if (o.k !== 'mud' && o.k !== 'vine') drawWaysideShade(this.sprites,s,worldX,this.scrollX,this.camY,d.w*.5+4,4.5,.36);
            const zid = zoneAt((o.x - START_X) / PX_PER_METER).zone.id;
            const art = o.k === 'boar' ? null : zid === 'temple' && OB_ART_TEMPLE[o.k] ? OB_ART_TEMPLE[o.k] : zid === 'terraces' && o.k === 'mud' ? 'ob-paddy' : OB_ART[o.k];
            if (art && this.sprites.has(art)) {
                if (o.k === 'vine') drawVineTrunk(this.art, x + 81, y - 134, this.SY(s.groundY(o.x + 81)) + 4, c => this.tc(c));
                this.sprites.save(); this.sprites.translate(x, y);
                if (o.k !== 'vine') this.sprites.rotate(tilt * (o.k === 'mud' || o.k === 'log' ? 1 : 0.6));
                const lift = this.tod.night*(1-obstacleNightShade(art));
                if (lift > 0) {
                    for (let c=0;c<3;c++) reflected[c] = ambient[c]+(255-ambient[c])*lift;
                    this.sprites.tint = reflected;
                }
                this.sprites.part(art);
                this.sprites.tint = ambient;
                this.sprites.restore();
                continue;
            }
            p.save(); p.translate(x, y);
            if (o.k === 'log') this.drawLog(tilt);
            else if (o.k === 'mud') this.drawMud(tilt);
            else if (o.k === 'vine') this.drawVineCanopy();
            else if (o.k === 'boar') {
                const ambient = this.sprites.tint;
                this.sprites.tint = actorTint;
                this.drawBoar(tilt, charging, boarCycle(worldX));
                this.sprites.tint = ambient;
            }
            else this.drawRock(d.w, d.h, tilt * 0.7);
            p.restore();
        }
        this.sprites.tint = actorTint;
        for (const c of s.map.coins) {
            if (c.taken || !vis(c.x)) continue;
            this.drawCoin(this.SX(c.x), this.SY(s.groundY(c.x) - c.h) + Math.sin(this.time * 3 + c.x) * 3, c.x * 0.02);
        }
        p.setTarget(this.gMid);
        for (const a of s.map.animals) {
            if (vis(a.x)) drawRoadsideAnimal(this.sprites,s,a,this.scrollX,this.camY,this.time,this.wear[a.k] ?? null,this.zoom);
        }
    }
    private drawBoar(tilt: number, charging: boolean, cycle?: number): void {
        this.pen.save(); this.pen.rotate(tilt);
        if (!rigBoar(this.sprites, this.time, charging, cycle, tilt)) artBoar(this.art, this.time, charging, cycle, tilt);
        this.pen.restore();
    }
    private drawRock(w: number, h: number, tilt: number): void {
        const p = this.pen;
        p.save(); p.rotate(tilt);
        p.fill = '#8d8f94';
        p.beginPath();
        p.moveTo(-w / 2, 4); p.lineTo(-w / 2 + 3, -h * 0.55); p.lineTo(-w / 4, -h); p.lineTo(w / 6, -h * 0.94); p.lineTo(w / 2 - 2, -h * 0.45); p.lineTo(w / 2, 4);
        p.closePath(); p.doFill();
        p.strokeStyle = 'rgba(40,40,45,.6)'; p.lineWidth = 2; p.doStroke();
        p.fill = '#b4b6ba';
        p.beginPath(); p.moveTo(-w / 4, -h); p.lineTo(w / 6, -h * 0.94); p.lineTo(0, -h * 0.6); p.lineTo(-w / 3, -h * 0.6); p.closePath(); p.doFill();
        p.fillEllipse(-w / 6, -h * 0.95, w / 5, 4, '#5f9c3a', -0.2);
        p.restore();
    }
    private drawLog(tilt: number): void {
        const p = this.pen;
        p.save(); p.rotate(tilt);
        p.fill = '#8a5a30';
        p.roundRect(-55, -28, 104, 28, 12); p.doFill();
        p.strokeStyle = '#2a1608'; p.lineWidth = 3; p.doStroke();
        for (const [a, b] of [[-40, -18], [-15, -10], [10, -20], [30, -12]]) p.line(a, b, a + 16, b + 2, 'rgba(50,28,10,.55)', 2);
        p.fillEllipse(49, -14, 8, 14, '#d9a866');
        p.line(-20, -26, -28, -42, '#6b4423', 5);
        p.blobs([[-29, -45, 7, 5], [-10, -28, 14, 4], [22, -28, 10, 3]], '#4f9a3a');
        p.restore();
    }
    private drawMud(tilt: number): void {
        const p = this.pen;
        p.save(); p.rotate(tilt);
        p.fillEllipse(0, 0, 64, 10, '#4a2f17');
        p.fillEllipse(-4, -1, 52, 6, '#6b4423');
        p.fillEllipse(-18, -3, 16, 2, 'rgba(255,255,255,.22)');
        for (let i = 0; i < 3; i++) {
            const t = (this.time * 0.8 + i * 0.37) % 1;
            p.fillCircle(-30 + i * 28, -2 - t * 6, 2 + t * 3, `rgba(138,90,50,${1 - t})`);
        }
        p.restore();
    }
    private drawVineCanopy(): void {
        const p = this.pen, top = -VINE_CLEARANCE - 70;
        p.fill = '#4a5f2c';
        p.beginPath(); p.moveTo(70, top); p.lineTo(84, top); p.lineTo(96, 8); p.lineTo(78, 8); p.closePath(); p.doFill();
        p.fill = '#5a3a1f';
        p.beginPath(); p.moveTo(-80, top - 6); p.quadraticCurveTo(0, top + 10, 80, top - 10); p.lineTo(80, top - 2); p.quadraticCurveTo(0, top + 18, -80, top + 2); p.closePath(); p.doFill();
        p.blobs([[-60, top - 18, 32, 22], [-10, top - 26, 40, 26], [45, top - 20, 34, 22], [-30, top - 48, 30, 22], [20, top - 52, 34, 24]], '#2f7a3e');
        p.blobs([[-20, top - 34, 16, 10], [30, top - 36, 14, 9]], '#3f9a4a');
    }
    private drawVines(m: GameMap): void {
        const p = this.pen;
        for (const o of m.obstacles) {
            if (o.k !== 'vine' || o.hit) continue;
            const x = this.SX(o.x);
            if (o.x < this.vx0 - 80 || o.x > this.vx1 + 80) continue;
            const y = this.SY(mapGroundY(m, o.x)), top = y - VINE_CLEARANCE - 64, bottom = y - VINE_CLEARANCE;
            if (o.vineTopY !== undefined) {
                drawBridgeVines(this.art,x,this.SY(o.vineTopY),bottom,this.motionPreference?.matches ? 0 : this.time,c=>this.tc(c));
                continue;
            }
            if (this.sprites.has('ob-vine')) {
                // The thin lianas retain a rim of light against the nocturnal valley.
                const tint = this.sprites.tint, rim = this.tod.night * (1-obstacleNightShade('ob-vine'));
                this.sprites.tint = [tint[0] + (255 - tint[0]) * rim, tint[1] + (255 - tint[1]) * rim, tint[2] + (255 - tint[2]) * rim];
                visitHangingVines(o.x,this.time,!!this.motionPreference?.matches,(dx,dy,angle,sx,sy) => {
                    this.sprites.save(); this.sprites.translate(x+dx,y+dy);
                    this.sprites.rotate(angle); this.sprites.scale(sx,sy); this.sprites.part('ob-vine');
                    this.sprites.restore();
                });
                this.sprites.tint = tint;
                continue;
            }
            for (let k = -2; k <= 2; k++) {
                const vx = x + k * 13, sway = Math.sin(this.time * 2.2 + k) * 5;
                const len = (bottom - top) * (k === 0 || Math.abs(k) === 2 ? 1 : 0.85);
                p.strokeStyle = '#3d7a2a'; p.lineWidth = 3;
                p.beginPath(); p.moveTo(vx, top); p.quadraticCurveTo(vx + sway * 0.5, top + len * 0.5, vx + sway, top + len); p.doStroke();
                for (let j = 1; j <= 4; j++) {
                    const t = j / 4.3;
                    p.fillEllipse(vx + sway * t + (j % 2 ? 4 : -4), top + len * t, 5, 2.5, '#5fae3e', j % 2 ? 0.6 : -0.6);
                }
            }
        }
    }
    private drawCoin(x: number, y: number, phase: number): void {
        // 有画好的金币图就贴图(左右压扁表示转动, 转到背面颜色暗一点); 比每帧用 Graphics 画矢量省很多
        if (this.sprites.has('coin')) {
            const spin = Math.cos(this.time * 5 + phase);
            this.sprites.save(); this.sprites.translate(x, y); this.sprites.scale(Math.max(0.12, Math.abs(spin)), 1);
            this.sprites.dim(spin < 0); this.sprites.part('coin'); this.sprites.dim(false);
            this.sprites.restore();
            return;
        }
        this.pen.save(); this.pen.translate(x, y);
        drawCoinArt(this.art, this.time, phase);
        this.pen.restore();
    }
    private drawBoulder(s: GameSim): void {
        const bx = this.boulderVisX, wx = this.scrollX+bx;
        if (!stoneInView(bx,PLAYER_SCREEN_X,this.zoom)) return;
        const contact = stoneContact(s,wx);
        if (contact.grounded) drawWaysideShade(this.sprites,s,contact.x,this.scrollX,this.camY,STONE_RADIUS*.69,4.5,.48);
        drawChasingStone(this.sprites,bx,this.SY(contact.centerY),this.boulderRoll);
    }
    // ---- 有零件贴图就用贴图拼装(rig), 没有就退回矢量画法(art) ----
    private cBike(color: string, id: string, bob: number): void {
        if (!rigBike(this.sprites, { id, wheelA: this.wheelA, bob, compress: 0 })) artBike(this.art, { color, id, wheelA: this.wheelA, bob });
    }
    private cRider(hx: number, hy: number, pose: RiderPose): void {
        if (pose.mode === 'carried' || !rigRider(this.sprites, hx, hy, { ...pose, mode: pose.mode })) artRider(this.art, hx, hy, pose);
    }
    private riderPose(s: GameSim, mode: RiderPose['mode']): RiderPose {
        return {
            outfit: this.wear['rider'] ?? null, t: this.time, mode,
            lean: Math.max(0, Math.min(1, ((s.speedNow || 500) - 450) / 400)),
            tuck: this.tuck,
            absorb: landingLoad(this.landT,this.landK),
            flail: this.dying || s.falling ? 1 : this.crashT > 0 ? Math.min(1, this.crashT / 0.4) : 0,
            air: s.flying ? 0 : this.airPose,
            downhill: s.grounded ? Math.max(0, Math.min(1, (this.visAngle - 0.3) / 0.25)) : 0,
            // 巨石追得紧时每隔两秒多扭头往后瞄一眼
            look: this.running && s.grounded && !s.mount.animal && this.crashT <= 0 && (s.chaser.warned || s.chaser.distance < 190) && this.time % 2.3 < 0.7 ? Math.sin(((this.time % 2.3) / 0.7) * Math.PI) : 0,
        } as RiderPose;
    }
    /** 腾空时后轮甩出一道白色弧线(越旧越细越淡)。 */
    private drawTrail(s: GameSim): void {
        if (this.running && !s.grounded && !s.flying && !s.falling && !s.ridingElephant) {
            const g = bikeGeometry(s.bike.id), axle = ridePoint(rideFrame(s,this.visAngle,this.fallT,this.crashT),g.rear,-g.tyre);
            this.trail.push({x:s.x+axle.x,y:s.y+axle.y,life:.35});
        }
        for (let i = 1; i < this.trail.length; i++) {
            const a0 = this.trail[i - 1], a1 = this.trail[i], k = a1.life / 0.35;
            this.pen.line(this.SX(a0.x), this.SY(a0.y), this.SX(a1.x), this.SY(a1.y), `rgba(255,255,255,${(k * 0.55).toFixed(2)})`, 2 + k * 5);
        }
    }
    /** 摔了一跤: 头顶转一圈小星星(转晕了), 慢慢淡出。 */
    private drawDazeStars(cx: number, cy: number): void {
        const p = this.pen, n = 4;
        p.alpha = Math.min(1, this.dazeT / 0.4);
        for (let i = 0; i < n; i++) {
            const ph = this.time * 7 + (i * Math.PI * 2) / n, front = Math.sin(ph) > 0, r = front ? 7 : 5.5;
            p.save(); p.translate(cx + Math.cos(ph) * 20, cy + Math.sin(ph) * 6); p.rotate(this.time * 5 + i);
            p.fill = front ? '#ffe14d' : '#f2c52c'; p.strokeStyle = '#9a6a00'; p.lineWidth = 0.8;
            p.beginPath();
            for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, aa = (k * Math.PI) / 5 - Math.PI / 2; if (k === 0) p.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); else p.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
            p.closePath(); p.doFill(); p.doStroke();
            p.restore();
        }
        p.alpha = 1;
    }
    drawPostcardRider(p: SpritePainter, s: GameSim): void {
        const frame = presentedRideFrame(s,rideFrame(s,this.visAngle,this.fallT,this.crashT),this.rideRotation);
        drawRideActors(p, s, frame, this, { ...this.riderPose(s, 'bike'), mode: 'bike' }, this.wear);
    }

    private drawPlayer(s: GameSim): void {
        if (this.squashed) return;
        const p = this.pen;
        const frame = presentedRideFrame(s,rideFrame(s,this.visAngle,this.fallT,this.crashT),this.rideRotation);
        const pose = this.riderPose(s,'bike');
        drawRideGroundShadow(this.sprites,s,frame,this,PLAYER_SCREEN_X,this.camY,pose.air ?? 0);
        p.save();
        p.translate(PLAYER_SCREEN_X+frame.x,this.SY(s.y)+frame.y); p.rotate(frame.angle); p.scale(frame.size,frame.size);
        if (s.graceT > 0 && Math.floor(this.time * 14) % 2 === 0) p.alpha = 0.35;
        drawRideActors(this.sprites,s,frame,this,{...pose,mode:'bike'},this.wear,this.tod.night);
        if (s.canFlip && s.mount.dogShield) drawRideShield(this.sprites,this.time,true);
        if (s.shield) drawRideShield(this.sprites,this.time,false);
        p.restore();
        if (s.flying && this.running) {
            const left = Math.max(0, s.mount.timeLeftSec / eagleFlightSec);
            p.strokeStyle = left < 0.25 ? '#ff6b6b' : '#ffffff'; p.lineWidth = 4;
            p.beginPath();
            const cx = PLAYER_SCREEN_X, cy = this.SY(rideRenderY(s)) - 145 * PLAYER_ART_SCALE;
            for (let i = 0; i <= 20; i++) {
                const ang = -Math.PI / 2 + (i / 20) * left * Math.PI * 2;
                if (i === 0) p.moveTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10); else p.lineTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10);
            }
            p.doStroke();
        }
    }
    /** 开始结束动画: 人和车被撞飞(gap = 从车上脱开往下掉)。 */
    startWreck(s: GameSim, gap: boolean): void {
        const r0 = this.visAngle + Math.min(1.1, this.fallT * 2.2); // 接着掉崖时车头往下栽的角度继续翻
        this.wreck = gap
            ? [{ kind: 'bike', x: s.x, y: s.y, vx: 60, vy: s.vy, rot: r0, vr: 3 }, { kind: 'rider', x: s.x - 10, y: s.y - 40, vx: -30, vy: s.vy - 200, rot: r0, vr: -5 }]
            : [{ kind: 'bike', x: s.x, y: s.y, vx: 520, vy: -620, rot: 0, vr: 9 }, { kind: 'rider', x: s.x - 10, y: s.y - 40, vx: 380, vy: -900, rot: 0, vr: -12 }];
    }
    stepWreck(dt: number): void {
        for (const w of this.wreck ?? []) { w.x += w.vx * dt; w.y += w.vy * dt; w.vy += 1800 * dt; w.rot += w.vr * dt; }
    }
    private drawWreck(s: GameSim): void {
        if (!this.wreck) return;
        const p = this.pen;
        for (const w of this.wreck) {
            p.save(); p.translate(this.SX(w.x), this.SY(w.y) - 26); p.rotate(w.rot); p.translate(0, 26); p.scale(PLAYER_ART_SCALE,PLAYER_ART_SCALE);
            if (w.kind === 'bike') this.cBike(s.bike.color, s.bike.id, 0);
            else this.cRider(0, 0, { ...this.riderPose(s, 'bike'), flail: 1, tuck: 0.3 });
            p.restore();
        }
    }
    /** 下车的动物: 猫狗往回跑, 老鹰飞走, 大象慢慢走开。 */
    private drawRunaways(): void {
        const p = this.pen;
        for (const r of this.runaways) {
            const x = this.SX(r.x), y = this.SY(r.y);
            if (x < -120 || x > this.W + 120) continue;
            p.save(); p.translate(x, y); p.alpha = Math.min(1, r.life / 0.4);
            if (r.animal === 'boar') {
                p.translate(0, -12); p.rotate(r.spin ?? 0); p.translate(0, 12); p.scale(-1, 1); this.drawBoar(0, false);
            } else drawLeavingCompanion(this.sprites,r,this.time,this.wear[r.animal]);
            p.restore();
        }
        p.alpha = 1;
    }
    /** 前景: 屏幕底部飞快掠过的一丛丛草(3-4 片叶子散开, 随风摆), 增强速度感。 */
    private drawForeground(s: GameSim): void {
        const dark = mixHex(this.pal.grassDark, '#283d34', .52);
        const pivotY = this.SY(rideRenderY(s)), zoom = this.zoom;
        const road = (x: number) => {
            const wx = this.scrollX + PLAYER_SCREEN_X + (x - PLAYER_SCREEN_X) / zoom;
            return pivotY + (this.SY(s.groundY(wx)) - pivotY) * zoom;
        };
        drawVergeLeaves(this.art, this.scrollX, this.W, this.H, this.time, dark, mixHex(dark, this.pal.grass, .42), road);
    }
    private drawParticles(): void {
        const p = this.pen;
        // 重落地的冲击波(地面上荡开一圈)
        for (const r of this.rings) {
            const k = 1 - r.life / 0.45;
            p.strokeStyle = `rgba(255,245,220,${(0.7 * (1 - k)).toFixed(2)})`; p.lineWidth = 4 * (1 - k) + 1;
            p.beginPath(); p.ellipse(this.SX(r.x), this.SY(r.y), 10 + k * 70, 3 + k * 10, r.rot); p.doStroke();
        }
        for (const q of this.particles) {
            const x = this.SX(q.x), y = this.SY(q.y);
            if (x < -60 || x > this.W + 60) continue;
            p.alpha = Math.max(0, Math.min(1, q.life / q.max)) * (q.kind === 'dust' ? 0.7 : 1);
            if (q.material) { drawTrailFragment(this.art, q.material, q, x, y, this.tod.night); continue; }
            if (q.kind === 'debris') {
                p.save(); p.translate(x, y); p.rotate(q.rot); p.fillRect(-q.r, -q.r * 0.7, q.r * 2, q.r * 1.4, q.color); p.restore();
            } else {
                p.fillCircle(x, y, q.r, q.color);
            }
        }
        p.alpha = 1;
        for (const f of this.floaters) this.text(f.text, this.SX(f.x), this.SY(f.y), 18, f.color);
    }
    private drawSpeedLines(s: GameSim): void {
        drawTrailWind(this.art, this.W, this.H, this.scrollX, s.speedNow, this.boostT);
    }
    private drawDanger(s: GameSim): void {
        const d = s.chaser.distance;
        if (d > 170) return;
        const k = (1 - d / 170) * (this.motionPreference?.matches ? .8 : .75 + .25 * Math.sin(this.time * 12));
        if (this.sprites.has('ui-pursuit-edge')) {
            this.sprites.save(); this.sprites.fade(.45 * k);
            this.sprites.scale(260 / 64, this.H / 4); this.sprites.part('ui-pursuit-edge'); this.sprites.restore();
        }
        this.shake = Math.max(this.shake, 3 * k);
    }
}

/** 给新建节点设置 UI 层(在 Canvas 下才看得见)和尺寸。 */
export function makeNode(name: string, parent: Node, w = 0, h = 0): Node {
    const n = new Node(name);
    n.layer = parent.layer;
    parent.addChild(n);
    const t = n.addComponent(UITransform);
    if (w && h) t.setContentSize(w, h);
    return n;
}
