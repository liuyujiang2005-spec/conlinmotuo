// cc-mock.ts — 浏览器里的"假 Cocos": 只实现工程用到的 API, 用 Canvas 2D 把 Graphics / Label / 节点树画出来,
// 触摸按 Cocos 规则分发(最上层有触摸监听的节点先接, 默认吞掉, 没节点接才给全局 input)。
// 用途: 没装 Cocos Creator 时也能跑 assets/scripts 里的 Cocos 代码, 截图 + 自动测试流程。
// 不是真引擎: 渲染细节 / 平台 API 以真机为准。
/* eslint-disable @typescript-eslint/no-explicit-any */

import { PreviewAudioLoop } from './audio-loop';

type Handler = { cb: (...a: any[]) => void; target?: any };

export const _decorator = {
    ccclass: (_name?: string) => (c: any) => c,
    property: (a?: any, b?: any, c?: any): any => {
        // 同时支持 @property 和 @property(Type)
        if (typeof b === 'string') return undefined;
        return () => undefined;
    },
};

export class Vec3 {
    constructor(public x = 0, public y = 0, public z = 0) {}
    clone(): Vec3 { return new Vec3(this.x, this.y, this.z); }
}
export class Size { constructor(public width = 0, public height = 0) {} }

export class Color {
    constructor(public r = 255, public g = 255, public b = 255, public a = 255) {}
    fromHEX(hex: string): Color {
        const h = hex.replace('#', '');
        this.r = parseInt(h.slice(0, 2), 16); this.g = parseInt(h.slice(2, 4), 16); this.b = parseInt(h.slice(4, 6), 16);
        this.a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
        return this;
    }
    css(): string { return `rgba(${this.r},${this.g},${this.b},${this.a / 255})`; }
}

export class Component {
    node!: Node;
}

export class Node {
    static EventType = { TOUCH_START: 'touch-start', TOUCH_MOVE: 'touch-move', TOUCH_END: 'touch-end', TOUCH_CANCEL: 'touch-cancel' };
    name: string;
    active = true;
    layer = 1 << 25;
    position = new Vec3();
    scale = new Vec3(1, 1, 1);
    eulerAngles = new Vec3();
    parent: Node | null = null;
    children: Node[] = [];
    components: Component[] = [];
    handlers = new Map<string, Handler[]>();
    destroyed = false;
    constructor(name = 'node') { this.name = name; }
    addChild(c: Node): void { c.parent = this; this.children.push(c); }
    destroyAllChildren(): void { for (const c of this.children) c.destroyed = true; this.children = []; }
    destroy(): boolean { this.destroyed = true; if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); return true; }
    setPosition(x: number | Vec3, y = 0, z = 0): void { if (typeof x === 'number') this.position = new Vec3(x, y, z); else this.position = x.clone(); }
    setScale(x: number, y: number, z = 1): void { this.scale = new Vec3(x, y, z); }
    setRotationFromEuler(x: number, y: number, z: number): void { this.eulerAngles = new Vec3(x, y, z); }
    addComponent<T extends Component>(type: new () => T): T {
        if ((type as any).requiresTransform && !this.getComponent(UITransform)) this.addComponent(UITransform);
        const c = new type(); c.node = this; this.components.push(c); return c;
    }
    getComponent<T extends Component>(type: any): T | null {
        if (typeof type === 'string') return (this.components.find((c) => (c.constructor as any).ccName === type) as any) ?? null;
        return (this.components.find((c) => c instanceof type) as T) ?? null;
    }
    on(ev: string, cb: (...a: any[]) => void, target?: any): void {
        const l = this.handlers.get(ev) ?? []; l.push({ cb, target }); this.handlers.set(ev, l);
    }
    off(ev: string, cb: (...a: any[]) => void): void {
        this.handlers.set(ev, (this.handlers.get(ev) ?? []).filter((h) => h.cb !== cb));
    }
    emit(ev: string, ...args: any[]): void { for (const h of this.handlers.get(ev) ?? []) h.cb.apply(h.target, args); }
    get touchEnabled(): boolean { return ['touch-start', 'touch-end'].some((e) => (this.handlers.get(e) ?? []).length > 0); }
    get activeInHierarchy(): boolean { let n: Node | null = this; while (n) { if (!n.active || n.destroyed) return false; n = n.parent; } return true; }
    /** 世界变换 [a b c d e f](Cocos 坐标, y 向上): x' = a x + c y + e, y' = b x + d y + f。 */
    worldMatrix(): [number, number, number, number, number, number] {
        let M: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
        const chain: Node[] = [];
        for (let n: Node | null = this; n; n = n.parent) chain.unshift(n);
        for (const n of chain) {
            const r = (n.eulerAngles.z * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
            // 本地 = 平移 * 旋转 * 缩放
            const L = [cs * n.scale.x, sn * n.scale.x, -sn * n.scale.y, cs * n.scale.y, n.position.x, n.position.y];
            const [a, b, c, d, e, f] = M;
            M = [a * L[0] + c * L[1], b * L[0] + d * L[1], a * L[2] + c * L[3], b * L[2] + d * L[3], a * L[4] + c * L[5] + e, b * L[4] + d * L[5] + f];
        }
        return M;
    }
}

