// tests/cc-stub.d.ts — 仅供 `npm test` / 类型检查时冒充 Cocos Creator 的 'cc' 模块。
// 真正打开工程时由 Cocos Creator 编辑器提供真实类型, 本文件不会被编辑器使用。
// 这里只声明工程里用到的 API, 签名照 Cocos Creator 3.8 文档写。
declare module 'cc' {
    export const _decorator: any;
    export class Vec3 {
        constructor(x?: number, y?: number, z?: number);
        x: number; y: number; z: number;
        clone(): Vec3;
    }
    export class Size { width: number; height: number; }
    export class Color {
        constructor(r?: number, g?: number, b?: number, a?: number);
        r: number; g: number; b: number; a: number;
        fromHEX(hex: string): Color;
    }
    export class Node {
        constructor(name?: string);
        static EventType: { TOUCH_START: string; TOUCH_MOVE: string; TOUCH_END: string; TOUCH_CANCEL: string };
        name: string;
        active: boolean;
        readonly activeInHierarchy: boolean;
        layer: number;
        position: Vec3;
        eulerAngles: Vec3;
        parent: Node | null;
        addChild(child: Node): void;
        destroyAllChildren(): void;
        destroy(): boolean;
        setPosition(x: number, y: number, z?: number): void;
        setPosition(v: Vec3): void;
        setScale(x: number, y: number, z?: number): void;
        setRotationFromEuler(x: number, y: number, z: number): void;
        addComponent<T extends Component>(type: new () => T): T;
        getComponent<T extends Component>(type: new () => T): T | null;
        getComponent(name: string): any;
        emit(event: string, ...args: any[]): void;
        on(event: string, cb: (...args: any[]) => void, target?: any): void;
        off(event: string, cb: (...args: any[]) => void, target?: any): void;
    }
    export class Component {
        node: Node;
        update?(dt: number): void;
        start?(): void;
        onLoad?(): void;
        onDestroy?(): void;
    }
    export class UITransform extends Component {
        width: number;
        setContentSize(w: number, h: number): void;
        setAnchorPoint(x: number, y: number): void;
    }
    export class Mask extends Component {
        static Type: { GRAPHICS_STENCIL: number };
        type: number;
    }
    export class Graphics extends Component {
        lineWidth: number;
        strokeColor: Color;
        fillColor: Color;
        clear(): void;
        moveTo(x: number, y: number): void;
        lineTo(x: number, y: number): void;
        quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
        bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
        close(): void;
        fill(): void;
        stroke(): void;
    }
    export enum HorizontalTextAlignment { LEFT = 0, CENTER = 1, RIGHT = 2 }
    export class Label extends Component {
        static HorizontalAlign: typeof HorizontalTextAlignment;
        static Overflow: { SHRINK: number };
        overflow: number;
        updateRenderData(force?: boolean): void;
        enableWrapText: boolean;
        string: string;
        fontSize: number;
        lineHeight: number;
        isBold: boolean;
        color: Color;
        horizontalAlign: HorizontalTextAlignment;
    }
    export class SpriteFrame { name: string; }
    export class AudioClip { name: string; }
    export class AudioSource extends Component {
        clip: AudioClip | null;
        loop: boolean;
        playOnAwake: boolean;
        volume: number;
        play(): void;
        pause(): void;
        stop(): void;
    }
    export enum SpriteSizeMode { CUSTOM = 0, TRIMMED = 1, RAW = 2 }
    export class Sprite extends Component {
        static SizeMode: typeof SpriteSizeMode;
        spriteFrame: SpriteFrame | null;
        sizeMode: SpriteSizeMode;
        color: Color;
    }
    export const resources: {
        load<T>(path: string, type: new () => T, cb: (err: Error | null, asset: T) => void): void;
        loadDir<T>(dir: string, type: new () => T, cb: (err: Error | null, assets: T[]) => void): void;
    };
    export enum KeyCode { SPACE = 32, ESCAPE = 27, ARROW_UP = 38, KEY_P = 80 }
    export class EventTouch { getID(): number | null; }
    export class EventKeyboard { keyCode: KeyCode; }
    export const Input: { EventType: { TOUCH_START: string; TOUCH_END: string; TOUCH_CANCEL: string; KEY_DOWN: string; KEY_UP: string } };
    export const input: {
        on(type: string, cb: (...args: any[]) => void, target?: any): void;
        off(type: string, cb: (...args: any[]) => void, target?: any): void;
    };
    export class Game { static EVENT_HIDE: string; static EVENT_SHOW: string; }
    export const game: {
        on(type: string, cb: (...args: any[]) => void, target?: any): void;
        off(type: string, cb: (...args: any[]) => void, target?: any): void;
    };
    export const view: {
        getVisibleSize(): Size;
        getVisibleOrigin(): { x: number; y: number };
        on(type: string, cb: () => void, target?: any): void;
        off(type: string, cb: () => void, target?: any): void;
    };
    export const sys: { languageCode: string; getSafeAreaRect(): { x: number; y: number; width: number; height: number }; localStorage: { getItem(k: string): string | null; setItem(k: string, v: string): void } };
}
