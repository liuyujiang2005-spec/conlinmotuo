// Pen.ts — 给 cc.Graphics 套一层"像 Canvas 2D 一样"的画笔:
//  - 屏幕坐标(左上角 0,0, y 向下, 跟浏览器原型一样), 自动换成 Cocos 节点坐标(中心 0,0, y 向上)
//  - save / restore / translate / rotate / scale 变换栈(在软件里算点, Graphics 本身没有)
//  - 颜色用 '#rrggbb' / 'rgba(r,g,b,a)' 字符串, 跟原型的颜色一致
// 圆 / 椭圆在有旋转时用多边形近似, 保证变换后形状对。
import { Color, Graphics } from 'cc';
import type { Art2D } from './art';

type M = [number, number, number, number, number, number]; // a b c d e f (x' = a x + c y + e, y' = b x + d y + f)

// Graphics / Label 的颜色 setter 会复制一份, 所以这里只用一个可复用的 Color, 不做缓存
// (带随时间变化透明度的颜色如果缓存, Map 会无限变大)。
const tmpColor = new Color();
export function parseColor(css: string, alphaMul = 1): Color {
    let r = 0, g = 0, b = 0, a = 1;
    if (css[0] === '#') {
        const h = css.length === 4 ? css.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : css;
        r = parseInt(h.slice(1, 3), 16); g = parseInt(h.slice(3, 5), 16); b = parseInt(h.slice(5, 7), 16);
    } else {
        const m = css.match(/rgba?\(([^)]+)\)/);
        if (m) {
            const p = m[1].split(',').map((v) => parseFloat(v));
            r = p[0]; g = p[1]; b = p[2]; a = p.length > 3 ? p[3] : 1;
        }
    }
    tmpColor.r = r; tmpColor.g = g; tmpColor.b = b;
    tmpColor.a = Math.round(Math.max(0, Math.min(1, a * alphaMul)) * 255);
    return tmpColor;
}

export class Pen {
    /** 屏幕(逻辑)宽高, 由 GameManager 按设备算。 */
    W = 960;
    H = 540;
    alpha = 1;
    private m: M = [1, 0, 0, 1, 0, 0];
    private stack: { m: M; alpha: number }[] = [];
    private started = false;

    constructor(public g: Graphics) {}

    /** 换一个 Graphics 接着画(变换栈保留): 用来把画面分成“后景 / 角色 / 前景”几层。 */
    setTarget(g: Graphics): void {
        this.g = g;
    }
    /** 当前变换矩阵 [a b c d e f](屏幕坐标, y 向下)。贴图画笔用它摆 Sprite。 */
    get matrix(): readonly number[] {
        return this.m;
    }

    // ---- 状态
    clear(): void {
        this.g.clear();
        this.m = [1, 0, 0, 1, 0, 0];
        this.stack = [];
        this.alpha = 1;
        this.started = false;
    }
    save(): void {
        this.stack.push({ m: [...this.m] as M, alpha: this.alpha });
    }
    restore(): void {
        const s = this.stack.pop();
        if (s) { this.m = s.m; this.alpha = s.alpha; }
    }
    translate(x: number, y: number): void {
        const [a, b, c, d, e, f] = this.m;
        this.m = [a, b, c, d, a * x + c * y + e, b * x + d * y + f];
    }
    rotate(rad: number): void {
        const cs = Math.cos(rad), sn = Math.sin(rad);
        const [a, b, c, d, e, f] = this.m;
        this.m = [a * cs + c * sn, b * cs + d * sn, -a * sn + c * cs, -b * sn + d * cs, e, f];
    }
    scale(sx: number, sy: number): void {
        const [a, b, c, d, e, f] = this.m;
        this.m = [a * sx, b * sx, c * sy, d * sy, e, f];
    }
    set fill(css: string) {
        this.g.fillColor = parseColor(css, this.alpha);
    }
    set strokeStyle(css: string) {
        this.g.strokeColor = parseColor(css, this.alpha);
    }
    set lineWidth(w: number) {
        // 线宽跟着缩放走(取 x 方向缩放)
        this.g.lineWidth = w * Math.hypot(this.m[0], this.m[1]);
    }