export class UITransform extends Component {
    static ccName = 'cc.UITransform';
    width = 0; height = 0; ax = 0.5; ay = 0.5;
    setContentSize(w: number, h: number): void { this.width = w; this.height = h; }
    setAnchorPoint(x: number, y: number): void { this.ax = x; this.ay = y; }
}

type Cmd = { t: 'M' | 'L' | 'Q' | 'Z'; p: number[] };
export class Graphics extends Component {
    static requiresTransform = true;
    lineWidth = 1;
    // 跟真 Cocos 一样: 赋值时把颜色复制进来(Pen 复用同一个临时 Color 对象, 不复制的话描边色会把填充色覆盖掉)
    private _stroke = new Color(0, 0, 0);
    private _fill = new Color(255, 255, 255);
    get strokeColor(): Color { return this._stroke; }
    set strokeColor(c: Color) { this._stroke = new Color(c.r, c.g, c.b, c.a); }
    get fillColor(): Color { return this._fill; }
    set fillColor(c: Color) { this._fill = new Color(c.r, c.g, c.b, c.a); }
    ops: { kind: 'fill' | 'stroke'; paths: Cmd[]; color: string; width: number }[] = [];
    private batch: Cmd[] = [];
    private reset = false;
    clear(): void { this.ops = []; this.batch = []; this.reset = false; }
    private add(c: Cmd): void { if (this.reset) { this.batch = []; this.reset = false; } this.batch.push(c); }
    moveTo(x: number, y: number): void { this.add({ t: 'M', p: [x, y] }); }
    lineTo(x: number, y: number): void { this.add({ t: 'L', p: [x, y] }); }
    quadraticCurveTo(cx: number, cy: number, x: number, y: number): void { this.add({ t: 'Q', p: [cx, cy, x, y] }); }
    bezierCurveTo(): void { /* 未用 */ }
    close(): void { this.add({ t: 'Z', p: [] }); }
    fill(): void { this.ops.push({ kind: 'fill', paths: [...this.batch], color: this.fillColor.css(), width: 0 }); this.reset = true; }
    stroke(): void { this.ops.push({ kind: 'stroke', paths: [...this.batch], color: this.strokeColor.css(), width: this.lineWidth }); this.reset = true; }
}

// Creator tints sprites on the GPU. This Canvas preview needs a temporary bitmap;
// keep the current frame's working set and spend at most 24 MiB on tinted pixels.
type TintSurface = { image: HTMLImageElement; canvas: HTMLCanvasElement; color: string; frame: number };
const tintBudget = 24 * 1024 * 1024;
const tintByImage = new WeakMap<HTMLImageElement, TintSurface[]>();
const tintByUse = new Set<TintSurface>(); // oldest first
let tintFrame = 0;
let tintBytes = 0;

