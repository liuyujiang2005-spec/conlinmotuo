import assert from 'node:assert/strict';
import { GameManager } from '../../assets/scripts/GameManager';
import { SaveData } from '../../assets/scripts/SaveData';
import { newWallet } from '../../assets/scripts/core';
import { mountAnimal } from '../../assets/scripts/Animals';
import { bikeName, getLang, LANGUAGE_KEY, setLang, t } from '../../assets/scripts/i18n';
import { Label, mockScreen, Node, resizeScreen, touch, UITransform } from './cc-mock';

export function checkLandscapeLayout(): void {
    const app = new Node('LayoutTest');
    const gm = app.addComponent(GameManager);
    gm.fixedSeed = 947;
    const savedLanguage = localStorage.getItem(LANGUAGE_KEY);
    localStorage.removeItem(LANGUAGE_KEY);
    SaveData.save({ ...newWallet(), coins: 2000 });
    const notch = { left: 44, right: 26, top: 0, bottom: 12 };
    resizeScreen(845, 390, notch);
    gm.onLoad();

    function nodes(n: Node): Node[] { return n.activeInHierarchy ? [n, ...n.children.flatMap(nodes)] : []; }
    function button(text: string): Node {
        const match = nodes(app).find(n => n.name === 'btn' && n.children[0]?.getComponent<Label>(Label)?.string.split('\n')[0] === text);
        assert.ok(match, `missing control ${text}`);
        return match;
    }
    function center(n: Node): [number, number] {
        const [, , , , x, y] = n.worldMatrix();
        return [mockScreen.width / 2 + x, mockScreen.height / 2 - y];
    }
    function pressAt(x: number, y: number): void { touch('down', x, y, app); touch('up', x, y, app); }
    function tap(text: string): void { pressAt(...center(button(text))); }
    function assertControlsFit(left = 0, right = 0, bottom = 0): void {
        for (const n of nodes(app).filter(n => n.name === 'btn')) {
            const [x, y] = center(n), [kx, , , ky] = n.worldMatrix(), box = n.getComponent<UITransform>(UITransform)!;
            assert.ok(x - box.width * kx / 2 >= left - 0.1 && x + box.width * kx / 2 <= mockScreen.width - right + 0.1, `${n.children[0].getComponent<Label>(Label)?.string} outside horizontal safe area`);
            assert.ok(y - box.height * ky / 2 >= -0.1 && y + box.height * ky / 2 <= mockScreen.height - bottom + 0.1);
        }
    }

    try {
        assertControlsFit(notch.left, notch.right, notch.bottom);
        assert.equal(getLang(), 'th', 'fresh players start in Thai');
        const originalWallet = localStorage.getItem('jungle-moto-save-v1');
        const thaiTitle = t('game.title');
        const visibleText = () => nodes(app).map(n => n.getComponent<Label>(Label)?.string);
        for (const lang of ['en','th','en'] as const) {
            tap(t('language.' + lang));
            assert.equal(getLang(), lang);
            assert.equal(localStorage.getItem(LANGUAGE_KEY), lang);
            assert.ok(visibleText().includes(t('game.title')));
            assert.ok(visibleText().includes(t('dailyTasks.title')));
            assert.equal(visibleText().includes(thaiTitle), lang === 'th');
            assert.equal(localStorage.getItem('jungle-moto-save-v1'), originalWallet);
            assertControlsFit(notch.left, notch.right, notch.bottom);
        }
        tap(t('menu.garage'));
        tap(t('tab.pet'));
        const petCards = () => nodes(app).filter(n => n.name === 'btn' && n.children[0].getComponent<Label>(Label)!.string.includes('\n'));
        assert.equal(petCards().length, 10);
        resizeScreen(800, 600);
        assert.equal(petCards().length, 10, 'resize retains the visible shop tab');
        assertControlsFit();
        tap(t('tab.bike')); tap(bikeName('jungle'));
        const before = SaveData.load().coins;
        resizeScreen(960, 600);
        const [buyX, buyY] = center(button(t('buy.ok')));
        touch('down', buyX, buyY, app); touch('up', 5, 5, app);
        assert.equal(SaveData.load().coins, before, 'a thumb sliding out of confirmation cancels its click');
        tap(t('buy.ok'));
        assert.equal(SaveData.load().coins, before - 500, 'resize preserves exactly one pending purchase');
        tap(t('menu.start'));
        const run = gm.currentSim;
        resizeScreen(845, 390, notch);
        assertControlsFit(notch.left, notch.right, notch.bottom);
        const [soundX, y] = center(button(gm.soundMuted ? '♪ ×' : '♪')), [pauseX] = center(button('Ⅱ'));
        pressAt(notch.left - 3, 260); pressAt(300, 390 - notch.bottom + 3);
        assert.ok(run.grounded && !run.holding, 'reserved screen edges do not jump');
        pressAt((soundX + pauseX) / 2, y);
        assert.ok(run.grounded && !run.holding, 'the gutter between HUD controls does not jump');
        touch('down', 160, 300, app, 10);
        assert.ok(run.holding);
        touch('down', pauseX, y, app, 11); touch('up', pauseX, y, app, 11);
        assert.equal(gm.currentState, 'paused');
        assert.equal(run.holding, false, 'second thumb can pause without leaving the first press held');
        touch('up', 160, 300, app, 10);
        const x = run.x;
        resizeScreen(800, 600); gm.update(1 / 60);
        assert.equal(run.x, x); assert.equal(gm.currentSim, run);
        tap(t('pause.quit'));
        const paid = SaveData.load().coins;
        resizeScreen(960, 540);
        assertControlsFit(); assert.equal(gm.currentState, 'over');
        assert.equal(SaveData.load().coins, paid, 'result resize does not credit a second time');
        tap(t('over.sameTrail', { seed: run.seed }));
        assert.equal(gm.currentState, 'running'); assert.equal(gm.currentSim.seed, run.seed);
        const crew = gm.currentSim;
        for (const animal of ['cat','eagle','dog'] as const) crew.mount = mountAnimal(crew.mount, animal);
        crew.mount.timeLeftSec = 0;
        function checkCrewStatus(expected: string, inset: number): void {
            gm.update(1 / 60);
            const label = nodes(app).map(n => n.getComponent<Label>(Label)).find(l => l?.string === expected);
            assert.ok(label, 'the HUD lists all companions with their current seats and abilities');
            const [x] = center(label.node), [scale] = label.node.worldMatrix();
            const width = label.node.getComponent<UITransform>(UITransform)!.width * scale;
            assert.ok(x + width + 8 * scale < mockScreen.width - inset, 'the complete crew stays inside the safe area');
        }
        for (const lang of ['th','en'] as const) {
            setLang(lang); resizeScreen(667,375,notch);
            checkCrewStatus([t('hud.catJump'),t('hud.dogGuard'),t('animal.eagle')].join(' · '), notch.right);
        }
        crew.mount = mountAnimal(crew.mount,'elephant');
        for (const lang of ['th','en'] as const) {
            setLang(lang); resizeScreen(800,600);
            checkCrewStatus([t('hud.rideElephant'),t('animal.cat'),t('animal.dog'),t('animal.eagle')].join(' · '), 0);
        }
    } finally {
        gm.onDestroy(); resizeScreen(1280, 720);
        if (savedLanguage !== null) localStorage.setItem(LANGUAGE_KEY, savedLanguage);
        else localStorage.removeItem(LANGUAGE_KEY);
        setLang('th');
    }
}
