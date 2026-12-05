// 在 node 里用假 cc 跑一遍 Cocos 版完整流程(npm test 调用)。
import assert from 'node:assert/strict';
import { AudioClip, AudioSource, Graphics, Label, Node, resources, touch, key, KeyCode, game as ccGame, mockScreen } from './cc-mock';
import { CocosRideAudio } from '../../assets/scripts/cocosRideAudio';
import { MUSIC_VOLUME } from '../../assets/scripts/rideAudio';
import { GameManager } from '../../assets/scripts/GameManager';
import { TikTokMinis } from '../../assets/scripts/TikTokMinis';
import { BIKES, type AnimalId } from '../../assets/scripts/config';
import { checkLandscapeLayout } from './layout-test';
import { Pen } from '../../assets/scripts/Pen';
import { mountAnimal } from '../../assets/scripts/Animals';
import { dailySelection, todayString, mapEnsure } from '../../assets/scripts/core';
import { t } from '../../assets/scripts/i18n';

// Simulate only when no TikTok host exists. A partial SDK must never grant a paid trial.
{
    const host = globalThis as typeof globalThis & { TTMinis?: { game?: unknown }; tt?: unknown };
    assert.equal(TikTokMinis.isInTikTok, false);
    assert.equal(await TikTokMinis.showRewardedVideoAd('trial'), true);
    try {
        for (const marker of [{TTMinis:{}}, {TTMinis:{game:{}}}, {tt:{}}]) {
            Object.assign(host, marker);
            assert.equal(TikTokMinis.isInTikTok, true);
            assert.equal(await TikTokMinis.showRewardedVideoAd('trial'), false);
            delete host.TTMinis;
            delete host.tt;
        }
        host.TTMinis = {}; // Some clients expose the modern marker and a working legacy SDK.
        for (const result of ['ended','legacy-ended','closed','missing','error','rejected','threw']) {
            const finished = result === 'ended' || result === 'legacy-ended';
            let close!: (data: {isEnded?: boolean}) => void;
            let fail!: () => void;
            const sdk = {createRewardedVideoAd: ({adUnitId}: {adUnitId: string}) => {
                assert.equal(adUnitId, 'trial');
                return {
                    onClose: (callback: typeof close) => { close = callback; },
                    onError: (callback: typeof fail) => { fail = callback; },
                    show: () => {
                        if (result === 'threw') throw Error('host failure');
                        if (result === 'rejected') return Promise.reject(Error('ad unavailable'));
                        if (result === 'error') fail();
                        else close(result === 'missing' ? {} : {isEnded:finished});
                        close({isEnded:true}); // A late callback must not undo cancellation.
                        return Promise.resolve();
                    },
                };
            }};
            host.TTMinis = result === 'legacy-ended' ? {} : {game:sdk};
            host.tt = result === 'legacy-ended' ? sdk : undefined;
            assert.equal(await TikTokMinis.showRewardedVideoAd('trial'), finished, result);
        }
        delete host.tt;
        host.TTMinis = {game:{createRewardedVideoAd: () => ({})}};
        assert.equal(await TikTokMinis.showRewardedVideoAd('trial'), false);
    } finally {
        delete host.tt;
        delete host.TTMinis;
    }
}

// The road and its sprites share the same centred viewport after a resize.
// Exercise both curve control points and the implicit first move in a new path.
{
    const layer = new Graphics();
    const pen = new Pen(layer);
    pen.W = 720; pen.H = 540;
    pen.translate(90,110); pen.save(); pen.scale(-2,.5);
    pen.beginPath(); pen.lineTo(5,8); pen.quadraticCurveTo(2,4,6,-2); pen.lineTo(-3,2); pen.doStroke();
    assert.deepEqual(layer.ops[0].paths, [
        {t:'M',p:[-280,156]}, {t:'Q',p:[-274,158,-282,161]}, {t:'L',p:[-264,159]},
    ]);
    pen.restore(); pen.W = 1200;
    pen.beginPath(); pen.moveTo(10,20); pen.doStroke();
    assert.deepEqual(layer.ops[1].paths,[{t:'M',p:[-500,140]}]);
}