function tinted(img: HTMLImageElement, r: number, g: number, b: number): HTMLCanvasElement {
    const quantize = (v: number): number => Math.round(v / 8) * 8;
    const color = `rgb(${quantize(r)},${quantize(g)},${quantize(b)})`;
    let surfaces = tintByImage.get(img);
    if (!surfaces) { surfaces = []; tintByImage.set(img, surfaces); }
    let slot = surfaces.find(s => s.color === color);
    if (!slot) {
        // Daylight changes continuously. Repaint the previous color in the same
        // backing store, keeping other colors drawn in this frame intact.
        slot = surfaces.find(s => s.frame !== tintFrame);
        if (!slot) {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            slot = { image: img, canvas, color, frame: -1 };
            surfaces.push(slot);
            tintBytes += canvas.width * canvas.height * 4;
        }
        const cv = slot.canvas, ctx = cv.getContext('2d')!;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0);
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(img, 0, 0);
        slot.color = color;
    }
    if (slot.frame !== tintFrame) {
        slot.frame = tintFrame;
        tintByUse.delete(slot);
        tintByUse.add(slot);
    }
    return slot.canvas;
}

function trimTintSurfaces(): void {
    if (tintBytes <= tintBudget) return;
    for (const slot of tintByUse) {
        if (slot.frame === tintFrame || tintBytes <= tintBudget) break;
        const siblings = tintByImage.get(slot.image)!;
        siblings.splice(siblings.indexOf(slot), 1);
        tintByUse.delete(slot);
        tintBytes -= slot.canvas.width * slot.canvas.height * 4;
        slot.canvas.width = slot.canvas.height = 0;
    }
}
/** The terrain uses Creator's custom Graphics stencil. Its child sprites
 * are clipped to the paths drawn into the mask node. */
export class Mask extends Component {
    static Type = { GRAPHICS_STENCIL: 2 };
    private value = 0;
    get type(): number { return this.value; }
    set type(value: number) {
        this.value = value;
        if (!this.node.getComponent(Graphics)) this.node.addComponent(Graphics);
    }
}

export class SpriteFrame { name = ''; img: HTMLImageElement | null = null; }
const wantedLoops = new Set<AudioSource>();
function retryPreviewLoops(): void {
    for (const source of wantedLoops) source.retryLoop();
}
export class AudioClip { name = ''; url = ''; }
export class AudioSource extends Component {
    private track: AudioClip | null = null;
    private media: HTMLAudioElement | null = null;
    private bufferLoop?: PreviewAudioLoop;
    private gain = 1;
    loop = false;
    playOnAwake = false;

    get volume(): number { return this.gain; }
    set volume(value: number) {
        this.gain = value;
        if (this.media) this.media.volume = value;
        this.bufferLoop?.setVolume(value);
    }

    get clip(): AudioClip | null { return this.track; }
    set clip(track: AudioClip | null) {
        if (this.track === track) return;
        if (this.media || this.bufferLoop) this.pause();
        this.bufferLoop = undefined;
        if (this.media) {
            this.media.removeAttribute('src');
            this.media.load();
        }
        this.track = track;
        this.media = null;
        if (track && typeof Audio !== 'undefined') {
            if (this.loop && typeof AudioContext !== 'undefined') {
                this.bufferLoop = new PreviewAudioLoop(track.name, track.url, this.gain);
                return;
            }
            const media = new Audio();
            media.preload = track.name === 'trail-music' ? 'none' : 'auto';
            media.loop = this.loop;
            media.volume = this.gain;
            media.src = track.url;
            this.media = media;
        }
    }

    play(): void {
        const media = this.media;
        if (!media && !this.bufferLoop) return;
        if (this.loop) {
            wantedLoops.add(this);
            this.retryLoop();
        } else if (media && media.readyState >= 2) {
            void media.play().catch(() => {});
        }
    }

    retryLoop(): void {
        if (this.bufferLoop) void this.bufferLoop.play();
        else if (this.media?.paused) void this.media.play().catch(() => {});
    }

