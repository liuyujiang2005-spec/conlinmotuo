// ============================================================================
// rig.ts — 角色“零件拼装 + 关节动画”（像皮影）。零件是 prototype/art/svg/ 里画好的图（规范见 prototype/art/SPEC.md）。
// 这里只算“每个零件放哪、转多少”，真正怎么画一张零件图由 PartPainter 决定：
//   浏览器原型 = Canvas drawImage；Cocos = Sprite 节点。所以两边动作一模一样。
// 坐标: 原点在角色脚下, 朝右, y 向下（跟 art.ts 一样）。缺零件时返回 false，调用方退回 art.ts 的矢量画法。
// ============================================================================
import type { Art2D } from './art';
import { BOAR_LEGS, boarHoof } from './boarGait';
import { bikeGeometry, TYRE_RADIUS } from './ridePose';

export interface PartPainter {
    has(name: string): boolean;
    save(): void;
    restore(): void;
    translate(x: number, y: number): void;
    rotate(rad: number): void;
    scale(x: number, y: number): void;
    /** 在当前变换下画一个零件（零件的枢轴点对准当前原点）。 */
    part(name: string): void;
    /** 远侧的手脚画暗一点（有立体感）。 */
    dim(on: boolean): void;
    fade?(opacity: number): void;
    /** 少量程序画的东西（围巾飘带等）。 */
    vec: Art2D;
}

function hasAll(p: PartPainter, names: string[]): boolean {
    for (const n of names) if (!p.has(n)) return false;
    return true;
}

