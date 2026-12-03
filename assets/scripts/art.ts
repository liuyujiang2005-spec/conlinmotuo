// ============================================================================
// art.ts — 角色美术(矢量卡通): 骑手、摩托、猫、狗、老鹰、大象、野猪。
// 只依赖一个极简画笔接口 Art2D: 浏览器原型用 Canvas 2D 实现它, Cocos 用 Pen(Graphics)实现它,
// 所以两边画出来的角色一模一样, 只写一份。
// 约定: 原点在角色脚下(地面接触点), 朝右, y 向下(跟屏幕一致)。t = 时间(秒), 用来做动画。
// ============================================================================

import { BOAR_LEGS, boarHoof } from './boarGait';

export interface Art2D {
    save(): void;
    restore(): void;
    translate(x: number, y: number): void;
    rotate(rad: number): void;
    scale(x: number, y: number): void;
    setFill(css: string): void;
    setStroke(css: string, width: number): void;
    beginPath(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
    closePath(): void;
    /** 加一个闭合的椭圆子路径(可旋转)。 */
    ellipse(cx: number, cy: number, rx: number, ry: number, rot: number): void;
    fill(): void;
    stroke(): void;
}

const OUT = 'rgba(28,18,10,0.75)';

// ------------------------------------------------------------------ 小工具
function shade(hex: string, k: number): string {
    // k < 0 变暗, k > 0 变亮
    const p = (i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    const c = (v: number): string => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0');
    return '#' + c(p(0)) + c(p(1)) + c(p(2));
}
function ell(a: Art2D, cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0, outline = true, lw = 1.5): void {
    a.beginPath(); a.ellipse(cx, cy, rx, ry, rot); a.setFill(fill); a.fill();
    if (outline) { a.setStroke(OUT, lw); a.stroke(); }
}
function poly(a: Art2D, pts: number[], fill: string, outline = true, lw = 1.5): void {
    a.beginPath(); a.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) a.lineTo(pts[i], pts[i + 1]);
    a.closePath(); a.setFill(fill); a.fill();
    if (outline) { a.setStroke(OUT, lw); a.stroke(); }
}
/** 粗线段(圆头): 用描边 + 两端圆点拼出来(Cocos Graphics 没有圆线帽)。 */
function seg(a: Art2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string, outline = true): void {
    if (outline) {
        a.beginPath(); a.moveTo(x0, y0); a.lineTo(x1, y1); a.setStroke(OUT, w + 2.4); a.stroke();
        ell(a, x0, y0, (w + 2.4) / 2, (w + 2.4) / 2, OUT, 0, false);
        ell(a, x1, y1, (w + 2.4) / 2, (w + 2.4) / 2, OUT, 0, false);
    }
    a.beginPath(); a.moveTo(x0, y0); a.lineTo(x1, y1); a.setStroke(color, w); a.stroke();
    ell(a, x0, y0, w / 2, w / 2, color, 0, false);
    ell(a, x1, y1, w / 2, w / 2, color, 0, false);
}
/** 两节的肢体(大臂+小臂 / 大腿+小腿)。 */
function limb(a: Art2D, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w0: number, w1: number, color: string): void {
    seg(a, x0, y0, x1, y1, w0, color);
    seg(a, x1, y1, x2, y2, w1, color);
}
/** 已知两端点和两节长度, 求中间关节(膝 / 肘)。bend = 1 往一侧弯, -1 往另一侧。 */
function joint(x0: number, y0: number, x2: number, y2: number, l1: number, l2: number, bend: number): [number, number] {
    const dx = x2 - x0, dy = y2 - y0;
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
    return [x0 + ux * a - uy * h * bend, y0 + uy * a + ux * h * bend];
}

// ------------------------------------------------------------------ 摩托
export interface BikeLook { color: string; id: string; wheelA: number; exposure?: number; bob: number }

function wheel(a: Art2D, x: number, y: number, r: number, ang: number, exposure = 0): void {
    ell(a, x, y, r, r, '#1c1c1c', 0, true, 1.2);
    // Individual tread blocks resolve through a short exposure.
    const tread = `rgba(46,46,46,${1-exposure})`;
    for (let k = 0; k < 14 && exposure < 1; k++) {
        const t = ang + (k / 14) * Math.PI * 2;
        ell(a, x + Math.cos(t) * (r - 0.5), y + Math.sin(t) * (r - 0.5), 2.2, 1.4, tread, t, false);
    }
    ell(a, x, y, r - 4.5, r - 4.5, '#3a3a3a', 0, false);
    ell(a, x, y, r - 5.5, r - 5.5, '#b9bcc0', 0, false);
    ell(a, x, y, r - 7, r - 7, '#3a3a3a', 0, false);
    const wire = `rgba(215,217,220,${1-exposure})`;
    for (let k = 0; k < 6 && exposure < 1; k++) {
        const t = ang * 1.0 + (k / 6) * Math.PI;
        a.beginPath(); a.moveTo(x - Math.cos(t) * (r - 6), y - Math.sin(t) * (r - 6)); a.lineTo(x + Math.cos(t) * (r - 6), y + Math.sin(t) * (r - 6));
        a.setStroke(wire, 1); a.stroke();
    }
    if (exposure > 0) {
        ell(a,x,y,r-6.5,r-6.5,`rgba(176,174,152,${exposure*.32})`,0,false);
        a.save(); a.translate(x,y); a.rotate(ang);
        a.beginPath(); a.moveTo(-5,-r+3); a.quadraticCurveTo(-3,-r+1,-.5,-r+1);
        a.setStroke(`rgba(188,177,145,${exposure*.7})`,1); a.stroke(); a.restore();
    }
    ell(a, x, y, 2.6, 2.6, '#e6e6e6', 0, true, 1);
}

/** 越野摩托(不含骑手)。原点在两轮中间的地面。 */
export function drawBike(a: Art2D, b: BikeLook): void {
    const c = b.color, dark = shade(c, -0.35), light = shade(c, 0.35);
    // 后摇臂 + 前叉(在轮子后面)
    seg(a, -24, -14, -4, -24, 4, '#5a5a5a');
    wheel(a, -24, -14, 14, b.wheelA,b.exposure);
    wheel(a, 25, -14, 14, b.wheelA,b.exposure);
    a.save(); a.translate(0, b.bob);
    seg(a, 25, -14, 17, -40, 3.4, '#9a9a9a');
    seg(a, 24, -18, 20, -30, 5, '#c8c8c8', false); // 减震
    // 发动机
    poly(a, [-10, -26, 8, -26, 10, -16, -2, -12, -12, -16], '#4b4d52');
    for (let k = 0; k < 3; k++) { a.beginPath(); a.moveTo(-6 + k * 5, -25); a.lineTo(-6 + k * 5, -16); a.setStroke('#2c2d30', 1.2); a.stroke(); }
    // 排气管(弯管 + 消音器)
    a.beginPath(); a.moveTo(4, -17); a.quadraticCurveTo(-8, -10, -20, -24); a.setStroke(OUT, 5.4); a.stroke();
    a.beginPath(); a.moveTo(4, -17); a.quadraticCurveTo(-8, -10, -20, -24); a.setStroke('#c4c4c4', 3.4); a.stroke();
    ell(a, -27, -26, 9, 3.6, '#9da0a4', -0.35);
    // 后挡泥板 + 侧板
    poly(a, [-40, -30, -30, -36, -12, -36, -8, -30, -22, -28], c);
    poly(a, [-20, -35, -6, -36, -4, -27, -18, -27], dark);
    ell(a, -12, -31, 5, 3.6, '#f4f4f4', 0, true, 1); // 号码牌
    // 油箱
    poly(a, [-4, -38, 6, -42, 16, -38, 14, -30, -2, -30], c);
    poly(a, [0, -38, 6, -40.5, 12, -38, 6, -36], light, false);
    if (b.id === 'thai' || b.id === 'blackgold') {
        const deco = b.id === 'thai' ? '#b0122b' : '#e2b93b';
        for (let k = 0; k < 3; k++) ell(a, 1 + k * 5, -33, 1.8, 1.8, deco, 0, false);
    }
    // 座垫
    poly(a, [-22, -38, -2, -39, 0, -36, -20, -35], '#262626');
    // 前挡泥板
    a.beginPath(); a.moveTo(14, -31); a.quadraticCurveTo(25, -36, 36, -29); a.setStroke(OUT, 5.4); a.stroke();
    a.beginPath(); a.moveTo(14, -31); a.quadraticCurveTo(25, -36, 36, -29); a.setStroke(c, 3.4); a.stroke();
    // 车头灯 + 车把
    ell(a, 21, -40, 4.5, 5, '#3a3a3a');
    ell(a, 23, -40, 2.8, 3.6, '#fff4b0', 0, false);
    seg(a, 17, -42, 13, -50, 2.6, '#2a2a2a');
    seg(a, 11, -51, 16, -50, 3.2, '#1a1a1a');
    a.restore();
}

// ------------------------------------------------------------------ 骑手
export interface RiderPose {
    /** 衣服: 换装 id(纯外观)。 */
    outfit: string | null;
    t: number;
    /** 前倾 0-1(越快越前倾)。 */
    lean: number;
    /** 抱团 0-1(翻跟头时缩起来)。 */
    tuck: number;
    /** 落地缓冲 0-1(腿弯一下)。 */
    absorb: number;
    /** 摔跤时手脚乱挥 0-1。 */
    flail: number;
    /** 'bike' 骑摩托 / 'elephant' 骑大象(腿分开跨着) / 'carried' 被老鹰抓着。 */
    mode: 'bike' | 'elephant' | 'carried';
    /** 腾空站起 / 陡坡后仰 / 回头看(只有零件拼装版用到)。 */
    air?: number;
    downhill?: number;
    look?: number;
}
const OUTFIT: Record<string, { shirt: string; deco: string; pants: string }> = {
    default: { shirt: '#ff8c42', deco: '', pants: '#2c4a7a' },
    'rider-floral': { shirt: '#ff5fa2', deco: 'flower', pants: '#2c4a7a' },
    'rider-explorer': { shirt: '#b8955a', deco: 'pocket', pants: '#6b5a3a' },
    'rider-apron': { shirt: '#f2efe6', deco: 'apron', pants: '#2c4a7a' },
    'rider-songkran': { shirt: '#22b8c4', deco: 'flower', pants: '#2c4a7a' },
};

/** 骑手。hip = 屁股位置(相对原点)。 */
export function drawRider(a: Art2D, hipX: number, hipY: number, p: RiderPose): void {
    const o = OUTFIT[p.outfit ?? 'default'] ?? OUTFIT.default;
    const skin = '#e3a77a';
    const fl = p.flail;
    // 躯干角度: 前倾 + 抱团; 腿脚位置
    const torsoAng = 0.25 + p.lean * 0.35 + p.tuck * 0.5 - p.absorb * 0.1 + Math.sin(p.t * 30) * fl * 0.4;
    const hip: [number, number] = [hipX, hipY + p.absorb * 3];
    const sh: [number, number] = [hip[0] + Math.sin(torsoAng) * 21, hip[1] - Math.cos(torsoAng) * 21];
    let foot: [number, number], hand: [number, number];
    if (p.mode === 'elephant') { foot = [hip[0] + 6, hip[1] + 16]; hand = [sh[0] + 12, sh[1] + 10]; }
    else if (p.mode === 'carried') { foot = [hip[0] + 4 + Math.sin(p.t * 9) * 4, hip[1] + 22]; hand = [sh[0] + 2, sh[1] - 16]; }
    else {
        foot = [hipX + 10 - p.tuck * 2, hipY + 18 - p.tuck * 10];
        hand = [hipX + 22 - p.tuck * 6, hipY - 12 + p.tuck * 4];
    }
    if (fl > 0) { foot = [foot[0] + Math.sin(p.t * 37) * 8 * fl, foot[1] - Math.abs(Math.cos(p.t * 31)) * 6 * fl]; hand = [hand[0] + Math.cos(p.t * 41) * 10 * fl, hand[1] - 10 * fl]; }
    const pants = o.pants, pantsDark = shade(pants, -0.3), shirt = o.shirt;
    // 远侧腿 / 手(暗一点)
    const kneeFar = joint(hip[0], hip[1], foot[0] - 3, foot[1], 12, 12, -1);
    limb(a, hip[0], hip[1], kneeFar[0], kneeFar[1], foot[0] - 3, foot[1], 6.5, 5.5, pantsDark);
    ell(a, foot[0] - 1, foot[1] + 1, 4.5, 2.6, '#3b2a1e');
    // 围巾(在身后飘): 前宽后窄的飘带, 波浪往后传
    const nx = sh[0] - 1, ny = sh[1] + 2;
    const top: number[] = [], bot: number[] = [];
    for (let i = 0; i <= 5; i++) {
        const x = nx - i * 5.5, y = ny + Math.sin(p.t * 20 - i * 0.9) * i * 0.9 - i * 0.6;
        const w = 3 - i * 0.45;
        top.push(x, y - w); bot.unshift(x, y + w);
    }
    poly(a, [...top, ...bot], '#ffd23f', true, 1.2);
    poly(a, [nx - 2, ny - 1, nx + 2, ny - 1, nx + 2, ny + 3, nx - 2, ny + 3], '#ffd23f', false);
    // 躯干(衣服)
    a.save(); a.translate(hip[0], hip[1]); a.rotate(torsoAng);
    poly(a, [-6, 1, 6, 1, 7, -12, 5, -22, -5, -22, -7, -12], shirt);
    if (o.deco === 'flower') { for (const [x, y] of [[-2, -6], [3, -14], [-3, -17], [2, -3]]) ell(a, x, y, 1.8, 1.8, '#fff7c2', 0, false); }
    if (o.deco === 'pocket') { poly(a, [1, -16, 5, -16, 5, -12, 1, -12], shade(shirt, -0.2), true, 1); }
    if (o.deco === 'apron') { poly(a, [-4, -1, 5, -1, 5, -15, -4, -15], '#3d7fd9', true, 1); }
    poly(a, [-6, 1, 6, 1, 6, -3, -6, -3], shade(pants, -0.1), false); // 腰带
    a.restore();
    // 近侧腿
    const knee = joint(hip[0], hip[1], foot[0], foot[1], 12, 12, -1);
    limb(a, hip[0], hip[1], knee[0], knee[1], foot[0], foot[1], 7, 6, pants);
    ell(a, foot[0] + 2, foot[1] + 1, 5, 3, '#4a3424');
    // 近侧手臂 + 手套
    const elbow = joint(sh[0], sh[1], hand[0], hand[1], 10.5, 10.5, 1);
    limb(a, sh[0], sh[1], elbow[0], elbow[1], hand[0], hand[1], 5.5, 4.6, shirt);
    seg(a, elbow[0] + (hand[0] - elbow[0]) * 0.55, elbow[1] + (hand[1] - elbow[1]) * 0.55, hand[0], hand[1], 4.2, skin, false);
    ell(a, hand[0], hand[1], 3, 3, '#222222');
    // 头 + 头盔
    const hx = sh[0] + Math.sin(torsoAng) * 9 + 2, hy = sh[1] - Math.cos(torsoAng) * 9;
    a.save(); a.translate(hx, hy); a.rotate(torsoAng * 0.4);
    ell(a, 0, 0, 9.5, 9, '#e63946');
    poly(a, [-9, -2, 9.5, -3, 9, 0, -9, 1], '#ffffff', false); // 头盔条纹
    poly(a, [2, -2, 10, -2, 10.5, 4, 3, 4], '#1d3557'); // 护目镜
    ell(a, 6, -0.5, 2.2, 1.2, 'rgba(255,255,255,0.7)', 0, false);
    poly(a, [4, 4, 10, 4, 8, 8, 3, 7], '#c22f3a'); // 下巴护
    ell(a, -3, -5, 3, 2, 'rgba(255,255,255,0.45)', -0.4, false);
    a.restore();
}

// ------------------------------------------------------------------ 动物公共
export type CatPose = 'basket' | 'sit' | 'run' | 'leap';

/** 橘猫。basket = 只露上半身(在车头篮子里, 耳朵被风吹后); sit = 地上坐着摇尾巴; run = 跑走。 */
export function drawCat(a: Art2D, t: number, pose: CatPose, wear: string | null, wind = 0): void {
    const fur = '#f2a541', stripe = '#d7802a', belly = '#fde9c8';
    const blink = (t % 3.2) < 0.12;
    const run = pose === 'run' || pose === 'leap';
    // 尾巴
    if (pose !== 'basket') {
        const sw = Math.sin(t * (run ? 14 : 3)) * 6;
        a.beginPath(); a.moveTo(-8, -6); a.quadraticCurveTo(-20, -10 + sw * 0.3, -16 + sw, -26);
        a.setStroke(OUT, 6.4); a.stroke();
        a.beginPath(); a.moveTo(-8, -6); a.quadraticCurveTo(-20, -10 + sw * 0.3, -16 + sw, -26);
        a.setStroke(fur, 4.2); a.stroke();
    }
    // 身体
    if (pose === 'basket') {
        ell(a, 0, -6, 8, 7, fur);
    } else if (run) {
        const g = Math.sin(t * 22);
        seg(a, -6, -6, -8 - g * 4, 0, 3.4, fur); seg(a, 6, -6, 8 + g * 4, 0, 3.4, fur);
        ell(a, 0, -9, 11, 6.5, fur);
    } else {
        seg(a, 3, -6, 4, 0, 3.4, fur); seg(a, 7, -6, 8, 0, 3.4, fur);
        ell(a, 0, -9, 9, 9.5, fur);
        ell(a, 3, -7, 4.5, 6, belly, 0, false);
        for (const y of [-14, -10]) { a.beginPath(); a.moveTo(-8, y); a.lineTo(-3, y - 1); a.setStroke(stripe, 1.6); a.stroke(); }
    }
    // 头
    const hx = run ? 10 : 4, hy = run ? -14 : pose === 'basket' ? -17 : -21;
    a.save(); a.translate(hx, hy);
    const earBack = wind * 0.5;
    a.save(); a.rotate(-earBack); poly(a, [-7, -3, -5, -12, -1, -6], fur); poly(a, [-5.5, -4, -4.6, -9.5, -2.2, -5.8], '#f7b6b0', false); a.restore();
    a.save(); a.rotate(-earBack); poly(a, [2, -6, 6, -12, 7.5, -3], fur); poly(a, [3, -6, 5.6, -9.6, 6.5, -4.4], '#f7b6b0', false); a.restore();
    ell(a, 0, 0, 8.5, 7.5, fur);
    for (const x of [-3, 0, 3]) { a.beginPath(); a.moveTo(x, -7); a.lineTo(x, -4); a.setStroke(stripe, 1.4); a.stroke(); }
    ell(a, 3, 2.5, 4, 2.8, belly, 0, false);
    if (blink) { a.beginPath(); a.moveTo(-1, -1); a.lineTo(2, -1); a.moveTo(4, -1); a.lineTo(7, -1); a.setStroke('#222222', 1.2); a.stroke(); }
    else { ell(a, 0.5, -1, 1.3, 1.9, '#222222', 0, false); ell(a, 5.5, -1, 1.3, 1.9, '#222222', 0, false); }
    ell(a, 3.2, 1.6, 1.3, 1, '#ff8fa0', 0, false);
    a.beginPath(); a.moveTo(6, 2.5); a.lineTo(12, 1.5); a.moveTo(6, 3.5); a.lineTo(12, 4); a.setStroke('rgba(60,40,30,0.55)', 0.7); a.stroke();
    if (wear === 'cat-glasses') { poly(a, [-1.5, -2.5, 8, -2.5, 8, 0.5, -1.5, 0.5], '#111111', false); }
    if (wear === 'cat-bandana') { poly(a, [-7, 4.5, 7, 4.5, 0, 10], '#e63946'); }
    a.restore();
    if (wear === 'cat-vest' && pose !== 'basket') poly(a, [-7, -15, 7, -15, 8, -4, -8, -4], '#3d7fd9');
}

export type DogPose = 'seat' | 'sit' | 'run';
/** 柴犬。seat = 蹲在摩托后座(耳朵被风吹, 吐舌头); sit = 地上坐着摇尾巴; run = 跑走。 */
export function drawDog(a: Art2D, t: number, pose: DogPose, wear: string | null, wind = 0): void {
    const fur = '#d98a3a', cream = '#fbe7c6', dark = '#a8622a';
    const run = pose === 'run';
    // 卷尾巴(摇)
    const wag = Math.sin(t * (pose === 'sit' ? 12 : 8)) * 0.35;
    a.save(); a.translate(-10, -16); a.rotate(wag);
    ell(a, -2, -5, 5.5, 5, fur); ell(a, -2, -5, 2.4, 2.2, cream, 0, false);
    a.restore();
    // 身体 + 腿
    if (run) {
        const g = Math.sin(t * 20);
        seg(a, -7, -8, -10 - g * 5, 0, 4, fur); seg(a, 8, -8, 11 + g * 5, 0, 4, fur);
        ell(a, 0, -12, 13, 7.5, fur);
    } else {
        seg(a, -6, -8, -6, 0, 4, dark); seg(a, 7, -8, 8, 0, 4, fur);
        ell(a, 0, -12, 11, 9, fur);
        ell(a, 5, -9, 5, 6, cream, 0, false);
    }
    if (wear === 'dog-cape') poly(a, [-10, -18, 4, -20, -12 + Math.sin(t * 15) * 3, -6], '#7b2cbf');
    // 头
    a.save(); a.translate(run ? 13 : 9, run ? -18 : -22);
    // 耳朵(被风往后吹)
    const back = wind * 0.6;
    a.save(); a.rotate(-back); poly(a, [-6, -4, -4, -13, 0, -6], fur); poly(a, [-4.8, -5, -3.8, -10.5, -1.2, -6.2], '#f3c08a', false); a.restore();
    a.save(); a.rotate(-back); poly(a, [1, -6, 5, -13, 6.5, -3], dark); a.restore();
    ell(a, 0, 0, 8.5, 7.5, fur);
    ell(a, 5, 2.5, 5.5, 3.8, cream, 0, true, 1);
    ell(a, 9.5, 1.2, 1.8, 1.4, '#222222', 0, false);
    ell(a, 2, -2, 1.3, 1.6, '#222222', 0, false);
    // 吐舌头(跑 / 坐车时晃)
    if (pose !== 'sit' || Math.sin(t * 2) > 0) {
        const tw = Math.sin(t * 16) * 1.2;
        ell(a, 6.5, 6.5 + tw * 0.3, 2, 3.2, '#ff7a8a', 0.2 + tw * 0.05, true, 0.8);
    }
    if (wear === 'dog-bandana' || wear === 'dog-collar') poly(a, [-6, 5, 6, 5, wear === 'dog-collar' ? 6 : 0, wear === 'dog-collar' ? 7.5 : 11, -6, 7.5], wear === 'dog-collar' ? '#d62828' : '#ff9f1c', true, 1);
    a.restore();
}

/** 老鹰。flap = 扇翅膀相位; carrying = 爪子朝下抓着人。 */
export function drawEagle(a: Art2D, t: number, flap: number, wear: string | null, perched = false): void {
    const brown = wear === 'eagle-gold' ? '#c9962a' : '#6b4423', light = shade(brown, 0.25);
    const wingAng = perched ? 0.25 + Math.max(0, Math.sin(t * 2.2)) * Math.max(0, Math.sin(t * 9)) * 0.6 : Math.sin(flap) * 0.9;
    const wing = (side: number): void => {
        a.save(); a.translate(-2, -14); a.rotate(-0.25 - wingAng * side * 0.5);
        a.scale(1, perched ? 0.55 : 0.75 + Math.cos(flap) * 0.25 * side);
        poly(a, [0, 0, -14, -14, -30, -18, -40, -14, -34, -10, -38, -6, -30, -4, -32, 0, -22, 2, -10, 4], side > 0 ? brown : shade(brown, -0.25));
        for (let k = 0; k < 4; k++) { a.beginPath(); a.moveTo(-14 - k * 6, -6); a.lineTo(-22 - k * 6, -10); a.setStroke(light, 1); a.stroke(); }
        a.restore();
    };
    if (perched) {
        // 站着: 翅膀收拢在身体两侧, 偶尔抖一下
        poly(a, [-14, -12, -26, -16, -26, -6, -14, -8], '#f4f1e6');
        ell(a, -2, -12, 14, 7.5, brown);
        a.save(); a.translate(-4, -13); a.rotate(0.15 - wingAng * 0.6);
        ell(a, -4, 0, 13, 5.5, shade(brown, -0.2));
        for (let k = 0; k < 3; k++) { a.beginPath(); a.moveTo(-10 + k * 5, -2); a.lineTo(-14 + k * 5, 3); a.setStroke(light, 1); a.stroke(); }
        a.restore();
        seg(a, 0, -6, 0, 0, 2, '#f2c12e'); seg(a, 5, -6, 5, 0, 2, '#f2c12e');
        a.save(); a.translate(12, -17);
        ell(a, 0, 0, 6.5, 6, '#fbfaf4');
        poly(a, [5, -1, 11, 0, 9, 4, 5, 3], '#f2c12e');
        ell(a, 2.5, -1.2, 1.2, 1.2, '#2a1a10', 0, false);
        if (wear === 'eagle-band') poly(a, [-6, -3, 5, -5, 5, -2, -6, 0], '#e63946', false);
        a.restore();
        return;
    }
    wing(-1);
    // 尾巴
    poly(a, [-14, -12, -26, -16, -26, -6, -14, -8], '#f4f1e6');
    ell(a, -2, -12, 14, 7.5, brown);
    // 爪子
    if (!perched) { seg(a, 0, -6, 2, 2, 2, '#f2c12e'); seg(a, 5, -6, 8, 2, 2, '#f2c12e'); }
    // 白头 + 黄钩嘴
    a.save(); a.translate(12, -17);
    ell(a, 0, 0, 6.5, 6, '#fbfaf4');
    poly(a, [5, -1, 11, 0, 9, 4, 5, 3], '#f2c12e');
    ell(a, 2.5, -1.2, 1.2, 1.2, '#2a1a10', 0, false);
    if (wear === 'eagle-band') poly(a, [-6, -3, 5, -5, 5, -2, -6, 0], '#e63946', false);
    a.restore();
    wing(1);
}

/** 大象(泰式披毯)。walk = 走路相位; 原点在脚下。 */
export function drawElephant(a: Art2D, t: number, walk: number, wear: string | null): void {
    const grey = '#9ba3ab', dark = '#7a838c';
    const legs: [number, number][] = [[-22, 0], [-8, Math.PI], [14, Math.PI / 2], [28, Math.PI * 1.5]];
    // 远侧腿先画
    for (const [i, [x, ph]] of legs.entries()) {
        if (i % 2 === 0) continue;
        const sw = Math.sin(walk + ph) * 5, lift = Math.max(0, Math.sin(walk + ph)) * 4;
        poly(a, [x - 6, -30, x + 6, -30, x + 6 + sw, -lift, x - 6 + sw, -lift], dark);
    }
    // 尾巴
    a.beginPath(); a.moveTo(-36, -44); a.quadraticCurveTo(-44, -36 + Math.sin(t * 4) * 3, -42, -26); a.setStroke(OUT, 3.4); a.stroke();
    a.beginPath(); a.moveTo(-36, -44); a.quadraticCurveTo(-44, -36 + Math.sin(t * 4) * 3, -42, -26); a.setStroke(grey, 2); a.stroke();
    ell(a, 0, -44, 38, 22, grey);
    for (const [i, [x, ph]] of legs.entries()) {
        if (i % 2 === 1) continue;
        const sw = Math.sin(walk + ph) * 5, lift = Math.max(0, Math.sin(walk + ph)) * 4;
        poly(a, [x - 7, -32, x + 7, -32, x + 7 + sw, -lift, x - 7 + sw, -lift], grey);
        ell(a, x + sw, -lift - 1, 6.5, 2, '#d9d4c7', 0, false);
    }
    // 泰式披毯(默认红金色; 买了"彩色披毯"换成紫金色)
    {
        const red = wear === 'elephant-blanket' ? '#7b2cbf' : '#c9184a';
        poly(a, [-18, -62, 16, -62, 20, -42, -22, -42], red);
        poly(a, [-18, -62, 16, -62, 16.5, -59, -18.5, -59], '#ffd23f', false);
        poly(a, [-21, -45, 19.5, -45, 20, -42, -22, -42], '#ffd23f', false);
        for (let k = 0; k < 6; k++) ell(a, -18 + k * 7, -40, 1.6, 2.4, '#ffd23f', 0, false);
    }
    // 头
    a.save(); a.translate(32, -50);
    // 鼻子(甩)
    const sw = Math.sin(t * 2.6) * 6;
    a.beginPath(); a.moveTo(10, 4); a.quadraticCurveTo(20, 18, 16 + sw, 42); a.setStroke(OUT, 10.4); a.stroke();
    a.beginPath(); a.moveTo(10, 4); a.quadraticCurveTo(20, 18, 16 + sw, 42); a.setStroke(grey, 8); a.stroke();
    ell(a, 16 + sw, 42, 4.5, 3, dark);
    ell(a, 2, 0, 17, 16, grey);
    // 象牙
    a.beginPath(); a.moveTo(9, 10); a.quadraticCurveTo(16, 18, 22, 14); a.setStroke(OUT, 4.4); a.stroke();
    a.beginPath(); a.moveTo(9, 10); a.quadraticCurveTo(16, 18, 22, 14); a.setStroke('#f8f4e6', 3); a.stroke();
    ell(a, 7, -4, 2, 2.4, '#2a1a10', 0, false);
    // 耳朵(扇)
    const flapE = 1 + Math.sin(t * 5) * 0.12;
    a.save(); a.translate(-6, 0); a.scale(flapE, 1);
    ell(a, -4, 2, 10, 14, dark);
    ell(a, -4, 2, 6.5, 10, '#c79a98', 0, false);
    a.restore();
    if (wear === 'elephant-headdress') {
        poly(a, [-4, -15, 8, -16, 12, -10, 0, -8], '#ffb703');
        ell(a, 4, -16, 2.4, 2.4, '#e63946', 0, false);
    }
    a.restore();
}

/** 野猪(朝左冲)。 */
export function drawBoar(a: Art2D, t: number, charging: boolean, cycle = t * 14 / (2 * Math.PI), tilt = 0): void {
    const bob = charging ? (1 - Math.cos(cycle * 4 * Math.PI)) * .86 : .45 * Math.sin(t * 2.9);
    for (let i = 0; i < BOAR_LEGS.length; i++) {
        const x = BOAR_LEGS[i][0], hoof = charging ? boarHoof(i, cycle, tilt) : {x:x + .55, y:0};
        seg(a, x, -14 - bob, hoof.x, hoof.y, 3.6, '#2a1a10', false);
    }
    a.save(); a.translate(0, -bob);
    ell(a, 4, -24, 24, 14, '#5b3a24');
    a.beginPath(); a.moveTo(-14, -34);
    for (let i = 0; i <= 6; i++) a.lineTo(-14 + i * 6, -38 - (i % 2) * 6);
    a.lineTo(22, -32); a.closePath(); a.setFill('#2f1d10'); a.fill();
    ell(a, 14, -20, 7, 8, '#4a2f1d', 0, false);
    ell(a, -22, -22, 13, 11, '#6b4630', -0.2);
    ell(a, -34, -18, 5, 5, '#c98c7a');
    poly(a, [-30, -14, -38, -24, -28, -18], '#f4ead0');
    ell(a, -24, -26, 2.2, 2.2, '#ff3b30', 0, false);
    poly(a, [-18, -32, -12, -42, -10, -30], '#4a2f1d');
    a.restore();
}

/** 追兵巨石(半径 R, 圆心在原点)。roll = 滚动角度。卡通描边 + 明暗 + 裂纹 + 苔藓。 */
export function drawBoulder(a: Art2D, R: number, roll: number): void {
    const lump = (i: number): number => 0.9 + ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1 * 0.12;
    const outline = (k: number): void => {
        a.beginPath();
        for (let i = 0; i < 16; i++) {
            const t = roll + (i / 16) * Math.PI * 2, r = R * lump(i) * k;
            if (i === 0) a.moveTo(Math.cos(t) * r, Math.sin(t) * r); else a.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        a.closePath();
    };
    outline(1); a.setFill('#7d7668'); a.fill(); a.setStroke(OUT, 3); a.stroke();
    // 背光面(右下)暗一些, 受光面(左上)亮一些 —— 不跟着转, 才像真的滚
    ell(a, R * 0.18, R * 0.2, R * 0.78, R * 0.74, 'rgba(40,34,28,0.28)', 0.5, false);
    ell(a, -R * 0.3, -R * 0.34, R * 0.42, R * 0.32, 'rgba(255,250,235,0.22)', -0.5, false);
    // 裂纹 + 苔藓 + 小坑(跟着转)
    a.save(); a.rotate(roll);
    a.beginPath(); a.moveTo(-R * 0.5, -R * 0.15); a.lineTo(-R * 0.15, R * 0.05); a.lineTo(R * 0.05, -R * 0.3); a.lineTo(R * 0.3, -R * 0.38);
    a.moveTo(-R * 0.15, R * 0.05); a.lineTo(-R * 0.05, R * 0.38);
    a.moveTo(R * 0.35, R * 0.2); a.lineTo(R * 0.55, R * 0.05);
    a.setStroke('rgba(35,28,22,0.7)', 2.4); a.stroke();
    ell(a, R * 0.15, -R * 0.68, R * 0.3, R * 0.11, '#6f9440', 0.35, true, 1.2);
    ell(a, -R * 0.62, R * 0.3, R * 0.16, R * 0.08, '#6f9440', -0.9, true, 1);
    ell(a, R * 0.42, R * 0.52, R * 0.09, R * 0.07, 'rgba(40,34,28,0.45)', 0, false);
    ell(a, -R * 0.35, -R * 0.55, R * 0.07, R * 0.05, 'rgba(40,34,28,0.45)', 0, false);
    a.restore();
}

/** 金币(会转)。原点在金币中心。phase = 每枚错开的转动相位。 */
export function drawCoinArt(a: Art2D, t: number, phase: number): void {
    const spin = Math.cos(t * 5 + phase);
    const k = Math.max(0.12, Math.abs(spin));
    const front = spin > 0;
    // 侧面厚度(转到侧面时看得到)
    ell(a, (1 - k) * 2.2 * (front ? 1 : -1), 0, 11 * k + 0.8, 11, '#a86c00', 0, true, 1.1);
    a.save(); a.scale(k, 1);
    ell(a, 0, 0, 11, 11, front ? '#ffd23f' : '#f2b705', 0, true, 1.3);
    ell(a, 0, 0, 8, 8, front ? '#ffe680' : '#f7c531', 0, false);
    a.beginPath(); a.ellipse(0, 0, 8, 8, 0); a.setStroke('#d99a00', 1.1); a.stroke();
    // 中间一颗四角星
    poly(a, [0, -5.2, 1.4, -1.4, 5.2, 0, 1.4, 1.4, 0, 5.2, -1.4, 1.4, -5.2, 0, -1.4, -1.4], front ? '#f2a900' : '#d99a00', false);
    // 高光(一闪而过)
    if (front) ell(a, -4, -4.5, 3.2, 1.6, 'rgba(255,255,255,0.8)', -0.7, false);
    a.restore();
    const glint = (Math.sin(t * 2.3 + phase * 7) + 1) / 2;
    if (glint > 0.96) {
        const g = (glint - 0.96) / 0.04;
        poly(a, [6, -10 - g * 3, 7, -7, 10 + g * 3, -6, 7, -5, 6, -2 + g * 3, 5, -5, 2 - g * 3, -6, 5, -7], 'rgba(255,255,255,0.95)', false);
    }
}