function sourceNamed(root: Node, name: string): AudioSource {
    return root.children.find(n => n.name === name)!.getComponent<AudioSource>(AudioSource)!;
}

// Loops follow current intent. Pickups that happened before a clip arrived stay quiet.
{
    const original = resources.load;
    const pending = new Map<string, () => void>();
    resources.load = (path, type, cb) => {
        assert.equal(type, AudioClip);
        pending.set(path, () => original(path, type, cb));
    };
    try {
        for (const state of ['paused', 'running', 'disposed']) {
            pending.clear();
            const app = new Node('LateAudio');
            const audio = new CocosRideAudio(app);
            assert.equal(pending.size, 11);
            assert.ok([...pending.keys()].every(path => /^sound\/[a-z-]+$/.test(path)), 'Creator resolves AudioClip resources by extensionless path');
            const music = sourceNamed(app, 'trail-music');
            const engine = sourceNamed(app, 'engine');
            const cat = sourceNamed(app, 'cat');
            const coin = sourceNamed(app, 'coin');
            const high = sourceNamed(app, 'coin-high');
            const calls: string[] = [];
            for (const node of app.children) {
                const voice = node.getComponent<AudioSource>(AudioSource)!;
                voice.play = () => { calls.push('play ' + node.name); };
                voice.pause = () => { calls.push('pause ' + node.name); };
                voice.stop = () => { calls.push('stop ' + node.name); };
            }
            audio.setPlaying(true);
            audio.setEngine(.12);
            audio.playCue('coin', .2);
            if (state === 'paused') { audio.setPlaying(false); audio.setEngine(0); audio.stopEffects(); }
            if (state === 'disposed') audio.dispose();
            for (const finish of pending.values()) finish();
            assert.deepEqual(calls.filter(call => call.startsWith('play')), state === 'running' ? ['play trail-music', 'play engine'] : []);
            if (state !== 'disposed') {
                for (const node of app.children) {
                    assert.equal(node.getComponent<AudioSource>(AudioSource)!.clip!.url, '../../assets/resources/sound/' + node.name + '.m4a');
                }
                assert.equal(music.clip?.name, 'trail-music'); assert.equal(music.loop, true);
                assert.equal(music.volume, MUSIC_VOLUME);
                assert.equal(engine.loop, true); assert.equal(cat.loop, false);
                assert.equal(coin.loop, false); assert.equal(high.loop, false);
                audio.setPlaying(true); audio.setPlaying(true);
                audio.setEngine(.1); audio.setEngine(.15);
                assert.equal(engine.volume, .15);
                assert.equal(calls.filter(call => call === 'play engine').length, 1);
                audio.setPlaying(false); audio.setPlaying(false); audio.setPlaying(true);
                assert.deepEqual(calls.filter(call => call.endsWith('trail-music')), ['play trail-music','pause trail-music','play trail-music']);
                calls.length = 0;
                audio.playCue('cat', .3); audio.playCue('coin', .2); audio.playCue('coin-high', .25);
                assert.deepEqual(calls, ['play cat', 'play coin', 'stop coin', 'play coin-high']);
                assert.equal(cat.volume, .3); assert.equal(high.volume, .25);
                audio.setEngine(0); audio.stopEffects();
                assert.deepEqual(calls.slice(4), ['stop engine', 'stop cat', 'stop coin-high']);
                audio.dispose();
            }
            calls.length = 0;
            audio.setPlaying(true); audio.setEngine(.12); audio.playCue('cat', .3); audio.dispose();
            assert.deepEqual(calls, []);
            assert.ok(app.children.every(n => n.getComponent<AudioSource>(AudioSource)!.clip === null));
        }
    } finally { resources.load = original; }
}

const root = new Node('Canvas');
const gm = root.addComponent(GameManager);
gm.fixedSeed = 947;
gm.onLoad();
const gameRoot = root.children.find(n => n.name === 'Game')!;
const soundtrack = sourceNamed(gameRoot, 'trail-music');
const effects: string[] = [];
for (const node of gameRoot.children) {
    const source = node.getComponent<AudioSource>(AudioSource);
    if (source && source !== soundtrack) source.play = () => { effects.push(node.name); };
}
const playback: string[] = [];
soundtrack.play = () => playback.push('play');
soundtrack.pause = () => playback.push('pause');
const k = mockScreen.height / 540, W = mockScreen.width / k;
/** 点逻辑坐标 (x, y)(左上原点, 高 540)。 */
const tap = (x: number, y: number): void => { touch('down', x * k, y * k, root); touch('up', x * k, y * k, root); };
const frames = (n: number): void => { for (let i = 0; i < n; i++) gm.update(1 / 60); };