    pause(): void {
        wantedLoops.delete(this);
        this.media?.pause();
        this.bufferLoop?.pause();
    }

    stop(): void {
        this.pause();
        this.bufferLoop?.pause(true);
        if (this.media?.readyState) this.media.currentTime = 0;
    }
}
export enum SpriteSizeMode { CUSTOM = 0, TRIMMED = 1, RAW = 2 }
export class Sprite extends Component {
    static requiresTransform = true;
    static SizeMode = SpriteSizeMode;
    spriteFrame: SpriteFrame | null = null;
    sizeMode = SpriteSizeMode.CUSTOM;
    color = new Color();
}
import { ART_PARTS } from '../../assets/scripts/artParts';
/** 浏览器预览里从 assets/resources/art/*.png 读零件图; node 测试里(没有 Image)返回空 = 退回矢量画法。 */
export const resources = {
    load<T>(path: string, type: new () => T, cb: (err: Error | null, asset: T) => void): void {
        if (type !== AudioClip) throw new Error('Unsupported single resource ' + path);
        const name = path.split('/').pop()!;
        cb(null, Object.assign(new AudioClip(), { name, url: '../../assets/resources/' + path + '.m4a' }) as T);
    },
    loadDir<T>(dir: string, type: new () => T, cb: (err: Error | null, assets: T[]) => void): void {
        if (typeof Image === 'undefined') { cb(null, []); return; }
        const names = Object.keys(ART_PARTS);
        const out: SpriteFrame[] = [];
        let left = names.length;
        if (!left) { cb(null, []); return; }
        for (const n of names) {
            const img = new Image();
            img.onload = img.onerror = () => {
                if (img.naturalWidth) { const f = new SpriteFrame(); f.name = n; f.img = img; out.push(f); }
                if (--left === 0) cb(null, out as unknown as T[]);
            };
            img.src = '../../assets/resources/' + dir + '/' + n + (n.startsWith('vista-') || n === 'trailhead' || n === 'trail-earth' ? '.jpg' : '.png');
        }
    },
};

export enum HorizontalTextAlignment { LEFT = 0, CENTER = 1, RIGHT = 2 }
let textMeasure: CanvasRenderingContext2D | null = null;
const systemFont = (size: number, bold: boolean): string => `${bold ? 'bold ' : ''}${size}px system-ui, "Apple Color Emoji", sans-serif`;
export class Label extends Component {
    static requiresTransform = true;
    static HorizontalAlign = HorizontalTextAlignment;
    static Overflow = { NONE: 0, SHRINK: 2 };
    overflow = Label.Overflow.NONE;
    enableWrapText = true;
    actualFontSize = 20;
    string = '';
    fontSize = 20;
    lineHeight = 24;
    isBold = false;
    color = new Color();
    horizontalAlign = HorizontalTextAlignment.CENTER;
    updateRenderData(_force = false): void {
        if (this.overflow !== Label.Overflow.NONE) return;
        if (!textMeasure && typeof document !== 'undefined') textMeasure = document.createElement('canvas').getContext('2d');
        if (textMeasure) textMeasure.font = systemFont(this.fontSize, this.isBold);
        const lines = this.string.split('\n');
        const width = Math.max(...lines.map(line => textMeasure ? textMeasure.measureText(line).width : line.length * this.fontSize));
        this.node.getComponent<UITransform>(UITransform)!.setContentSize(width, lines.length * this.lineHeight);
    }
}

export enum KeyCode { SPACE = 32, ESCAPE = 27, ARROW_UP = 38, KEY_P = 80 }
export class EventKeyboard { constructor(public keyCode: KeyCode) {} }

