// The preview only needs canvas dimensions and paint commands to test its pixel budget.
import assert from 'node:assert/strict';
import { Color, Node, Sprite, SpriteFrame, renderTree } from './cc-mock';

class Surface {
    width = 0;
    height = 0;
    readonly ctx = {
        globalCompositeOperation: 'source-over', fillStyle: '',
        clearRect() {}, drawImage() {}, fillRect() {},
    };
    getContext() { return this.ctx; }
}
const allocated: Surface[] = [];
Object.defineProperty(globalThis, 'document', {value: {
    createElement(name: string) {
        assert.equal(name, 'canvas');
        const cv = new Surface();
        allocated.push(cv);
        return cv;
    },
}});
const root = new Node('stage');
const makeFrame = () => {
    const frame = new SpriteFrame();
    frame.img = {naturalWidth: 1024, naturalHeight: 1024} as HTMLImageElement;
    return frame;
};
const makeSprite = (frame: SpriteFrame) => {
    const node = new Node('tree');
    root.addChild(node);
    const sprite = node.addComponent(Sprite);
    sprite.spriteFrame = frame;
    sprite.color = new Color(176, 144, 104, 255);
    return sprite;
};
const seen: string[] = [];
const output = {
    setTransform() {}, fillRect() {}, save() {}, restore() {}, scale() {},
    drawImage(cv: Surface) { seen.push(cv.ctx.fillStyle); },
} as unknown as CanvasRenderingContext2D;
const draw = () => { seen.length = 0; renderTree(root, output); };
const frame = makeFrame(), first = makeSprite(frame), second = makeSprite(frame);
for (let i = 0; i < 80; i++) {
    first.color = new Color(80 + i, 8, 8);
    second.color = new Color(8, 80 + i, 8);
    draw();
    assert.notEqual(seen[0], seen[1], 'a visible variant retains its color');
}
assert.equal(allocated.length, 2, 'dawn and dusk repaint the same two canvases');

second.node.active = false;
const liveBytes = () => allocated.reduce((sum, cv) => sum + cv.width * cv.height * 4, 0);
for (let i = 0; i < 12; i++) {
    first.spriteFrame = makeFrame();
    draw();
    assert.ok(liveBytes() <= 24 * 1024 * 1024, 'offscreen pixels above budget are released');
}
// If the visible scene itself exceeds the budget, its sprites survive to the next frame.
for (let i = 0; i < 7; i++) makeSprite(makeFrame());
draw();
const count = allocated.length;
draw();
assert.equal(allocated.length, count, 'no turnover of surfaces still on screen');