frames(30);
assert.equal(gm.currentState, 'menu');
assert.deepEqual(playback, []);
tap(W * 0.069 + 75, 343); // 起点出发
assert.equal(gm.currentState, 'running', 'start button starts a run');

// Tapping a HUD control must not leak a jump to the playfield beneath it.
const initialHeight = gm.currentSim.y;
tap(W - 32, 33);
assert.equal(gm.currentState, 'paused');
assert.equal(gm.currentSim.grounded, true);
frames(15); assert.equal(gm.currentSim.y, initialHeight);
key('down', KeyCode.SPACE); key('up', KeyCode.SPACE);
assert.equal(gm.currentState, 'running');
assert.equal(gm.currentSim.grounded, true);
const oldMute = gm.soundMuted;
tap(W - 79, 33); assert.equal(gm.soundMuted, !oldMute);
tap(W - 79, 33); assert.equal(gm.soundMuted, oldMute);
assert.deepEqual(playback, ['play','pause','play','pause','play']);
assert.deepEqual(effects, [], 'start, pause, resume, and mute controls have no sound effect');

// 机器人跑 20 秒(点空白处 = 跳)
for (let i = 0; i < 60 * 20 && gm.currentState === 'running'; i++) {
    const s = gm.currentSim, v = s.speedNow || 420;
    let next = Infinity;
    for (const o of s.map.obstacles) if (!o.hit && o.k !== 'vine' && o.x - s.x > -10) next = Math.min(next, o.x - 40 - s.x);
    for (const g of s.map.gaps) if (g - s.x > -5) next = Math.min(next, g - s.x);
    const vine = s.map.obstacles.some((o) => o.k === 'vine' && !o.hit && o.x - s.x > -30 && o.x - s.x < v);
    if (s.grounded && next < 30 + v * 0.05 && !vine) tap(W / 2, 400);
    frames(1);
}
assert.equal(gm.currentState, 'running', 'bot survives 20s through GameManager input');
assert.ok(gm.currentSim.distanceM > 150, 'moved forward');
assert.equal(playback.length, 5, 'inputs and ride events keep the same music loop playing');
assert.equal(effects.filter(cue => cue === 'engine').length, 1, 'speed changes adjust the same motor loop');
assert.ok(effects.includes('coin') && effects.includes('coin-high'), 'the coin trail reaches both pickup sounds');
assert.equal(effects.filter(cue => cue === 'dog').length, 1, 'the dog calls once when boarding on this route');

// 切后台 = 暂停; 再点"继续"
ccGame.emit('hide');
ccGame.emit('show');
assert.equal(gm.currentState, 'paused');
const x0 = gm.currentSim.x; frames(30);
assert.equal(gm.currentSim.x, x0, 'paused sim does not move');
tap(W / 2, 240);
assert.equal(gm.currentState, 'running', 'resume button');
assert.deepEqual(playback.slice(5), ['pause','play']);

// 连摔两次 → 碾过 → 结算
const beforeDeath = effects.length;
gm.currentSim.chaser.stumble(true); gm.currentSim.chaser.stumble(true);
frames(200);
assert.equal(gm.currentState, 'over');
assert.equal(effects.slice(beforeDeath).filter(cue => cue === 'crush').length, 1, 'one impact at the actual boulder contact');

// 看广告复活(非 TikTok 环境按看完处理, 异步)
tap(W / 2 - 120, 312);
tap(W / 2 - 120, 312); tap(W / 2 + 120, 312);
await new Promise((r) => setTimeout(r, 0));
assert.equal(gm.currentState, 'running', 'revive button');
assert.deepEqual(playback.slice(7), ['pause','play'], 'results and the reward stay quiet until the revive finishes');
gm.currentSim.chaser.stumble(true); gm.currentSim.chaser.stumble(true);
frames(200);
assert.equal(gm.currentState, 'over');
assert.equal(gm.currentSim.canRevive, false, 'only one revive');