const globalHandlers = new Map<string, Handler[]>();
export const Input = { EventType: { TOUCH_START: 'touch-start', TOUCH_END: 'touch-end', TOUCH_CANCEL: 'touch-cancel', KEY_DOWN: 'keydown', KEY_UP: 'keyup' } };
export const input = {
    on(t: string, cb: (...a: any[]) => void, target?: any): void { const l = globalHandlers.get(t) ?? []; l.push({ cb, target }); globalHandlers.set(t, l); },
    off(t: string, cb: (...a: any[]) => void): void { globalHandlers.set(t, (globalHandlers.get(t) ?? []).filter((h) => h.cb !== cb)); },
    emit(t: string, ...a: any[]): void { for (const h of globalHandlers.get(t) ?? []) h.cb.apply(h.target, a); },
};
export class Game { static EVENT_HIDE = 'hide'; static EVENT_SHOW = 'show'; }
const gameHandlers = new Map<string, Handler[]>();
export const game = {
    on(t: string, cb: (...a: any[]) => void, target?: any): void { const l = gameHandlers.get(t) ?? []; l.push({ cb, target }); gameHandlers.set(t, l); },
    off(t: string, cb: (...a: any[]) => void): void { gameHandlers.set(t, (gameHandlers.get(t) ?? []).filter((h) => h.cb !== cb)); },
    emit(t: string): void { for (const h of gameHandlers.get(t) ?? []) h.cb.apply(h.target); },
};
export const mockScreen = { width: 1280, height: 720 };
const viewEvents = new Node('ViewEvents');
export const view = {
    getVisibleSize: (): Size => new Size(mockScreen.width, mockScreen.height),
    getVisibleOrigin: () => ({ x: 0, y: 0 }),
    on: viewEvents.on.bind(viewEvents), off: viewEvents.off.bind(viewEvents),
};
let safeInsets = { left: 0, right: 0, top: 0, bottom: 0 };
export function resizeScreen(width: number, height: number, insets = { left: 0, right: 0, top: 0, bottom: 0 }): void {
    mockScreen.width = width; mockScreen.height = height; safeInsets = insets;
    viewEvents.emit('canvas-resize');
}
export const sys = {
    get languageCode(): string { return typeof navigator === 'undefined' ? 'en' : navigator.language; },
    localStorage: { getItem: (k: string) => localStorage.getItem(k), setItem: (k: string, v: string) => localStorage.setItem(k, v) },
    getSafeAreaRect: () => ({ x: safeInsets.left, y: safeInsets.bottom, width: mockScreen.width - safeInsets.left - safeInsets.right, height: mockScreen.height - safeInsets.top - safeInsets.bottom }),
};

// ---------------------------------------------------------------- 渲染 + 触摸(给预览页用)
function walk(n: Node, fn: (n: Node) => void): void {
    if (!n.active || n.destroyed) return;
    fn(n);
    for (const c of n.children) walk(c, fn);
}