    // ---- 路径(屏幕坐标 → Cocos 坐标)
    private viewX(x: number, y: number): number {
        const m = this.m;
        return m[0]*x + m[2]*y + m[4] - this.W/2;
    }
    private viewY(x: number, y: number): number {
        const m = this.m;
        return this.H/2 - (m[1]*x + m[3]*y + m[5]);
    }
    beginPath(): void {
        this.started = false;
    }
    moveTo(x: number, y: number): void {
        this.g.moveTo(this.viewX(x,y), this.viewY(x,y));
        this.started = true;
    }
    lineTo(x: number, y: number): void {
        const px = this.viewX(x,y), py = this.viewY(x,y);
        if (!this.started) { this.g.moveTo(px,py); this.started = true; }
        else this.g.lineTo(px,py);
    }
    quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
        this.g.quadraticCurveTo(this.viewX(cx,cy), this.viewY(cx,cy), this.viewX(x,y), this.viewY(x,y));
    }
    closePath(): void {
        this.g.close();
    }
    doFill(): void {
        this.g.fill();
    }
    doStroke(): void {
        this.g.stroke();
    }
    /** 椭圆(可旋转): 用多边形近似(边数按大小自适应, 小圆少画点省性能), 在当前变换下画。 */
    ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, seg = 0): void {
        if (!seg) seg = Math.max(8, Math.min(24, Math.round(Math.max(rx, ry) * 0.7)));
        const cs = Math.cos(rot), sn = Math.sin(rot);
        for (let i = 0; i <= seg; i++) {
            const t = (i / seg) * Math.PI * 2;
            const px = Math.cos(t) * rx, py = Math.sin(t) * ry;
            const x = cx + px * cs - py * sn, y = cy + px * sn + py * cs;
            if (i === 0) this.moveTo(x, y); else this.lineTo(x, y);
        }
        this.closePath();
    }
    circle(cx: number, cy: number, r: number): void {
        this.ellipse(cx, cy, r, r, 0);
    }
    rect(x: number, y: number, w: number, h: number): void {
        this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath();
    }
    roundRect(x: number, y: number, w: number, h: number, r: number): void {
        r = Math.min(r, w / 2, h / 2);
        const seg = 4;
        const corner = (cx: number, cy: number, a0: number): void => {
            for (let i = 0; i <= seg; i++) {
                const a = a0 + (i / seg) * (Math.PI / 2);
                this.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
        };
        this.beginPath();
        corner(x + w - r, y + r, -Math.PI / 2);
        corner(x + w - r, y + h - r, 0);
        corner(x + r, y + h - r, Math.PI / 2);
        corner(x + r, y + r, Math.PI);
        this.closePath();
    }
    // ---- 便捷
    fillRect(x: number, y: number, w: number, h: number, css: string): void {
        this.fill = css; this.beginPath(); this.rect(x, y, w, h); this.doFill();
    }
    fillCircle(cx: number, cy: number, r: number, css: string): void {
        this.fill = css; this.beginPath(); this.circle(cx, cy, r); this.doFill();
    }
    fillEllipse(cx: number, cy: number, rx: number, ry: number, css: string, rot = 0): void {
        this.fill = css; this.beginPath(); this.ellipse(cx, cy, rx, ry, rot); this.doFill();
    }
    /**
     * 几个椭圆一起填(树冠 / 云)。注意: Cocos 的 Graphics 会把每个子路径分别三角化, 重叠处不合并,
     * 半透明颜色在重叠处会变深 —— 这里只用不透明颜色。
     */
    blobs(list: [number, number, number, number][], css: string): void {
        this.fill = css;
        this.beginPath();
        for (const [x, y, rx, ry] of list) this.ellipse(x, y, rx, ry, 0);
        this.doFill();
    }
    line(x0: number, y0: number, x1: number, y1: number, css: string, w: number): void {
        this.strokeStyle = css; this.lineWidth = w; this.beginPath(); this.moveTo(x0, y0); this.lineTo(x1, y1); this.doStroke();
    }
    /** 当前变换下某点的屏幕坐标(给 Label 定位用)。 */
    toScreen(x: number, y: number): [number, number] {
        const [a, b, c, d, e, f] = this.m;
        return [a * x + c * y + e, b * x + d * y + f];
    }
}

/** 让 art.ts 的角色画法能画在 Cocos 的 Graphics 上(跟浏览器原型同一份角色美术)。 */
export class PenArt implements Art2D {
    constructor(private p: Pen) {}
    save(): void { this.p.save(); }
    restore(): void { this.p.restore(); }
    translate(x: number, y: number): void { this.p.translate(x, y); }
    rotate(r: number): void { this.p.rotate(r); }
    scale(x: number, y: number): void { this.p.scale(x, y); }
    setFill(css: string): void { this.p.fill = css; }
    setStroke(css: string, w: number): void { this.p.strokeStyle = css; this.p.lineWidth = w; }
    beginPath(): void { this.p.beginPath(); }
    moveTo(x: number, y: number): void { this.p.moveTo(x, y); }
    lineTo(x: number, y: number): void { this.p.lineTo(x, y); }
    quadraticCurveTo(cx: number, cy: number, x: number, y: number): void { this.p.quadraticCurveTo(cx, cy, x, y); }
    closePath(): void { this.p.closePath(); }
    ellipse(cx: number, cy: number, rx: number, ry: number, rot: number): void { this.p.ellipse(cx, cy, rx, ry, rot); }
    fill(): void { this.p.doFill(); }
    stroke(): void { this.p.doStroke(); }
}