// 金币翻倍
const w1 = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins;
tap(W / 2 + 120, 312); tap(W / 2 + 120, 312);
await new Promise((r) => setTimeout(r, 0));
const w2 = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins;
assert.equal(w2 - w1, gm.currentSim.runCoins, 'double adds run coins once');
assert.equal(w1, 50 + gm.currentSim.runCoins, 'wallet = daily 50 + final run coins (revive did not double-credit)');

// A player can replay the seed without changing the next ordinary run.
const firstSeed = gm.currentSim.seed;
tap(W / 2, 444);
assert.equal(gm.currentState, 'running'); assert.equal(gm.currentSim.seed, firstSeed);
frames(35);
gm.currentSim.chaser.stumble(true); gm.currentSim.chaser.stumble(true); frames(200);
const savedBalance = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins;
const originalAd = TikTokMinis.showRewardedVideoAd;
let settle!: (value: boolean) => void, adCount = 0;
TikTokMinis.showRewardedVideoAd = () => { adCount++; return new Promise(resolve => { settle = resolve; }); };
tap(W / 2 - 120, 312); tap(W / 2 - 120, 312);
assert.equal(adCount, 1);
tap(W / 2 - 120, 376); // start another run before the old callback arrives
const nextRun = gm.currentSim;
settle(true); await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(gm.currentSim, nextRun);
assert.equal(gm.currentSim.revivesUsed, 0);
assert.equal(JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins, savedBalance);
TikTokMinis.showRewardedVideoAd = originalAd;
tap(W - 32, 33); tap(W / 2, 306);
assert.equal(gm.currentState, 'over');
tap(W / 2 - 120, 312);
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(gm.currentState, 'over', 'voluntary finish has no revive');

// 回车库, 钱够就买绿摩托
tap(W / 2 + 120, 376);
assert.equal(gm.currentState, 'menu');
const save = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!);
save.coins = 999; localStorage.setItem('jungle-moto-save-v1', JSON.stringify(save));
// 重新加载一个 GameManager 读存档
const root2 = new Node('Canvas2');
const gm2 = root2.addComponent(GameManager);
gm2.onLoad();
gm2.update(1 / 60);
// 新启动的实例先看到起点，从正常入口打开车库。
touch('down', (W * 0.069 + 215) * k, 343 * k, root2); touch('up', (W * 0.069 + 215) * k, 343 * k, root2);
const bw = Math.min(150, (W - 60) / BIKES.length - 8);
touch('down', (W / 2 + (1 - 2) * (bw + 8)) * k, 345 * k, root2); touch('up', (W / 2 + (1 - 2) * (bw + 8)) * k, 345 * k, root2);
// 点一下只弹确认框, 不扣钱
assert.equal(JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins, 999, 'tap opens confirm, does not buy yet');
// 先点“取消”: 还是不买
touch('down', (W / 2 + 84) * k, 328 * k, root2); touch('up', (W / 2 + 84) * k, 328 * k, root2);
assert.equal(JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins, 999, 'cancel does not buy');
// 再点一次卡片, 这次点“购买”
touch('down', (W / 2 + (1 - 2) * (bw + 8)) * k, 345 * k, root2); touch('up', (W / 2 + (1 - 2) * (bw + 8)) * k, 345 * k, root2);
touch('down', (W / 2 - 84) * k, 328 * k, root2); touch('up', (W / 2 - 84) * k, 328 * k, root2);
const after = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!);
assert.ok(after.ownedBikes.includes('jungle'), 'bought jungle bike');
assert.equal(after.equippedBike, 'jungle');
assert.equal(after.coins, 999 - 500);
gm.onDestroy(); gm2.onDestroy();