export function renderTree(root: Node, ctx: CanvasRenderingContext2D): void {
    tintFrame++;
    const W = mockScreen.width, H = mockScreen.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    function drawNode(n: Node): void {
        if (!n.active || n.destroyed) return;
        const stencil = n.getComponent(Mask);
        if (stencil) ctx.save();
        const [a, b, c, d, e, f] = n.worldMatrix();
        // Cocos 世界坐标(中心原点, y 向上) → 画布(左上原点, y 向下)
        ctx.setTransform(a, -b, c, -d, W / 2 + e, H / 2 - f);
        for (const c of n.components) {
            if (c instanceof Graphics) {
                for (const op of c.ops) {
                    ctx.beginPath();
                    for (const cmd of op.paths) {
                        if (cmd.t === 'M') ctx.moveTo(cmd.p[0], cmd.p[1]);
                        else if (cmd.t === 'L') ctx.lineTo(cmd.p[0], cmd.p[1]);
                        else if (cmd.t === 'Q') ctx.quadraticCurveTo(cmd.p[0], cmd.p[1], cmd.p[2], cmd.p[3]);
                        else ctx.closePath();
                    }
                    if (stencil) ctx.clip();
                    else if (op.kind === 'fill') { ctx.fillStyle = op.color; ctx.fill('nonzero'); }
                    else { ctx.strokeStyle = op.color; ctx.lineWidth = op.width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
                }
            } else if (c instanceof Sprite && c.spriteFrame?.img) {
                const ui = n.getComponent<UITransform>(UITransform)!;
                ctx.save();
                ctx.scale(1, -1);
                ctx.globalAlpha = c.color.a / 255;
                // 跟真 Cocos 一样把颜色乘到图上(顶点色)。按颜色缓存着色后的图: 用 canvas 滤镜每帧现算太慢
                const col = c.color, img = c.spriteFrame.img;
                const src = col.r >= 250 && col.g >= 250 && col.b >= 250 ? img : tinted(img, col.r, col.g, col.b);
                ctx.drawImage(src, -ui.ax * ui.width, -(1 - ui.ay) * ui.height, ui.width, ui.height);
                ctx.restore();
            } else if (c instanceof Label && c.string) {
                const ui = n.getComponent<UITransform>(UITransform);
                ctx.save();
                ctx.scale(1, -1);
                ctx.font = systemFont(c.fontSize, c.isBold);
                const lines = c.string.split('\n');
                c.actualFontSize = c.fontSize;
                if (ui && c.overflow === Label.Overflow.SHRINK && ui.width > 0) {
                    const width = Math.max(...lines.map(line => ctx.measureText(line).width));
                    if (width > ui.width) c.actualFontSize = Math.max(1, Math.floor(c.fontSize * ui.width / width));
                    ctx.font = systemFont(c.actualFontSize, c.isBold);
                }
                ctx.fillStyle = c.color.css();
                ctx.textBaseline = 'middle';
                ctx.textAlign = ui && ui.ax === 0 ? 'left' : ui && ui.ax === 1 ? 'right' : 'center';
                const lineHeight = c.lineHeight * c.actualFontSize / c.fontSize;
                lines.forEach((ln, i) => ctx.fillText(ln, 0, (i - (lines.length - 1) / 2) * lineHeight));
                ctx.restore();
            }
        }
        for (const c of n.children) drawNode(c);
        if (stencil) ctx.restore();
    }
    drawNode(root);
    trimTintSurfaces();

}

const claimed = new Map<number, Node | null>();
type TouchPhase = 'down' | 'up' | 'cancel';
/** Preview uses the same touch ID throughout a gesture, including cancellation. */
export function touch(kind: TouchPhase, px: number, py: number, root: Node, id = 0): void {
    retryPreviewLoops();
    const wx = px - mockScreen.width / 2, wy = mockScreen.height / 2 - py;
    const event = { getID: () => id };
    const contains = (n: Node): boolean => {
        const ui = n.getComponent<UITransform>(UITransform);
        if (!ui || !ui.width) return false;
        const [sx, , , sy, tx, ty] = n.worldMatrix();
        const x = tx - ui.width * ui.ax * sx, y = ty - ui.height * ui.ay * sy;
        return wx >= x && wx <= x + ui.width * sx && wy >= y && wy <= y + ui.height * sy;
    };
    if (kind === 'down') {
        let target: Node | null = null;
        walk(root, n => { if (n.touchEnabled && contains(n)) target = n; });
        claimed.set(id, target);
    } else if (!claimed.has(id)) return;
    const node = claimed.get(id);
    // Creator sends TOUCH_CANCEL when a claimed touch ends outside its original node.
    const cancelled = kind === 'cancel' || (kind === 'up' && node && !contains(node));
    const action = kind === 'down' ? Node.EventType.TOUCH_START : cancelled ? Node.EventType.TOUCH_CANCEL : Node.EventType.TOUCH_END;
    if (kind !== 'down') claimed.delete(id);
    if (node) { if (node.activeInHierarchy) node.emit(action, event); }
    else input.emit(action, event);
}
export function key(kind: 'down' | 'up', code: KeyCode): void {
    retryPreviewLoops();
    input.emit(kind === 'down' ? Input.EventType.KEY_DOWN : Input.EventType.KEY_UP, new EventKeyboard(code));
}
