// SpritePainter.ts — rig.ts 的“零件画笔”在 Cocos 里的实现: 每个零件 = 一个 Sprite 节点(PNG 来自 resources/art)。
// 位置 / 旋转 / 缩放从 Pen 当前的变换矩阵算出来, 所以和浏览器原型(Canvas 贴图)摆得一模一样。
// 每帧开头 begin(), 画完 end(): 没用到的节点藏起来(节点池复用, 不每帧新建)。
import { Color, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import type { Art2D } from './art';
import type { PartPainter } from './rig';
import { Pen, PenArt } from './Pen';
import { ART_PARTS } from './artParts';

const DIM = new Color(184, 184, 184, 255);
const WHITE = new Color(255, 255, 255, 255);

export class SpritePainter implements PartPainter {
    readonly vec: Art2D;
    private frames = new Map<string, SpriteFrame>();
    private pool: Sprite[] = [];
    private used = 0;
    private dimmed = false;

    constructor(private pen: Pen, private layer: Node) {
        this.vec = new PenArt(pen);
    }

    /** resources.loadDir('art', SpriteFrame) 加载完调用。 */
    setFrames(list: SpriteFrame[]): void {
        for (const f of list) this.frames.set(f.name, f);
    }
    get ready(): boolean {
        return this.frames.size > 0;
    }

    has(name: string): boolean {
        return this.frames.has(name) && !!ART_PARTS[name];
    }
    save(): void { this.pen.save(); }
    restore(): void { this.pen.restore(); }
    translate(x: number, y: number): void { this.pen.translate(x, y); }
    rotate(r: number): void { this.pen.rotate(r); }
    scale(x: number, y: number): void { this.pen.scale(x, y); }
    fade(opacity: number): void { this.pen.alpha *= opacity; }
    dim(on: boolean): void { this.dimmed = on; }
    /** 整层的色调(黄昏 / 夜里让贴图跟着变暗变色), 乘在每张图上。默认白色 = 不变。 */
    tint: [number, number, number] = [255, 255, 255];

    begin(): void {
        this.used = 0;
    }
    end(): void {
        for (let i = this.used; i < this.pool.length; i++) this.pool[i].node.active = false;
    }

    part(name: string): void {
        const frame = this.frames.get(name), meta = ART_PARTS[name];
        if (!frame || !meta) return;
        let sp = this.pool[this.used];
        if (!sp) {
            const n = new Node('part');
            n.layer = this.layer.layer;
            this.layer.addChild(n);
            sp = n.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            this.pool.push(sp);
        }
        this.used++;
        const n = sp.node;
        n.active = true;
        sp.spriteFrame = frame;
        const [vx, vy, vw, vh] = meta.vb;
        const ui = n.getComponent(UITransform)!;
        ui.setContentSize(vw, vh);
        // 枢轴点 = 零件坐标 (0,0); Cocos 锚点从左下角算
        ui.setAnchorPoint(-vx / vw, (vh + vy) / vh);
        // Pen 矩阵是屏幕坐标(y 向下); 换成 Cocos(y 向上, 原点在画面中心)
        const [a, b, c, d, e, f] = this.pen.matrix;
        const A = a, B = -b, C = -c, D = d;
        const sx = Math.hypot(A, B);
        const det = A * D - B * C;
        n.setPosition(e - this.pen.W / 2, this.pen.H / 2 - f, 0);
        n.setRotationFromEuler(0, 0, (Math.atan2(B, A) * 180) / Math.PI);
        n.setScale(sx, sx ? det / sx : 0, 1);
        const col = this.dimmed ? DIM : WHITE, t = this.tint;
        const red = Math.round(col.r * t[0] / 255), green = Math.round(col.g * t[1] / 255);
        const blue = Math.round(col.b * t[2] / 255), alpha = Math.round(255 * this.pen.alpha);
        const ink = sp.color;
        if (ink.r !== red || ink.g !== green || ink.b !== blue || ink.a !== alpha) {
            sp.color = new Color(red, green, blue, alpha);
        }
    }
}