// The garage launches the temporary bike through an actual button and rewarded-ad callback.
{
    const app = new Node('TrialRide');
    const run = app.addComponent(GameManager);
    const touchAt = (x: number, y: number): void => { touch('down', x * k, y * k, app); touch('up', x * k, y * k, app); };
    const settle = (): Promise<void> => new Promise(finish => setTimeout(finish, 0));
    const original = TikTokMinis.showRewardedVideoAd;
    run.fixedSeed = 54; run.onLoad();
    try {
        const inventory = localStorage.getItem('jungle-moto-save-v1');
        const goldX = W / 2 + bw + 8;
        touchAt(W * .069 + 215, 343);
        let ads = 0;
        TikTokMinis.showRewardedVideoAd = async () => { ads++; return false; };
        touchAt(goldX, 345);                  // cannot afford the gold bike
        touchAt(W / 2 - 84, 328);             // the shortage dialog offers its own trial
        await settle();
        assert.equal(run.currentState, 'menu');
        assert.equal(ads, 1);
        assert.equal(localStorage.getItem('jungle-moto-save-v1'), inventory);
        TikTokMinis.showRewardedVideoAd = async () => { ads++; return true; };
        touchAt(goldX, 422); touchAt(goldX, 422);
        await settle();
        assert.equal(ads, 2, 'rapid taps show one ad');
        assert.equal(run.currentState, 'running');
        assert.equal(run.currentSim.bike.id, 'gold');
        assert.equal(localStorage.getItem('jungle-moto-save-v1'), inventory);
        const finish = (): void => {
            run.currentSim.chaser.stumble(true); run.currentSim.chaser.stumble(true);
            for (let i = 0; i < 170; i++) run.update(1/60);
            assert.equal(run.currentState, 'over');
        };
        finish();
        touchAt(W / 2 - 120, 312); await settle();
        assert.equal(run.currentState, 'running'); assert.equal(run.currentSim.bike.id, 'gold', 'revive keeps the current ride');
        finish();
        touchAt(W / 2 + 120, 376);
        assert.equal(run.currentState, 'menu');
        touchAt(goldX, 422); await settle();
        assert.equal(run.currentState, 'menu'); assert.equal(ads, 3, 'the already-used button cannot request another ad');
        touchAt(W / 2 - Math.min(W*.19,170), 157);
        assert.equal(run.currentSim.bike.id, 'jungle', 'the next ride uses the permanently equipped bike');
        const permanent = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!);
        assert.deepEqual(permanent.ownedBikes, after.ownedBikes);
        assert.equal(permanent.equippedBike, after.equippedBike);
    } finally { TikTokMinis.showRewardedVideoAd = original; run.onDestroy(); }
}


// A boarding event completes today's companion objective, from actual pickup to wallet credit.
{
    const app = new Node('DailyRide'), run = app.addComponent(GameManager);
    const initial = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!);
    delete initial.dailyChallenges;
    localStorage.setItem('jungle-moto-save-v1', JSON.stringify(initial));
    run.fixedSeed = 12; run.onLoad();
    try {
        const target = dailySelection(todayString())[2];
        const name = t(target.key, {n: target.target});
        const visible = (n: Node): Node[] => n.activeInHierarchy ? [n, ...n.children.flatMap(visible)] : [];
        const shows = (text: string): boolean => visible(app).some(n => n.getComponent<Label>(Label)?.string === text);
        const press = (x: number, y: number): void => { touch('down',x*k,y*k,app); touch('up',x*k,y*k,app); };
        assert.ok(shows(name), 'the trailhead presents today’s actual companion');
        press(W*.069+75, 343);
        const sim = run.currentSim;
        sim.map.animals = [{k:target.id as AnimalId,x:sim.x+8,taken:false}];
        for (let i=0; i<6; i++) run.update(1/60);
        assert.ok(shows(t('dailyTasks.complete', {name})));
        press(W-32,33); press(W/2,306);
        assert.equal(run.currentState, 'over'); assert.ok(shows(name+'  +1'));
        press(W/2+120,376);
        assert.ok(shows(name) && shows(t('dailyTasks.claim')));
        const paid = JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins;
        const button = visible(app).find(n=>n.name==='btn' && n.children[0].getComponent<Label>(Label)?.string===t('dailyTasks.claim'))!;
        const [, , , , x,y]=button.worldMatrix();
        for (let i=0;i<2;i++){ touch('down',mockScreen.width/2+x,mockScreen.height/2-y,app); touch('up',mockScreen.width/2+x,mockScreen.height/2-y,app); }
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(JSON.parse(localStorage.getItem('jungle-moto-save-v1')!).coins, paid+target.reward);
        assert.ok(shows(t('dailyTasks.claimed')));
    } finally { run.onDestroy(); }
}

