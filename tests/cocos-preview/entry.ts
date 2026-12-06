// Cocos 代码预览入口: 用假 cc(cc-mock)跑 assets/scripts/GameManager.ts。
// 打包: npm run build:cocos-preview → tests/cocos-preview/preview.js, 打开 tests/cocos-preview/index.html 看。
import { Node, renderTree, resizeScreen, touch, key, game as ccGame, KeyCode } from './cc-mock';
import { GameManager } from '../../assets/scripts/GameManager';
import { parseRouteSeed } from '../../assets/scripts/sim';
import { getLang, t } from '../../assets/scripts/i18n';

const canvas = document.getElementById('c') as HTMLCanvasElement;
let lastGeometry = '';
function fitCanvas(): void {
    const box = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
    const css = getComputedStyle(canvas);
    const inset = (side: string): number => (parseFloat(css.getPropertyValue('--safe-' + side)) || 0) * ratio;
    const width = Math.max(1, Math.round(box.width * ratio)), height = Math.max(1, Math.round(box.height * ratio));
    const safe = { left: inset('left'), right: inset('right'), top: inset('top'), bottom: inset('bottom') };
    const geometry = [width, height, safe.left, safe.right, safe.top, safe.bottom].join(',');
    if (geometry === lastGeometry) return;
    lastGeometry = geometry;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    resizeScreen(width, height, safe);
}
fitCanvas();
new ResizeObserver(fitCanvas).observe(canvas);
window.addEventListener('resize', fitCanvas);
window.screen.orientation?.addEventListener('change', fitCanvas);
const ctx = canvas.getContext('2d')!;
const root = new Node('Canvas');
const gm = root.addComponent(GameManager);
const query = new URLSearchParams(location.search);
gm.languageOverride = query.get('lang') ?? undefined;
gm.selectedSeed = parseRouteSeed(query.get('seed'));
gm.onLoad();
function updateDocumentLanguage(): void {
    document.documentElement.lang = getLang();
    document.title = t('game.title');
    canvas.setAttribute('aria-label', t('game.title'));
    canvas.textContent = t('game.title');
    document.getElementById('instructions')!.textContent = t(matchMedia('(pointer: coarse)').matches ? 'menu.controls' : 'menu.keys');
}
updateDocumentLanguage();
gm.onLanguageSelected = () => {
    updateDocumentLanguage();
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
        url.searchParams.delete('lang');
        history.replaceState(history.state, '', url);
    }
};

function frame(dt: number): void {
    gm.update(dt);
    renderTree(root, ctx);
}
let last = 0;
function loop(t: number): void {
    const dt = Math.min(0.1, (t - last) / 1000 || 0.016);
    last = t;
    frame(dt);
    requestAnimationFrame(loop);
}
const pos = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height];
};
canvas.addEventListener('pointerdown', e => {
    if (e.button === 0) touch('down', ...pos(e), root, e.pointerId);
});
window.addEventListener('pointerup', e => touch('up', ...pos(e), root, e.pointerId));
window.addEventListener('pointercancel', e => touch('cancel', ...pos(e), root, e.pointerId));
const controls: Partial<Record<string, KeyCode>> = {
    Space: KeyCode.SPACE, ArrowUp: KeyCode.ARROW_UP, KeyP: KeyCode.KEY_P, Escape: KeyCode.ESCAPE,
};
for (const type of ['keydown', 'keyup'] as const) {
    document.addEventListener(type, e => {
        const code = controls[e.code];
        if (code === undefined || e.repeat) return;
        e.preventDefault();
        key(type === 'keydown' ? 'down' : 'up', code);
    });
}
document.addEventListener('visibilitychange', () => ccGame.emit(document.hidden ? 'hide' : 'show'));
requestAnimationFrame(loop);
(window as any).CC = { gm, root, frame, touch: (k: 'down' | 'up' | 'cancel', x: number, y: number, id = 0) => touch(k, x, y, root, id), key };
