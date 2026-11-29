// tests/cc-stub.d.ts — 仅供 `npm test` / 类型检查时冒充 Cocos Creator 的 'cc' 模块。
// 真正打开工程时由 Cocos Creator 编辑器提供真实类型, 本文件不会被编辑器使用。
declare module 'cc' {
    export const _decorator: any;
    export const tween: any;
    export const input: any;
    export const sys: any;
    export const Input: any;
    export class Vec3 {
        constructor(x?: number, y?: number, z?: number);
        x: number;
        y: number;
        z: number;
        clone(): Vec3;
    }
    export class Node {
        name: string;
        active: boolean;
        position: Vec3;
        eulerAngles: Vec3;
        parent: Node | null;
        setPosition(x: number, y: number, z?: number): void;
        setPosition(v: Vec3): void;
        setRotationFromEuler(x: number, y: number, z: number): void;
        getComponent(name: string): any;
        emit(event: string, ...args: any[]): void;
        on(event: string, cb: (...args: any[]) => void, target?: any): void;
        off(event: string, cb: (...args: any[]) => void, target?: any): void;
    }
    export class Component {
        node: Node;
        update?(dt: number): void;
        start?(): void;
        onDestroy?(): void;
    }
    export class Label extends Component {
        string: string;
    }
}