// The same wall-clock finger release must grade the same landing on a 30Hz
// screen and a high-refresh screen. Use the public touch/key handlers.
{
    const storedNow = Object.getOwnPropertyDescriptor(performance, 'now');
    let ms = 0;
    Object.defineProperty(performance,'now',{configurable:true,value:()=>ms});
    try {
        const results = [];
        for (const hz of [30,60,120]) {
            ms = 0;
            const app = new Node('RouteClock');
            const run = app.addComponent(GameManager);
            run.fixedSeed = 1; run.onLoad();
            const x = (W*.069+75)*k, y = 343*k;
            touch('down',x,y,app); touch('up',x,y,app);
            const edges = [[1180,1],[1220,0],[3215,1],[3385,0]];
            let i = 0;
            for (let f=1; f<=hz*5; f++) {
                const tick = f*1000/hz;
                while (i<edges.length && edges[i][0]<=tick+1e-8) {
                    ms = edges[i][0];
                    key(edges[i++][1] ? 'down' : 'up',KeyCode.SPACE);
                }
                ms = tick; run.update(1/hz);
            }
            results.push([run.currentSim.x,run.currentSim.runCoins,run.currentSim.lastCrash]);
            run.onDestroy();
        }
        assert.deepEqual(results[0],results[1]);
        assert.deepEqual(results[1],results[2]);
    } finally {
        if (storedNow) Object.defineProperty(performance,'now',storedNow);
        else Reflect.deleteProperty(performance,'now');
    }
}

// Colliding at the record marker must not spend a road or cat lesson behind the alert.
{
    localStorage.setItem('jungle-moto-best', '30');
    localStorage.setItem('jungle-moto-hints-v1', '{}');
    localStorage.setItem('jungle-moto-tutorial-v1', '{}');
    const app = new Node('QuietTrail');
    const run = app.addComponent(GameManager);
    run.fixedSeed = 52; run.onLoad();
    try {
        const x = (W * .069 + 75) * k, y = 343 * k;
        touch('down',x,y,app); touch('up',x,y,app);
        const s = run.currentSim;
        mapEnsure(s.map, 10000);
        s.map.ys.fill(s.y); s.vy = 0; s.x += 1499;
        s.mount = mountAnimal(mountAnimal(s.mount,'cat'),'dog');
        s.map.obstacles = [{ k:'log', x:s.x+5, hit:false }];
        s.map.gaps = [s.x+300];
        s.map.animals = [];
        const labels = (n: Node): string[] => n.activeInHierarchy
            ? [n.getComponent<Label>(Label)?.string ?? '', ...n.children.flatMap(labels)] : [];
        const stored = (key: string) => JSON.parse(localStorage.getItem(key) || '{}');
        run.update(1/60);
        assert.ok(labels(app).includes(t('blocked.dog')));
        assert.ok(!labels(app).includes(t('banner.newBest')));
        assert.ok(!stored('jungle-moto-hints-v1').gap);
        s.map.gaps = [];
        key('down',KeyCode.SPACE); key('up',KeyCode.SPACE);
        run.update(1/60);
        assert.ok(!stored('jungle-moto-tutorial-v1').catHintShown);
        for (let i=0;i<100;i++) run.update(1/60);
        s.map.gaps = [s.x+300];
        key('down',KeyCode.SPACE); key('up',KeyCode.SPACE);
        run.update(1/60);
        assert.equal(stored('jungle-moto-hints-v1').gap, 1);
        assert.ok(!stored('jungle-moto-tutorial-v1').catHintShown);
        s.map.gaps = [];
        run.update(1/60);
        assert.ok(labels(app).includes(t('tut.keyCat')));
        assert.equal(stored('jungle-moto-tutorial-v1').catHintShown, true);
    } finally {
        run.onDestroy();
    }
}

checkLandscapeLayout();
console.log('cocos flow ok');