/** 已知两端点和两节长度, 求中间关节(膝 / 肘)。bend = 1 往一侧弯, -1 往另一侧。 */
export function solveJoint(x0: number, y0: number, x2: number, y2: number, l1: number, l2: number, bend: number): [number, number] {
    const dx = x2 - x0, dy = y2 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const d = Math.min(len, l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / len, uy = dy / len;
    return [x0 + ux * a - uy * h * bend, y0 + uy * a + ux * h * bend];
}

// ------------------------------------------------------------------ 摩托
/** Fourteen tread blocks repeat every 26 degrees and twelve wire pairs every
 * 30 degrees. Fade them before they can run backwards on the next repaint. */
export function wheelExposure(sweep = 0): number {
    const k = Math.max(0,Math.min(1,(Math.abs(sweep)-.11)/.13));
    return k*k*(3-2*k);
}

export interface BikeRigLook { id: string; wheelA: number; exposure?: number; bob: number; /** 避震压缩 0-1(落地) */ compress: number }
/** Align a mechanical link from its chassis mount to the moving axle. */
function link(p: PartPainter, part: string, x: number, y: number, endX: number, endY: number,
    rest: number, axis: 'down' | 'left'): void {
    const dx = endX-x, dy = endY-y, length = Math.hypot(dx, dy);
    p.save(); p.translate(x,y);
    p.rotate(Math.atan2(dy,dx) - (axis === 'down' ? Math.PI/2 : Math.PI));
    const stretch = length/rest;
    p.scale(axis === 'left' ? stretch : 1, axis === 'down' ? stretch : 1);
    p.part(part); p.restore();
}
export function rigBike(p: PartPainter, b: BikeRigLook): boolean {
    const body = 'bike-' + b.id;
    if (!hasAll(p, [body, 'wheel', 'wheel-spokes', 'bike-fork', 'bike-shock', 'bike-swingarm'])) return false;
    // 每辆车可以有自己的轮子 / 前叉 / 后减震 / 后摇臂(文件名后面加 -车的id, 比如 wheel-spokes-gold); 没画就用共用的
    const own = (part: string): string => (p.has(part + '-' + b.id) ? part + '-' + b.id : part);
    const g = bikeGeometry(b.id), tyre = g.tyre / TYRE_RADIUS; // 轮子图按这辆车的轮子大小缩放
    const drop = b.bob + b.compress * 4.5;
    const squash = Math.min(.8, Math.max(0, b.compress)) * .5;
    const axleY = -g.tyre + squash;
    const exposure = b.exposure && p.has('wheel-rolling') ? b.exposure : 0;
    for (const x of [g.rear, g.front]) {
        p.save(); p.translate(x, axleY); p.scale(tyre * (1 + squash*.012), tyre * (1 - squash/g.tyre));
        p.part(own('wheel'));
        p.save(); p.rotate(b.wheelA);
        if (exposure > 0 && exposure < 1) {
            p.save(); p.fade?.(1-exposure); p.part(own('wheel-spokes')); p.restore();
            p.fade?.(exposure);
        }
        p.part(exposure > 0 ? own('wheel-rolling') : own('wheel-spokes')); p.restore();
        p.restore();
    }
    // 后减震下端挂在后轴前面 5、上面 3 的地方(标准车就是原来的 (-21, 轴高-3))
    const shockX = g.rear + 5, shockY = axleY - 3;
    link(p, own('bike-swingarm'), g.swing[0],g.swing[1]+drop,g.rear,axleY,23,'left');
    link(p, own('bike-shock'), g.shock[0],g.shock[1]+drop,shockX,shockY,16,'down');
    link(p, own('bike-fork'), g.fork[0],g.fork[1]+drop,g.front,axleY,28,'down');
    p.save(); p.translate(0,drop); p.part(body); p.restore();
    return true;
}

// ------------------------------------------------------------------ 骑手
export interface RiderRigPose {
    outfit: string | null;
    t: number;
    lean: number;
    tuck: number;
    absorb: number;
    flail: number;
    mode: 'bike' | 'elephant';
    /** Fraction of the transfer from the motor controls to the elephant saddle. */
    saddle?: number;
    /** 腾空 0-1: 从座位上站起来一点、身体后仰(越野车手的跳跃姿势)。 */
    air?: number;
    /** 陡下坡 0-1: 身体后仰压车尾。 */
    downhill?: number;
    /** Signed suspension and balance response, independent of grip or foot peg. */
    balance?: number;
    /** 这辆车的握把 / 脚踏位置和上身前倾(重型机车每种车型骑姿不同); 不给就是标准越野坐姿。 */
    reach?: { hand: readonly [number, number]; foot: readonly [number, number]; lean: number };
    /** Ground pitch carried briefly through takeoff; positive means downhill. */
    supportPitch?: number;
    /** Upward stroke of the elephant's supporting back, weighted through mounting. */
    saddleRise?: number;
    /** 回头看 0-1: 巨石追得紧时扭头往后瞄一眼(头左右翻过来, 中间压扁一下像在转头)。 */
    look?: number;
}
const OUTFIT_SUFFIX: Record<string, string> = {
    'rider-floral': 'floral', 'rider-explorer': 'explorer', 'rider-apron': 'apron', 'rider-songkran': 'songkran',
};
/** 两节布料在关节处叠画。伸手或抓握时保持末端与目标接触。 */
function riderLimb(p: PartPainter, upper: string, lower: string, x: number, y: number, endX: number, endY: number, length: number, bend: number): void {
    const span = Math.hypot(endX - x, endY - y);
    const reach = Math.max(length, span / 2 + 0.01);
    const [jx, jy] = solveJoint(x, y, endX, endY, reach, reach, bend);
    const scale = reach / length;
    p.save(); p.translate(x, y); p.rotate(Math.atan2(jy - y, jx - x)); p.scale(scale, 1); p.part(upper); p.restore();
    p.save(); p.translate(jx, jy); p.rotate(Math.atan2(endY - jy, endX - jx)); p.scale(scale, 1); p.part(lower); p.restore();
}

function riderBody(hipX: number, hipY: number, r: RiderRigPose) {
    const saddle = Math.max(0, Math.min(1,r.saddle ?? (r.mode === 'elephant' ? 1 : 0)));
    const air = (r.air ?? 0) * (1 - r.tuck);
    const downhill = r.downhill ?? 0;
    const glance = Math.max(0, Math.min(1, r.look ?? 0));
    const breath = Math.sin(r.t * (3.9 - .7*saddle));
    const balance = r.balance ?? 0;
    const pitch = (r.supportPitch ?? 0) * (1 - r.flail) * (1 - r.tuck);
    const rise = r.saddleRise ?? 0;
    const lean = (.5 - .37*saddle) + (r.reach?.lean ?? 0) * (1 - saddle) + r.lean * .21 + r.tuck * .49
        + r.absorb * .30 + air * .12 - downhill * .27 - glance * .11
        + breath * .018 + balance * .079 - pitch * saddle * .24 + rise * .045
        + Math.sin(r.t * 17) * r.flail * .27;
    const hx = hipX - 1.6 - balance*.92 - downhill * 3.2 + air * 2.1 - r.tuck * 2.2 - r.absorb * 1.5;
    const hy = hipY + .35 + balance*.76 + r.absorb * .7 - (6.4 - 5*saddle)*air + r.tuck + rise*.7;
    const sx = hx + Math.sin(lean) * 19.7, sy = hy - Math.cos(lean) * 19.7;
    const nx = sx + Math.cos(lean) * 1.95 + Math.sin(lean), ny = sy - Math.cos(lean) * 1.9;
    return { saddle, air, glance, pitch, rise, lean, hx, hy, sx, sy, nx, ny };
}

/** The outer seam of the rider’s far shoulder, behind the helmet and scarf. */
export function riderShoulder(hipX: number, hipY: number, pose: RiderRigPose) {
    const { hx, hy, lean } = riderBody(hipX, hipY, pose);
    const c = Math.cos(lean), sn = Math.sin(lean);
    return { x: hx - 6.7*c + 19*sn, y: hy - 6.7*sn - 19*c };
}

/** 车架上的把手和脚踏是固定支点。颠簸、入弯和腾空由胯、肩和屈肘吸收。 */
export function rigRider(p: PartPainter, hipX: number, hipY: number, r: RiderRigPose): boolean {
    const suf = (r.outfit && OUTFIT_SUFFIX[r.outfit]) || 'default';
    const legs = suf === 'explorer' ? 'khaki' : 'jeans';
    const torso = 'rider-torso-' + suf, sleeve = 'rider-upperarm-' + suf;
    const thigh = 'rider-thigh-' + legs, shin = 'rider-shin-' + legs;
    if (!hasAll(p, ['rider-head', torso, sleeve, 'rider-forearm', thigh, shin])) return false;

    const { saddle, air, glance, pitch, rise, lean, hx, hy, sx, sy, nx, ny } = riderBody(hipX, hipY, r);

    // 摩托上的握把 / 脚踏按车型来(reach), 骑大象时(saddle=1)过渡到大象背上的姿势
    const [fx, fy] = r.reach?.foot ?? [6.8, 17.4], [ax, ay] = r.reach?.hand ?? [23, -10];
    let footX = hipX + fx + (.5 - fx)*saddle + rise*1.3, footY = hipY + fy + (20 - fy)*saddle - rise*.9;
    let handX = hipX + ax + (14 - ax)*saddle, handY = hipY + ay + (-7 - ay)*saddle;
    footX += Math.sin(r.t * 18) * 6 * r.flail;
    footY -= Math.abs(Math.cos(r.t * 16)) * 6 * r.flail;
    handX += Math.sin(r.t * 21) * 7 * r.flail;
    handY -= (6 + Math.sin(r.t * 14) * 3) * r.flail;

    if (saddle > 0 && p.has('elephant-handhold')) {
        p.save(); p.fade?.(saddle); p.translate(hipX,hipY); p.part('elephant-handhold'); p.restore();
    }
    p.dim(true);
    riderLimb(p, thigh, shin, hx + 1.6, hy, footX + 4.2, footY - 2.3, 12, -1);
    riderLimb(p, sleeve, 'rider-forearm', sx + 1.5, sy + .7, handX + 3.2, handY - .8, 10.5, 1);
    p.dim(false);
    scarf(p.vec, nx - 2, ny + 1.3, r.t, r.lean, air);
    p.save(); p.translate(hx, hy); p.rotate(lean); p.part(torso);
    if (p.has('rider-acc-' + suf)) p.part('rider-acc-' + suf);
    p.restore();
    riderLimb(p, thigh, shin, hx - .5, hy, footX, footY, 12, -1);

    p.save(); p.translate(nx - glance * 1.25, ny);
    p.rotate(lean * .13 - .045 - glance * .11 - pitch*(.34+.13*saddle) + r.flail * Math.sin(r.t * 17 - .8) * .1);
    // 转头途中先露出后脑壳，头盔始终保有体积。
    const facing = Math.cos(glance * Math.PI);
    const rearVisible = glance > 0 && p.has('rider-head-turn');
    if (rearVisible) {
        p.save(); p.scale(.65 + .34 * Math.sin(glance * Math.PI), 1); p.part('rider-head-turn'); p.restore();
    }
    if (!rearVisible || Math.abs(facing) > .17) {
        p.scale(facing, 1); p.part('rider-head');
    }
    p.restore();
    riderLimb(p, sleeve, 'rider-forearm', sx, sy, handX, handY, 10.5, 1);
    return true;
}

function scarf(a: Art2D, x: number, y: number, t: number, lean: number, air: number): void {
    const fold = Math.sin(t * 8.2);
    const tip = Math.sin(t * 8.2 - 1.55) * 2.2 - 2 - 2 * lean - air * 1.5;
    a.save(); a.translate(x, y);
    a.beginPath(); a.moveTo(1, -1.4);
    a.quadraticCurveTo(-4, -3, -10, -2.1 + fold * 1.6);
    a.quadraticCurveTo(-17, .6 + fold, -26, tip - 2);
    a.quadraticCurveTo(-24, tip + .8, -20, tip + 1.7);
    a.quadraticCurveTo(-15, 2.2 + fold * 1.9, -9.3, .65 + fold * 1.5);
    a.quadraticCurveTo(-4, -.1, 1.2, 2.2); a.closePath();
    a.setFill('#edbc51'); a.fill(); a.setStroke('#835f35', .75); a.stroke();
    a.beginPath(); a.moveTo(-25.4, tip - 1.6);
    a.quadraticCurveTo(-18, tip + .4, -11, -.9 + fold * 1.4);
    a.quadraticCurveTo(-18, 1.8 + fold, -21, tip + 1.15); a.closePath();
    a.setFill('#c98d3c'); a.fill();
    a.restore();
}

// ------------------------------------------------------------------ 猫
/** During stance the paw moves backwards at exactly the animal's speed.
 * The Hermite recovery meets that velocity at both ends for a soft toe-off. */
function footfall(cycle: number, stride: number, stance: number, lift: number): [number, number, number] {
    const t = cycle - Math.floor(cycle), reach = stride*stance*.5;
    if (t <= stance) return [reach - t*stride, 0, 0];
    const u = (t-stance)/(1-stance), swing = Math.sin(u*Math.PI);
    const x = -reach + 2*reach*u*u*(3-2*u) - stride*(1-stance)*u*(1-u)*(1-2*u);
    return [x, -lift*swing*swing, swing*(2*u-1)];
}

export const CAT_STRIDE = 42, DOG_STRIDE = 54, ELEPHANT_STRIDE = 118;
function runningPaws(p: PartPainter, species: 'cat' | 'dog', phase: number, far: boolean, bob: number, spring?: number): void {
    const cat = species === 'cat', length = cat ? 13.5 : 16.5;
    for (const hind of [true, false]) {
        const cycle = phase/(2*Math.PI) + (far ? .14 : 0) + (hind ? 0 : .46);
        let [step,lift] = footfall(cycle,cat ? CAT_STRIDE : DOG_STRIDE,.38,cat ? 6.5 : 6);
        if (spring !== undefined) {
            const gather = Math.sin(Math.PI*spring);
            const lag = far ? 2 : 0;
            // Hind feet trail on launch then tuck beneath the belly. Forepaws
            // reach for the rim/seat as it comes under the animal.
            step = hind ? -11 + 16*spring + lag : 6 + 8*spring - lag;
            lift = hind ? -8*gather : -4.5*gather - 2*(1-spring);
        }
        const x = hind ? (cat ? -8 : -10) : (cat ? 7 : 9);
        const angle = -Math.atan2(step, length + bob + lift);
        p.save(); p.translate(x+(far ? 1 : 0),-length);
        p.rotate(angle);
        p.scale(1,Math.hypot(step,length+bob+lift)/length);
        p.part(species + (hind ? '-hindleg' : '-foreleg')); p.restore();
    }
}

export type CatRigPose = 'sit' | 'run';
export interface SeatBrace { pitch: number; load: number }
const resting: SeatBrace = {pitch:0, load:0};
export function rigCat(p: PartPainter, t: number, pose: CatRigPose, wear: string | null, wind = 0, gait?: number, spring?: number, brace = resting): boolean {
    const run = pose === 'run';
    const body = run ? 'cat-body-run' : 'cat-body';
    if (!hasAll(p, [body, 'cat-head', 'cat-tail']) ||
        (run && !hasAll(p, ['cat-foreleg', 'cat-hindleg']))) return false;
    const neck: [number, number] = run ? [10, -13] : [4, -17];
    const tail: [number, number] = run ? [-11, -10] : [-8, -6];
    const stride = gait ?? t*12.4;
    const breath = Math.sin(t * 2.9);
    const bob = spring !== undefined ? 2*Math.sin(spring*Math.PI) : run ? (1 - Math.cos(stride * 2)) * .95 : 0;
    p.save();
    p.translate(0, -bob);
    const height = run ? 1 : 1 + breath * .013;
    const crouch = run ? height : height - brace.load * .083;
    p.scale(1, crouch);
    if (run) {
        p.dim(true); runningPaws(p, 'cat', stride, true, bob, spring); p.dim(false);
        runningPaws(p, 'cat', stride, false, bob, spring);
    }
    p.save(); p.translate(tail[0], tail[1]);
    p.rotate(spring !== undefined ? -1.17 + .54*spring : run ? -.86 + Math.sin(stride - .6) * .19 : -.08 + Math.sin(t * 1.8) * .19 + Math.sin(t * 3.3) * .06 - brace.pitch*.24 - brace.load*.13);
    p.part('cat-tail'); p.restore();
    p.part(body);
    const vest = run ? 'cat-vest-run' : 'cat-vest';
    if (wear === 'cat-vest' && p.has(vest)) p.part(vest);
    // A short attentive glance interrupts the slower seated breathing.
    const glance = Math.max(0, Math.cos(t * 1.11)) ** 8;
    p.save(); p.translate(neck[0] - brace.load*.85, neck[1] + brace.load*.68);
    if (brace.load) p.scale(1,height/crouch); // Flex at the legs without flattening the skull or glasses.
    p.rotate(run ? .16 + Math.sin(stride - .45) * .06 : -.16 * glance - wind * .12 + breath * .025 + brace.pitch*.60 - brace.load*.075);
    p.part('cat-head');
    if (!run && Math.cos(t * 1.82) < -.983 && p.has('cat-blink')) p.part('cat-blink');
    if ((wear === 'cat-bandana' || wear === 'cat-glasses') && p.has(wear)) p.part(wear);
    p.restore();
    p.restore();
    return true;
}

// ------------------------------------------------------------------ 狗
export type DogRigPose = 'sit' | 'run';
export function rigDog(p: PartPainter, t: number, pose: DogRigPose, wear: string | null, wind = 0, gait?: number, spring?: number, brace = resting): boolean {
    const run = pose === 'run';
    const body = run ? 'dog-body-run' : 'dog-body';
    if (!hasAll(p, [body, 'dog-head', 'dog-jaw', 'dog-tail']) ||
        (run && !hasAll(p, ['dog-foreleg', 'dog-hindleg']))) return false;
    const neck: [number, number] = run ? [13, -18] : [8, -22];
    const tail: [number, number] = run ? [-12, -14] : [-10, -16];
    const stride = gait ?? t*10.6;
    const pant = .5 + .5 * Math.sin(t * 7.3);
    const bob = spring !== undefined ? 1.5*Math.sin(spring*Math.PI) : run ? (1 - Math.cos(stride * 2)) * .72 : 0;
    p.save(); p.translate(0, -bob);
    const height = run ? 1 : 1 + pant * .012;
    const crouch = run ? height : height - brace.load * .103;
    p.scale(1, crouch);
    if (run) {
        p.dim(true); runningPaws(p, 'dog', stride, true, bob, spring); p.dim(false);
        runningPaws(p, 'dog', stride, false, bob, spring);
    }
    p.save(); p.translate(tail[0], tail[1]);
    p.rotate(spring !== undefined ? -.39+.65*spring : Math.sin(t * 9.4) * (.18 + .11 * Math.sin(t * 1.7)) - brace.pitch*.23 + brace.load*.19);
    p.part('dog-tail'); p.restore();
    p.part(body);
    if (wear === 'dog-cape' && p.has('dog-cape')) { p.save(); p.rotate(Math.sin(t * 15) * 0.03); p.part('dog-cape'); p.restore(); }
    p.save(); p.translate(neck[0] - brace.load, neck[1] + brace.load * .95);
    if (brace.load) p.scale(1,height/crouch);
    p.rotate(run ? .08 + .075 * Math.sin(stride - .75) : Math.sin(t * 2) * .07 - wind * .1 + brace.pitch*.66 - brace.load*.11);
    p.save(); p.translate(2, -5); p.rotate(.18 * pant - .06); p.translate(-2, 5); p.part('dog-jaw'); p.restore();
    p.part('dog-head');
    if ((wear === 'dog-bandana' || wear === 'dog-collar') && p.has(wear)) p.part(wear);
    p.restore();
    p.restore();
    return true;
}

// ------------------------------------------------------------------ 老鹰
/** 飞行(抓着人): flap = 扇翅相位。 */
export function eagleWingPhase(time: number): number { return time * 14; }

export function rigEagle(p: PartPainter, flap: number, wear: string | null, fold = 0): boolean {
    const wing = wear === 'eagle-gold' && p.has('eagle-wing-gold') ? 'eagle-wing-gold' : 'eagle-wing';
    if (!hasAll(p, ['eagle-body', wing])) return false;
    const mantle = wing === 'eagle-wing-gold' ? 'eagle-inner-wing-gold' : 'eagle-inner-wing';
    // On recovery the wrist folds in as the shoulder is already rising.
    // Primaries open late on the power stroke, and the far wing is foreshortened.
    const hasMantle = p.has(mantle);
    p.save(); p.rotate(-.51*fold);
    function stroke(phase: number, far: boolean): void {
        const beat = Math.sin(phase), recovery = .5+.5*Math.cos(phase-.32);
        p.save(); p.translate(far ? -.4 : -2,-15);
        p.rotate((.17 + beat*(far ? .76 : .99) + (far ? .3 : 0))*(1-fold) - .33*fold);
        p.scale(1-fold*.41,1-fold*.23);
        if (far) p.scale(.76,.84);
        if (hasMantle) {
            p.save(); p.translate(-13.4,-4.5);
            p.rotate(-.12 + .54*recovery-.15*Math.sin(phase-.75) - .3*fold);
            p.scale(.83-.20*recovery,.80+.12*beat);
            p.part(wing); p.restore(); p.part(mantle);
        } else {
            p.scale(.99+.09*Math.cos(phase-.45),.88+.14*beat); p.part(wing);
        }
        p.restore();
    }
    p.dim(true); stroke(flap-.09,true); p.dim(false);
    p.part('eagle-body');
    if (wear === 'eagle-band' && p.has('eagle-band')) p.part('eagle-band');
    stroke(flap,false); p.restore();
    return true;
}
export function rigEaglePerched(p: PartPainter, t: number, wear: string | null = null, brace = resting): boolean {
    if (!hasAll(p, ['eagle-perched', 'eagle-perched-head'])) return false;
    const breath = Math.sin(t * 2.1);
    const survey = Math.max(0, Math.sin(t * 1.15 - .5)) ** 5;
    p.save();
    const height = 1 + breath * .009, crouch = height - brace.load * .09;
    p.scale(1, crouch);
    p.part('eagle-perched');
    if (wear === 'eagle-gold' && p.has('eagle-folded-gold')) p.part('eagle-folded-gold');
    // Keep the feet and folded wing planted while the head scans below the perch.
    p.translate(3.45 + survey * .9 + brace.pitch*.85, -21.1 + survey * .6 + brace.load*.68);
    if (brace.load) p.scale(1,height/crouch);
    p.rotate(survey * .21 - .045 - brace.pitch*.88 + brace.load*.07);
    p.translate(-6, 14);
    p.part('eagle-perched-head');
    if (wear === 'eagle-band' && p.has('eagle-band')) p.part('eagle-band');
    p.restore();
    return true;
}

// ------------------------------------------------------------------ 大象
export function elephantSaddle(walk: number, air: number): number {
    return -62 - (1-Math.cos(walk*2))*(1-air)*1.05 + air*.8;
}

/** The foot contact and its shadow use the same planted and swinging toe. */
export function elephantToe(walk: number, air: number, hipX: number, offset: number, hind: boolean) {
    const [step, lift, roll] = footfall(walk/(2*Math.PI)+offset, ELEPHANT_STRIDE, .37, 8.7);
    return { x: hipX + step*(1-air*.78) + air*(hind ? -9 : 13),
        y: lift - air*(hind ? 7.5 : 5.5), angle: roll*.19 + air*.13 };
}

/** Hooves have world-locked support phases; the flexible knees and broad
 * toes recover on separate joints. Near feet pass outside the shaded far pair. */
export function rigElephant(p: PartPainter, t: number, walk: number, wear: string | null, trunkUp = 0, air = 0): boolean {
    if (!hasAll(p, ['elephant-body','elephant-head','elephant-ear','elephant-trunk','elephant-trunk-mid',
        'elephant-trunk-tip','elephant-leg','elephant-hindleg','elephant-calf','elephant-foot'])) return false;
    const bob = -62-elephantSaddle(walk,air);
    function leg(hipX: number, offset: number, hind: boolean): void {
        const { x: toeX, y: toeY, angle } = elephantToe(walk, air, hipX, offset, hind);
        const hipY = -30-bob, ankleY = toeY-4;
        const length = Math.max(17.4,Math.hypot(toeX-hipX,ankleY-hipY)/2+.02);
        const [kx,ky] = solveJoint(hipX,hipY,toeX,ankleY,length,length,hind ? -1 : 1);
        link(p,hind ? 'elephant-hindleg' : 'elephant-leg',hipX,hipY,kx,ky,17,'down');
        link(p,'elephant-calf',kx,ky,toeX,ankleY,15,'down');
        p.save(); p.translate(toeX,toeY); p.rotate(angle);
        p.part('elephant-foot'); p.restore();
    }
    p.dim(true); leg(-18,.50,true); leg(23,.69,false); p.dim(false);
    leg(-24,0,true); leg(17,.19,false);
    p.save(); p.translate(0,-bob);
    p.part('elephant-body');
    if (wear === 'elephant-blanket' && p.has('elephant-blanket')) p.part('elephant-blanket');
    p.restore();

    p.save(); p.translate(30,-50-bob); p.rotate(Math.sin(walk-.8)*.051*(1-air) - trunkUp*.075);
    p.save(); p.translate(12,6);
    p.rotate(Math.sin(walk-.85)*.095*(1-air) - trunkUp*.67);
    p.part('elephant-trunk');
    p.translate(0,13); p.rotate(Math.sin(walk-1.45)*.115 - trunkUp*.84);
    p.part('elephant-trunk-mid');
    p.translate(-.65,13.45); p.rotate(Math.sin(walk-2.05)*.16 - trunkUp*1.13);
    p.part('elephant-trunk-tip'); p.restore();
    p.part('elephant-head');
    if (wear === 'elephant-headdress' && p.has('elephant-headdress')) p.part('elephant-headdress');
    const earFlick = Math.max(0,Math.sin(t*1.85))**6;
    p.save(); p.translate(-4,-2);
    p.scale(1-earFlick*.27,1); p.rotate(-.16*earFlick+.035*Math.sin(walk-.5));
    p.part('elephant-ear'); p.restore(); p.restore();
    return true;
}

// ------------------------------------------------------------------ 野猪
export function rigBoar(p: PartPainter, t: number, charging: boolean, cycle = t * 14 / (2 * Math.PI), tilt = 0): boolean {
    if (!hasAll(p, ['boar-body', 'boar-leg'])) return false;
    const stride = cycle * 2 * Math.PI;
    const beat = Math.sin(stride);
    const bob = charging ? (1 - Math.cos(stride * 2)) * .86 : .45 * Math.sin(t * 2.9);
    const leg = (i: number): void => {
        const x = BOAR_LEGS[i][0];
        const hoof = charging ? boarHoof(i, cycle, tilt) : {x:x + .55, y:0};
        const dx = hoof.x - x, dy = hoof.y + 14 + bob;
        p.save(); p.translate(x, -14 - bob);
        p.rotate(-Math.atan2(dx, dy)); p.scale(i > 1 ? 1.14 : 1, Math.hypot(dx, dy) / 14.5);
        p.part('boar-leg'); p.restore();
    };
    p.dim(true); leg(1); leg(3); p.dim(false);
    leg(0); leg(2);
    p.save();
    p.translate(0, -bob);
    p.rotate(charging ? -.035 + beat * .058 : -.018 + .025 * Math.sin(t * 2.2));
    p.part('boar-body'); p.restore();
    return true;
}

/** 老鹰松爪后先掠过骑手背后，再把爪子落在车尾。elapsed 使用游戏内时间，暂停时保持当前姿势。 */
export function eagleSeatPose(elapsed: number, seatBob: number, flap: number) {
    const t = Math.max(0, Math.min(1, elapsed / 0.58));
    const glide = t * t * (3 - 2 * t);
    const arc = Math.sin(Math.PI * glide);
    const lift = -83 + Math.sin(flap) * 1.5;
    const fold = Math.max(0, Math.min(1, (t - 0.62) / 0.32));
    return {
        x: -16 - 16 * glide - 11 * arc,
        y: lift + (-38 + seatBob - lift) * glide - 9 * arc,
        scale: 1.15 - 0.15 * glide,
        fold: fold * fold * (3 - 2 * fold),
    };
}

/** 从当帧的栖落位置起飞。贴坡时坐标绕轮底转，腾空翻转时绕车身中心转。 */
export function eagleTakeoffOffset(elapsed: number, time: number, grounded: boolean, bikeAngle: number, flipDegrees: number) {
    const pose = eagleSeatPose(elapsed, grounded ? Math.sin(time * 38) : 0, time * 14);
    const angle = bikeAngle - flipDegrees * Math.PI / 180;
    const pivotY = grounded ? 0 : -26;
    const y = pose.y - pivotY;
    return {
        x: pose.x * Math.cos(angle) - y * Math.sin(angle),
        y: pivotY + pose.x * Math.sin(angle) + y * Math.cos(angle),
    };
}
