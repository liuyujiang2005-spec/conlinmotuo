// tests/run-tests.mjs — 跑: npm test
// 编译真实的 assets/scripts/*.ts, 再对编译产物断言锁定规则。
// 不依赖 Cocos 编辑器, 只要装了 devDependencies 里的 typescript 就能跑。
import { execFileSync, execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { registerBambooBridgeChecks } from './bamboo-bridge.mjs';
import { registerCourseFeelChecks } from './course-feel.mjs';
import { registerRideActorChecks } from './ride-actors.mjs';
import { registerCanvasResolutionChecks } from './canvas-resolution.mjs';
import { registerDailyChecks, registerDailyPersistenceChecks } from './daily-challenges.mjs';
import { registerRideAudioChecks } from './ride-audio.mjs';
const require = createRequire(import.meta.url);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.test-build');
mkdirSync(outDir, { recursive: true });

// 0. 全量类型检查: Cocos 组件用 tests/cc-stub.d.ts 冒充 'cc' 模块。
execSync('npx tsc -p tests/tsconfig.json', { cwd: root, stdio: 'pipe' });
console.log('ok 0 - all scripts typecheck (Cocos components via cc stub)');

execSync(
    `npx tsc assets/scripts/core.ts assets/scripts/config.ts assets/scripts/Animals.ts assets/scripts/sim.ts --outDir .test-build --module commonjs --target es2020 --lib es2020,dom --skipLibCheck --experimentalDecorators`,
    { cwd: root, stdio: 'pipe' },
);

const core = await import(path.join(outDir, 'core.js'));
const config = await import(path.join(outDir, 'config.js'));
const animals = await import(path.join(outDir, 'Animals.js'));
const simMod = await import(path.join(outDir, 'sim.js'));

/** 简单机器人: 前面最近的"要跳的"危险快到了就跳; 飞行路线上有藤蔓就不跳。 */
function botStep(sim, anticipation = .05) {
    const v = sim.speedNow || 500;
    let next = Infinity;
    for (const o of sim.map.obstacles) {
        if (o.hit || o.k === 'vine' || o.x - sim.x <= -10) continue;
        let d = o.x - core.OBSTACLES[o.k].hw - sim.x;
        if (o.k === 'boar' && o.x - sim.x < core.BOAR_TRIGGER_PX) d *= v / (v + core.BOAR_SPEED); // 冲过来的野猪: 按相对速度换算
        next = Math.min(next, d);
    }
    for (const g of sim.map.gaps) if (g - sim.x > -5) next = Math.min(next, g - sim.x);
    const vineAhead = sim.map.obstacles.some((o) => o.k === 'vine' && !o.hit && o.x - sim.x > -30 && o.x - sim.x < v);
    if (sim.grounded && next < 30 + v * anticipation && !vineAhead) { sim.press(); sim.release(); }
}

let n = 0;
const check = (name, fn) => { fn(); n += 1; console.log(`ok ${n} - ${name}`); };

// 1. 难度只靠速度: 各段速度倍率
check('speed tiers: 0m=500, 500m=600(+20%), 1500m=720, 3000m=850; smooth ramp before each tier', () => {
    assert.equal(core.speedForDistance(0), 500);
    assert.equal(core.speedForDistance(500), 600);
    assert.ok(Math.abs(core.speedForDistance(1500) - 720) < 0.01);
    assert.ok(Math.abs(core.speedForDistance(3000) - 850) < 0.01);
    // 平滑: 段前 150 米线性过渡, 到段起点正好是锁定值, 没有突变
    assert.equal(config.targetSpeedForDistance(349), 500);
    assert.ok(Math.abs(config.targetSpeedForDistance(425) - 550) < 0.01);
    assert.equal(config.targetSpeedForDistance(500), 600);
    let prev = config.targetSpeedForDistance(0);
    for (let d = 0; d < 4000; d += 1) { const v = config.targetSpeedForDistance(d); assert.ok(v >= prev && v - prev < 1, `jump at ${d}m`); prev = v; }
});

// 2. 断崖宽度全程固定
check('gap width is constant 150px / 3.2m', () => {
    assert.equal(config.GAP_WIDTH_PX, 150);
    assert.equal(config.GAP_WIDTH_METERS, 3.2);
});

// 3. 随机地图: 可复现、断崖宽度固定、难度段解锁、危险间距不出"死区"
check('random map: seeded, fixed gap width, tier-gated, no dead-zone spacing', () => {
    const a = core.createMap(42), b = core.createMap(42);
    core.mapEnsure(a, 250000); core.mapEnsure(b, 250000); // 5000 米
    assert.deepEqual(a.gaps, b.gaps, 'same seed → same map');
    assert.notDeepEqual(core.createMap(43).p1, a.p1, 'different seed → different map');
    for (let seed = 1; seed <= 40; seed++) {
        const m = core.createMap(seed);
        core.mapEnsure(m, 250000);
        // 下坡: 整体一直往下
        assert.ok(core.mapGroundY(m, 200000) > core.mapGroundY(m, 0) + 40000, 'downhill overall');
        // 开局安全区里没有障碍 / 断崖
        for (const o of m.obstacles) assert.ok(o.x >= core.MAP_INTRO_PX, `obstacle in intro @${o.x}`);
        for (const g of m.gaps) assert.ok(g >= core.MAP_INTRO_PX, `gap in intro @${g}`);
        // 开局热身段只有基础障碍
        for (const o of m.obstacles) if (o.x < 210 + core.WARMUP_M * 50 - 400) assert.ok(['rock-small', 'log', 'mud'].includes(o.k), `seed ${seed}: ${o.k} in warm-up @${o.x}`);
        // 5 种区域都出现过
        const zones = new Set(); for (let d = 0; d < 5000; d += 50) zones.add(core.zoneAt(d).zone.id);
        assert.equal(zones.size, 5);
        // 危险按位置排序: 两个危险之间要么近到一跳连过(<=110px), 要么远到能落地再跳
        const hz = [
            ...m.obstacles.filter((o) => o.k !== 'mud').map((o) => { // 泥坑只减速不算危险
                // 野猪会冲过来: 按生成时算好的相遇点检查
                if (o.k !== 'boar') return { s: o.x, e: o.x };
                let meet = o.x;
                for (let i = 0; i < 5; i++) {
                    const mm = meet / config.PX_PER_METER;
                    const v = Math.max(core.speedForDistance(mm), core.speedForDistance(mm + core.MAP_LOOKAHEAD_PX / config.PX_PER_METER));
                    meet = o.x - (core.BOAR_SPEED * core.BOAR_TRIGGER_PX) / (v + core.BOAR_SPEED);
                }
                return { s: meet, e: meet };
            }),
            ...m.gaps.map((g) => ({ s: g, e: g + config.GAP_WIDTH_PX })),
        ].sort((p, q) => p.s - q.s);
        for (let i = 1; i < hz.length; i++) {
            const d = hz[i].s - hz[i - 1].e;
            const need = core.hazardSpacing(core.speedForDistance(hz[i].s / config.PX_PER_METER));
            assert.ok(d <= 110 || d >= need - 1, `seed ${seed}: dead-zone spacing ${d.toFixed(0)}px < ${need.toFixed(0)} @${hz[i].s}`);
        }
        // 断崖之间不重叠, 宽度恒定(只存起点, 宽度永远 GAP_WIDTH_PX)
        for (let i = 1; i < m.gaps.length; i++) assert.ok(m.gaps[i] - m.gaps[i - 1] > config.GAP_WIDTH_PX);
    }
});

// 4. 追兵: 一次容错。摔第一次警告, 跑顺恢复; 没恢复前再摔 = 追上; 小失误永远不会追上
check('chaser: one strike allowed, recovers after clean running, second strike catches', () => {
    const c = new core.Chaser();
    assert.equal(c.distance, config.CHASER_START_DISTANCE);
    c.stumble(true);
    assert.equal(c.warned, true);
    assert.equal(c.caught, false, 'first fall is a warning');
    assert.equal(c.distance, config.CHASER_STRIKE_DISTANCE);
    c.update(1); // 摔完马上又摔: 被追上
    const c2 = new core.Chaser();
    c.stumble(true);
    assert.equal(c.caught, true, 'second fall before recovery = caught');
    // 跑顺: 延迟后开始恢复, 恢复满后容错回来
    c2.stumble(true);
    for (let t = 0; t < config.CHASER_RECOVER_DELAY_SEC - 0.1; t += 0.1) c2.update(0.1);
    assert.equal(c2.distance, config.CHASER_STRIKE_DISTANCE, 'no recovery during delay');
    for (let t = 0; t < config.CHASER_RECOVER_FULL_SEC + 0.5; t += 0.1) c2.update(0.1);
    assert.equal(c2.warned, false, 'strike recovered');
    assert.equal(c2.distance, config.CHASER_MAX_DISTANCE);
    c2.stumble(true);
    assert.equal(c2.caught, false, 'after recovery one more fall is only a warning again');
    // 小失误(泥坑/护盾): 就算连着很多次也不会被追上
    const c3 = new core.Chaser();
    for (let i = 0; i < 20; i++) c3.stumble(false);
    assert.equal(c3.caught, false);
    assert.equal(c3.warned, false);
});

// 5. 摩托不加速度: 有效属性里没有速度项; 黑金每项都比单买弱
check('bikes: no speed stat; black-gold weaker per stat than single bikes', () => {
    const stats = core.bikeStats('blackgold');
    assert.deepEqual(Object.keys(stats).sort(), ['jumpBonus', 'magnetRadius', 'startShield']);
    assert.ok(stats.jumpBonus < core.bikeStats('jungle').jumpBonus);
    assert.ok(stats.magnetRadius < core.bikeStats('gold').magnetRadius);
    assert.equal(core.bikeStats('starter').jumpBonus, 0);
});

// 6. 大象: 更慢、跳得更低
check('elephant: slower and jumps lower', () => {
    const f = core.mountFactors('elephant');
    assert.equal(f.speed, 0.85);
    assert.equal(f.jump, 0.7);
    assert.deepEqual(core.mountFactors('cat'), { speed: 1, jump: 1 });
});

// 6b. 在一段没有其他危险的路上读真实拾取、计时和撞击事件。
function flatAnimalCourse(bikeId = 'starter') {
    const sim = new simMod.GameSim({ seed: 13, bikeId });
    core.mapEnsure(sim.map, 20000);
    sim.map.ys.fill(sim.y);
    sim.vy = 0;
    sim.map.gaps = [];
    sim.map.obstacles = [];
    sim.map.animals = [];
    sim.map.coins = [];
    return sim;
}

function boardAnimal(sim, kind) {
    sim.map.animals.push({ k: kind, x: sim.x, taken: false });
    const events = sim.step(1 / 120);
    assert.deepEqual(events.filter(e => e.type === 'mount'), [{ type: 'mount', animal: kind }]);
    return events;
}

check('animals: eagle perches, passengers stay until a hit, elephant rides until a gap or a big rock', () => {
    function startWithAnimal(kind, bikeId) {
        const sim = flatAnimalCourse(bikeId);
        boardAnimal(sim, kind);
        return sim;
    }

    for (const pet of ['cat', 'dog', 'eagle']) {
        const sim = startWithAnimal(pet);
        if (pet === 'eagle') {
            assert.equal(sim.mount.timeLeftSec, 5);
            assert.equal(sim.canFlip, false);
            for (let frame = 0; frame < 5 * 60 - 1; frame++) sim.step(1 / 60);
            assert.equal(sim.flying, true);
            const arrival = sim.step(0.05);
            assert.equal(sim.flying, false, 'flight ends after five seconds on a clear course');
            for (let frame = 0; frame < 60; frame++) arrival.push(...sim.step(1 / 60));
            assert.deepEqual(arrival.filter(e => e.type === 'perch'), [{ type: 'perch', animal: 'eagle' }]);
            assert.ok(!arrival.some(e => e.type === 'dismount'));
            assert.equal(sim.mount.animal, 'eagle');
            assert.equal(sim.grounded, true);
            assert.equal(sim.canFlip, true);
        }
        assert.equal(sim.mount.timeLeftSec, 0);
        sim.map.animals.push({ k: pet, x: sim.x + 250, taken: false });
        for (let frame = 0; frame < 15 * 60; frame++) {
            const events = sim.step(1 / 60);
            assert.equal(sim.mount.animal, pet);
            assert.equal(sim.flying, false);
            assert.ok(!events.some(e => e.type === 'mount' || e.type === 'dismount' || e.type === 'perch'),
                `${pet} should stay with the rider when passing the same species`);
        }
        assert.equal(sim.mount.timeLeftSec, 0);
        assert.equal(sim.mount.dogShield, pet === 'dog');
        assert.equal(animals.canDoubleJump(sim.mount), pet === 'cat');
        const kind = pet === 'dog' ? 'rock-big' : 'rock-small';
        sim.map.obstacles.push({ k: kind, x: sim.x, hit: false });
        const hit = sim.step(1 / 60);
        assert.deepEqual(hit.filter(e => e.type === 'dismount'), [{ type: 'dismount', animal: pet, reason: 'hit' }]);
        assert.equal(sim.mount.animal, null);
        assert.equal(sim.state, 'running');
        assert.equal(sim.mount.dogShield, false);
        assert.equal(animals.canDoubleJump(sim.mount), false);
        if (pet === 'dog') assert.ok(hit.some(e => e.type === 'blocked' && e.by === 'dog'));
    }

    // The eagle keeps carrying the rider across a gap directly under the landing approach.
    const crossing = startWithAnimal('eagle');
    for (let frame = 0; frame < 5 * 60 - 1; frame++) crossing.step(1 / 60);
    crossing.map.gaps.push(crossing.x + 20);
    assert.ok(!crossing.step(0.1).some(e => e.type === 'perch'));
    assert.equal(crossing.flying, true);
    for (let frame = 0; frame < 2 * 60; frame++) crossing.step(1 / 60);
    assert.equal(crossing.state, 'running');
    assert.equal(crossing.grounded, true);
    assert.equal(crossing.mount.animal, 'eagle');
    assert.equal(crossing.flying, false);

    const ride = startWithAnimal('elephant', 'thai');
    assert.equal(ride.mount.timeLeftSec, 0);
    ride.map.animals.push({ k: 'elephant', x: ride.x + 500, taken: false });
    for (let frame = 0; frame < 30 * 60; frame++) {
        const events = ride.step(1 / 60);
        assert.equal(ride.ridingElephant, true);
        assert.equal(ride.mount.animal, 'elephant');
        assert.ok(!events.some(e => e.type === 'mount' || e.type === 'dismount'));
    }
    assert.equal(ride.mount.timeLeftSec, 0);
    assert.equal(ride.canFlip, false);
    assert.ok(Math.abs(ride.speedNow - config.targetSpeedForDistance(ride.distanceM) * 0.85) < 1);
    ride.press();
    ride.release();
    assert.equal(ride.vy, -config.JUMP_VELOCITY * core.mountFactors('elephant').jump);
    for (let frame = 0; frame < 60; frame++) ride.step(1 / 60);
    assert.equal(ride.grounded, true);
    ride.map.obstacles.push({ k: 'mud', x: ride.x, hit: false });
    assert.ok(ride.step(1 / 60).some(e => e.type === 'mud' && e.slowed === false));
    ride.map.obstacles.push({ k: 'rock-big', x: ride.x, hit: false });
    const shieldHit = ride.step(1 / 60);
    assert.ok(shieldHit.some(e => e.type === 'blocked' && e.by === 'shield'));
    assert.ok(!shieldHit.some(e => e.type === 'dismount'));
    assert.equal(ride.shield, false);
    assert.equal(ride.ridingElephant, true);
    ride.map.obstacles.push({ k: 'rock-small', x: ride.x, hit: false });
    assert.ok(ride.step(1 / 60).some(e => e.type === 'blocked' && e.by === 'elephant'));
    assert.equal(ride.ridingElephant, true);
    ride.map.obstacles.push({ k: 'rock-big', x: ride.x, hit: false });
    const impact = ride.step(1 / 60);
    assert.deepEqual(impact.filter(e => e.type === 'dismount'), [{ type: 'dismount', animal: 'elephant', reason: 'hit' }]);
    assert.ok(impact.some(e => e.type === 'crash' && e.reason === 'elephant'));
    assert.equal(ride.mount.animal, null);
    assert.equal(ride.ridingElephant, false);
    assert.equal(ride.state, 'running');

    const gapRide = startWithAnimal('elephant');
    const gapX = gapRide.x + 180;
    gapRide.map.gaps.push(gapX);
    const approach = gapRide.step(1 / 60);
    assert.deepEqual(approach.filter(e => e.type === 'dismount'), [{ type: 'dismount', animal: 'elephant', reason: 'gap' }]);
    assert.ok(gapRide.x < gapX);
    assert.equal(gapRide.mount.animal, null);
    assert.equal(gapRide.ridingElephant, false);
    assert.equal(gapRide.canFlip, true);
    for (let frame = 0; frame < 2 * 60; frame++) {
        botStep(gapRide);
        gapRide.step(1 / 60);
    }
    assert.ok(gapRide.x > gapX + config.GAP_WIDTH_PX && gapRide.grounded);
    assert.equal(gapRide.state, 'running');
});

check('all 24 boarding orders retain every companion, their abilities and collectible coins', () => {
    const kinds = ['cat', 'dog', 'eagle', 'elephant'];
    function orders(remaining) {
        return remaining.length === 0 ? [[]] : remaining.flatMap(kind =>
            orders(remaining.filter(other => other !== kind)).map(rest => [kind, ...rest]));
    }
    for (const order of orders(kinds)) {
        const sim = flatAnimalCourse();
        const aboard = [];
        for (const kind of order) {
            assert.equal(sim.canPickAnimal(kind), true);
            boardAnimal(sim, kind);
            aboard.push(kind);
            assert.deepEqual(sim.mount.animals, aboard, order.join(','));
            assert.equal(sim.canPickAnimal(kind), false);
            assert.equal(sim.eagleOnShoulder, aboard.includes('eagle') && !sim.flying && (aboard.includes('dog') || aboard.includes('elephant')));
            if (kind !== 'eagle') continue;
            if (aboard.includes('elephant')) {
                assert.equal(sim.flying, false, 'an eagle joins an elephant already perched');
            } else {
                assert.equal(sim.flying, true);
                sim.press(); sim.release();
                assert.ok(!sim.step(.1).some(e => e.type === 'jump'));
                const coinX = sim.x + 4;
                sim.map.coins.push({ x: coinX, h: sim.groundY(coinX) - sim.y + 35, taken: false });
                assert.ok(sim.step(1/120).some(e => e.type === 'coin'), 'a nearby coin is collectible during flight');
                const flight = [];
                for (let i = 0; i < 6 * 60; i++) flight.push(...sim.step(1/60));
                assert.equal(flight.filter(e => e.type === 'perch').length, 1);
                assert.equal(sim.grounded, true);
                assert.deepEqual(sim.mount.animals, aboard);
            }
        }
        sim.map.coins.push({ x: sim.x, h: 35, taken: false });
        assert.ok(sim.step(1/120).some(e => e.type === 'coin'));
        for (const kind of kinds) sim.map.animals.push({ k:kind, x:sim.x, taken:false });
        assert.ok(!sim.step(.1).some(e => ['mount','perch','dismount'].includes(e.type)));
        assert.equal(sim.mount.dogShield, true);
        sim.press(); sim.release(); sim.press(); sim.release();
        assert.deepEqual(sim.step(0).filter(e => e.type==='jump').map(e => e.double), [false]);
        for (let i=0; i<60; i++) sim.step(1/60);
        sim.map.gaps.push(sim.x + 190);
        assert.ok(sim.step(1/120).some(e => e.type === 'dismount' && e.animal === 'elephant'));
        sim.map.gaps = [];
        assert.deepEqual(sim.mount.animals, order.filter(kind => kind !== 'elephant'));
        assert.equal(sim.mount.dogShield, true);
        assert.equal(sim.flying, false);
        sim.press(); sim.release(); sim.press(); sim.release();
        assert.deepEqual(sim.step(0).filter(e => e.type === 'jump').map(e => e.double), [false,true]);
    }
});

check('boarding a passenger mid-jump preserves the active flip and cannot renew a spent cat jump', () => {
    const sim = flatAnimalCourse();
    sim.flipAngle = 70;
    boardAnimal(sim, 'cat');
    assert.equal(sim.flipAngle, 0, 'the first animal still starts a fresh boarding pose');
    sim.press(); sim.release();
    sim.press(); sim.release();
    assert.deepEqual(sim.step(1/120).filter(e => e.type === 'jump').map(e => e.double), [false,true]);
    sim.flipAngle = 70;
    boardAnimal(sim, 'dog');
    assert.ok(sim.flipAngle > 70, 'airborne rotation continues when the rear seat is filled');
    assert.equal(sim.mount.doubleJumpUsed, true);
    sim.press(); sim.release();
    assert.ok(!sim.step(0).some(e => e.type === 'jump'));
});

check('only the animal taking a protected impact leaves, and unprotected passengers leave on a real hit', () => {
    function hit(sim, kind) {
        sim.map.obstacles.push({ k:kind, x:sim.x, hit:false });
        return sim.step(1/120);
    }
    const sim = flatAnimalCourse('blackgold');
    for (const kind of ['elephant','cat','dog','eagle']) boardAnimal(sim, kind);
    assert.ok(hit(sim,'log').some(e => e.type === 'blocked' && e.by === 'shield'));
    assert.equal(sim.shield,false);
    const small = hit(sim,'log');
    assert.ok(small.some(e => e.type === 'blocked' && e.by === 'elephant'));
    assert.equal(sim.hasAnimal('dog'),true);
    assert.equal(sim.ridingElephant,true);
    const dismount = hit(sim,'rock-big');
    assert.deepEqual(dismount.filter(e => e.type === 'dismount').map(e => e.animal), ['elephant']);
    assert.deepEqual(sim.mount.animals, ['cat','dog','eagle']);
    const dog = hit(sim,'rock-big');
    assert.ok(dog.some(e => e.type === 'blocked' && e.by === 'dog'));
    assert.deepEqual(dog.filter(e => e.type === 'dismount').map(e => e.animal), ['dog']);
    assert.deepEqual(sim.mount.animals, ['cat','eagle']);
    const bare = hit(sim,'rock-small');
    assert.deepEqual(bare.filter(e => e.type === 'dismount').map(e => e.animal), ['cat','eagle']);

    const bike = flatAnimalCourse('thai');
    boardAnimal(bike,'eagle');
    for (let i=0;i<6*60;i++) bike.step(1/60);
    boardAnimal(bike,'dog'); boardAnimal(bike,'cat');
    assert.ok(hit(bike,'rock-small').some(e => e.type === 'blocked' && e.by === 'dog'));
    assert.equal(bike.shield,true);
    assert.ok(hit(bike,'rock-big').some(e => e.type === 'blocked' && e.by === 'shield'));
    assert.deepEqual(bike.mount.animals,['eagle','cat']);
    // A duplicate eagle can never restart flight. A newly met dog can take the empty seat.
    bike.map.animals.push({k:'eagle', x:bike.x, taken:false});
    boardAnimal(bike,'dog');
    assert.equal(bike.flying,false);
    assert.deepEqual(bike.mount.animals,['eagle','cat','dog']);
});

// 7. 金币: 买不起失败, 买得起扣钱; 每天登录只领一次
check('wallet: buy / daily login', () => {
    const restored = core.restoreWallet({ coins: '723', equippedBike: 'jungle', ownedBikes: null,
        equippedCosmetics: { cat: 'cat-bandana' }, lastLoginDay: '2026-12-02' });
    assert.equal(restored.coins, 723);
    assert.deepEqual(restored.ownedBikes, ['starter', 'jungle']);
    assert.deepEqual(restored.equippedCosmetics, { cat: 'cat-bandana' });
    assert.equal(restored.lastLoginDay, '2026-12-02');
    assert.deepEqual(core.restoreWallet(null), core.newWallet());
    for (const coins of [-1, NaN, 1 / 0, 'corrupt']) assert.equal(core.restoreWallet({ coins }).coins, 0);

    const w = core.newWallet();
    w.coins = 400;
    assert.equal(core.buyBike(w, 'jungle'), false);
    w.coins = 500;
    assert.equal(core.buyBike(w, 'jungle'), true);
    assert.equal(w.coins, 0);
    assert.ok(w.ownedBikes.includes('jungle'));
    const w2 = core.newWallet();
    assert.equal(core.claimDailyLogin(w2, '2026-11-30', 50), 50);
    assert.equal(core.claimDailyLogin(w2, '2026-11-30', 50), 0);
    assert.equal(core.claimDailyLogin(w2, '2026-12-01', 50), 50);
});

// 9. 翻跟头落地: 转满一圈摆正 = 奖励; 没摆正 = 摔跤; 没翻 = 无
check('flip landing: full rotation rewards, half rotation crashes', () => {
    const safe = config.FLIP_SAFE_DEG;
    assert.deepEqual(core.judgeFlipLanding(0, safe), { result: 'none' });
    assert.deepEqual(core.judgeFlipLanding(360, safe), { result: 'clean', flips: 1 });
    assert.deepEqual(core.judgeFlipLanding(720 + 20, safe), { result: 'clean', flips: 2 });
    assert.deepEqual(core.judgeFlipLanding(350, safe), { result: 'clean', flips: 1 });
    assert.deepEqual(core.judgeFlipLanding(180, safe), { result: 'crash' });
    assert.deepEqual(core.judgeFlipLanding(20, safe), { result: 'none' }); // 刚起转就落地: 不奖励也不摔
    // 按住 FLIP_HOLD_SEC 后转一圈, 要能在基础跳跃滞空时间内转完
    const airtime = (2 * config.JUMP_VELOCITY) / config.GRAVITY;
    assert.ok(config.FLIP_HOLD_SEC + 360 / config.FLIP_DEG_PER_SEC < airtime, 'one flip fits in a base jump');
});

// 10. 撞障碍: 小石头/倒木绊一跤(不死), 大石头才死; 狗/大象规则不变
check('obstacles: small trips, big kills; dog blocks once; elephant smashes small', () => {
    const none = animals.emptyMount();
    assert.equal(animals.onHitObstacle(none, 'rock-small').result, 'stumble');
    assert.equal(animals.onHitObstacle(none, 'rock-big').result, 'dead');
    const dog = animals.mountAnimal(none, 'dog');
    const r = animals.onHitObstacle(dog, 'rock-big');
    assert.equal(r.result, 'blocked');
    assert.equal(r.state.animal, null, 'dog runs off after blocking');
    const ele = animals.mountAnimal(none, 'elephant');
    assert.equal(animals.onHitObstacle(ele, 'rock-small').result, 'blocked');
    assert.equal(animals.onHitObstacle(ele, 'rock-big').result, 'dismount');
    // 新障碍: 倒木/藤蔓 = 摔; 大象撞碎倒木、扯断藤蔓
    assert.equal(animals.onHitObstacle(none, 'log').result, 'stumble');
    assert.equal(animals.onHitObstacle(none, 'vine').result, 'stumble');
    assert.equal(animals.onHitObstacle(ele, 'log').result, 'blocked');
    assert.equal(animals.onHitObstacle(ele, 'vine').result, 'blocked');
    // 藤蔓: 贴地钻过去没事, 跳起来撞上; 泥坑: 贴地 = 减速, 跳过去没事
    assert.equal(core.obstacleContact('vine', 0, true), null);
    assert.equal(core.obstacleContact('vine', 60, false), 'hit');
    assert.equal(core.obstacleContact('mud', 0, true), 'mud');
    assert.equal(core.obstacleContact('mud', 40, false), null);
    assert.equal(core.obstacleContact('log', 0, true), 'hit');
    assert.equal(core.obstacleContact('log', 40, false), null);
});

// 11. 每日登录用本地日期, 不用 UTC
check('todayString uses local date', () => {
    const d = new Date(2026, 0, 2, 0, 30); // 本地 1 月 2 日 00:30
    assert.equal(core.todayString(d), '2026-01-02');
});

check('a ride warning takes the only notice slot and clears the score and controls in either orientation', () => {
    const html = readFileSync(path.join(root,'prototype/index.html'),'utf8');
    const start = html.indexOf('const rideNotice = '), end = html.indexOf('/**',html.indexOf('function drawMessages(dt)'));
    assert.ok(start >= 0 && end > start);
    const source = html.slice(start,end)+'\n({showRideNotice,drawMessages})';
    for (const rotated of [false,true]) for (const narrow of [false,true]) {
        const scale=narrow ? 1/3 : 1;
        const hud = narrow ? [[16,14,140,66],[169,14,180,31],[503,14,142,37],[697,8,126,126],[824,8,126,126]]
            : [[16,14,130,63],[157,14,113,27],[776,14,55,37],[843,8,47,47],[904,8,47,47]];
        const screen = ([x,y,w,h]) => rotated
            ? {left:21+(540-y-h)*scale,right:21+(540-y)*scale,top:42+x*scale,bottom:42+(x+w)*scale,width:h*scale,height:w*scale}
            : {left:21+x*scale,right:21+(x+w)*scale,top:42+y*scale,bottom:42+(y+h)*scale,width:w*scale,height:h*scale};
        const paints=[], labels=[], textWidths={'New record!':86,'Boulder closing in':132,'สถิติใหม่':120,'หินไล่จี้':180};
        let reads=0;
        const nodes=hud.map((box,i)=>({id:i===2?'hudCoins':'',getBoundingClientRect() {reads++;return screen(box);}}));
        const ctx={measureText(text){return {width:textWidths[text]};},roundRect(x,y,w,h){paints.push([x,y,w,h]);},
            beginPath(){},fill(){},fillText(text){labels.push(text);},save(){},restore(){}};
        const api=vm.runInNewContext(source,{ctx,W:960,H:540,matchMedia:()=>({matches:rotated}),hudNoticeNodes:nodes,
            stage:{hasAttribute:()=>true,getBoundingClientRect:()=>screen([0,0,960,540])}});
        const overlap=([x,y,w,h],[a,b,c,d])=>x<a+c && x+w>a && y<b+d && y+h>b;
        for (const [record,warning] of [['New record!','Boulder closing in'],['สถิติใหม่','หินไล่จี้']]) {
            api.showRideNotice(record,true);
            api.drawMessages(.10);
            assert.equal(labels.at(-1),record);
            api.showRideNotice(warning);
            api.showRideNotice(record,true);
            for (const dt of [.001,.10,.24]) {
                paints.length=0; labels.length=0; api.drawMessages(dt);
                assert.deepEqual(labels,[warning]);
                assert.equal(paints.length,1);
                assert.ok(hud.every(h=>!overlap(paints[0],h)),'the notice obscures a HUD control');
                if (!narrow) assert.equal(paints[0][1],11,'a clear top row should stay in place');
            }
            paints.length=0; labels.length=0; api.drawMessages(2);
            assert.deepEqual(labels,[],'suppressed records do not interrupt the ride later');
        }
        assert.equal(reads,nodes.length,'another animation frame should reuse the measured HUD');
    }
});

check('every variable in the browser ride entry resolves, including in companion-only frames', () => {
    const ts = require('typescript');
    const html = readFileSync(path.join(root, 'prototype/index.html'), 'utf8');
    const file = path.join(outDir, 'browser-entry-check.js');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(block => block[1]);
    writeFileSync(file, '/* global provided by sim.js */\nvar JMSim = window.JMSim;\n' + scripts.join('\n'));
    const program = ts.createProgram([file], { checkJs: true, allowJs: true, noEmit: true,
        target: ts.ScriptTarget.ES2022, lib: ['lib.dom.d.ts', 'lib.es2022.d.ts'] });
    const missing = program.getSemanticDiagnostics().filter(d => [2304, 2552, 2448, 2454].includes(d.code));
    assert.deepEqual(missing.map(d => ts.flattenDiagnosticMessageText(d.messageText, ' ')), []);
});

// 12. 原型用的 prototype/sim.js 必须是 assets/scripts 最新打包(规则只有一份)
check('prototype/sim.js is built from current assets/scripts (single source of rules)', () => {
    const html = readFileSync(path.join(root, 'prototype/index.html'), 'utf8');
    assert.ok(html.includes('<script src="sim.js"></script>'), 'prototype loads sim.js');
    execSync('npx esbuild prototype/sim-entry.ts --bundle --format=iife --global-name=JMSim --minify --target=es2019 --outfile=.test-build/sim-check.js --banner:js="/* 自动生成，别手改：npm run build:sim（源码在 assets/scripts/） */"', { cwd: root, stdio: 'pipe' });
    const fresh = readFileSync(path.join(outDir, 'sim-check.js'), 'utf8');
    const committed = readFileSync(path.join(root, 'prototype/sim.js'), 'utf8');
    assert.equal(committed, fresh, 'prototype/sim.js 过期了: 跑 npm run build:sim');
    const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.ok(readme.includes('计划书.md'), 'README links to the plan');
});

// 13. 整局模拟: 机器人在 30 张随机图上用真实追兵跑到 3000 米, 一次不死不摔(地图公平)
check('full sim: bot clears 30 random maps to 3000m with real chaser, no falls', () => {
    for (let seed = 1; seed <= 30; seed++) {
        const sim = new simMod.GameSim({ seed });
        let crashes = 0;
        while (sim.state === 'running' && sim.distanceM < 3000) {
            botStep(sim);
            for (const e of sim.step(1 / 60)) if (e.type === 'crash') crashes++;
        }
        assert.equal(sim.state, 'running', `seed ${seed} died (${sim.dieCause}) at ${Math.floor(sim.distanceM)}m`);
        assert.equal(crashes, 0, `seed ${seed}: bot fell ${crashes}x`);
    }
});

// 14. 整局模拟: 关键规则在真实一局里成立
check('full sim: two quick falls = caught; gap death revives on far side; vine safe when riding under', () => {
    // 摔两次被追上
    const a = new simMod.GameSim({ seed: 3 });
    a.chaser.stumble(true); a.chaser.stumble(true);
    a.step(1 / 60);
    assert.equal(a.state, 'dead'); assert.equal(a.dieCause, 'chaser');
    const recap = new simMod.GameSim({ seed: 3 });
    const hit = kind => {
        recap.map.obstacles = [{ k: kind, x: recap.x, hit: false }];
        recap.step(1 / 60);
    };
    hit('rock-small'); hit('log'); recap.step(1 / 60);
    assert.equal(recap.dieCause, 'chaser');
    assert.equal(recap.lastCrash, 'log');
    assert.ok(recap.revive());
    assert.equal(recap.lastCrash, null);

    // 不跳: 第一个断崖掉下去 → 复活在对岸, 不会马上又掉
    const b = new simMod.GameSim({ seed: 11 });
    for (let i = 0; i < 60 * 120 && b.state === 'running'; i++) {
        b.chaser.distance = 320; b.chaser.warned = false; // 只看断崖
        for (const o of b.map.obstacles) o.hit = true;      // 不撞障碍
        b.step(1 / 60);
    }
    assert.equal(b.dieCause, 'gap');
    assert.ok(b.revive(), 'can revive once');
    assert.equal(b.isGapAt(b.x), false, 'revived on solid ground');
    for (let i = 0; i < 30; i++) b.step(1 / 60);
    assert.equal(b.state, 'running');
    assert.equal(b.revive(), false, 'only one revive per run');
    // 藤蔓: 贴地开过去不摔
    const c = new simMod.GameSim({ seed: 1 });
    c.map.obstacles = [{ k: 'vine', x: c.x + 300, hit: false }];
    c.map.gaps = [];
    let fell = 0;
    for (let i = 0; i < 90; i++) for (const e of c.step(1 / 60)) if (e.type === 'crash') fell++;
    assert.equal(fell, 0, 'riding under a vine is safe');
});

// 15. 金币经济: 机器人跑 1000 米平均拿到的金币, 几局能买第一辆摩托(500)
check('economy: ~3–6 runs of 1000m buy the first bike', () => {
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
        const sim = new simMod.GameSim({ seed });
        while (sim.state === 'running' && sim.distanceM < 1000) { botStep(sim); sim.step(1 / 60); }
        total += sim.runCoins;
    }
    const avg = total / 20;
    const firstBike = config.BIKES[1].price;
    const runs = firstBike / (avg + config.DAILY_LOGIN_BONUS / 3);
    assert.ok(runs >= 3 && runs <= 6, `avg ${avg.toFixed(0)} coins/1000m → ${runs.toFixed(1)} runs for first bike`);
});

// 16. Cocos 版完整流程(用假 cc 在 node 里跑 GameManager / GameView / sim): 开始 → 跑 → 暂停 → 被碾 → 复活 → 翻倍 → 车库买车
check('cocos GameManager flow runs end-to-end on mock engine', () => {
    execSync('npx esbuild tests/cocos-preview/flow-test.ts --bundle --platform=node --format=esm --target=node18 --alias:cc=./tests/cocos-preview/cc-mock.ts --outfile=.test-build/cocos-flow.mjs', { cwd: root, stdio: 'pipe' });
    const shim = 'const _s=new Map();globalThis.localStorage={getItem:k=>_s.has(k)?_s.get(k):null,setItem:(k,v)=>_s.set(k,String(v)),removeItem:k=>_s.delete(k),clear:()=>_s.clear()};';
    writeFileSync(path.join(outDir, 'cocos-flow-run.mjs'), shim + "\nawait import('./cocos-flow.mjs');\n");
    const out = execSync('node .test-build/cocos-flow-run.mjs', { cwd: root, stdio: 'pipe' }).toString();
    assert.ok(out.includes('cocos flow ok'), out);
});

// 17. 美术零件: 角色动画要用的零件图都在; SVG / 原型零件包 / Cocos PNG / 枢轴点表 四处一致
const rideArt = vm.runInNewContext(readFileSync(path.join(root, 'prototype/sim.js'), 'utf8') + '\nJMSim;');
registerRideActorChecks(check, rideArt);
registerCanvasResolutionChecks(check, rideArt.CanvasResolution);

check('valley paintings and light stay attached through mirrored hills and biome transitions', () => {
    const widths = [640,960,1280], sites = new Set(['forest-fig','bamboo-walk','field-granary','river-skiff']);
    const mirrors = new Map(), nightWindows = new Set();
    const ink = { save(){}, restore(){}, translate(){}, scale(){}, setFill(){}, beginPath(){}, fill(){},
        moveTo(){}, quadraticCurveTo(){}, ellipse(x,y) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
        nightWindows.add(Math.floor(x));
    }};
    for (const width of widths) {
        const height = 540;
        for (let meters=0; meters<5700; meters+=3) {
            const scroll = simMod.START_X+meters*config.PX_PER_METER-width/2;
            const draw = (name,x,y,sx,sy,a) => {
                if (!sites.has(name)) return;
                const half = Math.abs(sx)*120;
                assert.ok(x+half>=-2 && x-half<=width+2 && a>0 && a<=1);
                const directions = mirrors.get(name) || new Set();
                directions.add(Math.sign(sx)); mirrors.set(name,directions);
            };
            rideArt.paintValleyPanorama(scroll,width,height,()=>true,draw);
            if (meters%39 === 0) rideArt.drawValleyDetails(ink,scroll,width,height,()=>true,1,1,true);
        }
        assert.equal(rideArt.paintValleyPanorama(0,width,height,()=>false,()=>assert.fail()),false);
    }
    for (const part of sites) assert.deepEqual([...mirrors.get(part)].sort(),[-1,1]);
    assert.ok(nightWindows.size>50);
    assert.doesNotThrow(()=>rideArt.drawValleyDetails({},0,960,540,()=>true,0,4,true));
});

check('the visible vine tips mark the actual ride-under height without swinging into the safe lane', () => {
    for (const x of [1000,6309,54842]) {
        const still = [];
        rideArt.visitHangingVines(x,0,true,(...pose)=>still.push(pose));
        const later = [];
        rideArt.visitHangingVines(x,23,true,(...pose)=>later.push(pose));
        assert.deepEqual(still,later);
        for (let frame=0; frame<=120; frame++) {
            const tips = [];
            rideArt.visitHangingVines(x,frame/30,false,(dx,y,a,sx,sy)=>{
                assert.ok(Math.abs(sx)>.7 && sy>0);
                tips.push({x:dx-Math.sin(a)*66*sy,y:y+Math.cos(a)*66*sy});
            });
            const lowest = tips.reduce((a,b)=>a.y>b.y?a:b);
            assert.ok(Math.abs(lowest.x)<core.OBSTACLES.vine.hw);
            assert.ok(lowest.y<=-core.VINE_CLEARANCE+.001 && lowest.y>=-core.VINE_CLEARANCE-1);
        }
    }
});

check('farmhouses have individual foundations and only roadside plants move in the wind', () => {
    for (const seed of [1,6,15,42,139]) {
        let last = -Infinity, huts = 0;
        for (let i=0;i<1500;i++) if (rideArt.waysidePlant('terraces',i,seed)==='bg-hut') {
            assert.ok(i-last>=25); last=i; huts++;
        }
        assert.ok(huts>30);
    }
    const road = {groundY:x=>10+x*.28,isGapAt:x=>x>=120 && x<190};
    assert.equal(rideArt.waysideBase(road,'bg-ruin-wall',100,1),null);
    assert.ok(rideArt.waysideBase(road,'bg-hut',40,1)>=road.groundY(63));
    for (const name of ['bg-hut','bg-ruin-pillar','bg-ruin-wall','bg-rice']) {
        assert.equal(rideArt.waysideSway(name,3,2.6,true),0);
        assert.equal(rideArt.waysideSway(name,3,2.6,false)===0,name!=='bg-rice');
    }
});
check('riding artwork leaves the last ramp board on its tangent and boards a moving passenger seat', () => {
    const art = rideArt;
    const lip = 100, slope = -.2;
    const surface = x => x <= lip ? x * slope : 55 + (x - lip) * .2;
    const sim = {
        x: 86, y: surface(86), speedNow: 500, renderAheadSec: 0, flipAngle: 0,
        time: 2, grounded: true, falling: false, groundY: surface, isGapAt: () => false,
        map: { ramps: [{ x: 0, len: lip + core.MAP_STEP }] },
    };
    const frame = art.rideFrame(sim, Math.atan(slope), 0, 0);
    assert.ok(Math.abs(frame.angle - Math.atan(slope)) < .001, 'front tyre samples the last board instead of the floor beyond it');
    assert.ok(Math.abs(frame.y + 6) < .01, 'tyres rest on the six-pixel board surface');
    const banking = { x: -7, y: -3, angle: -1.7, size: art.PLAYER_ART_SCALE };
    for (const animal of ['cat', 'dog']) {
        const hop = { animal, startedAt: sim.time - art.HOP_SECONDS, startX: 50, startY: surface(50), startGrade: 0 };
        const arrived = art.boardingPose(sim, banking, hop, 2.4), seat = art.passengerSeat(animal, 2.4);
        assert.ok(Math.hypot(arrived.x - seat.x, arrived.y - seat.y) < .001, animal + ' lands at the transformed seat');
        assert.ok(Math.abs(arrived.scale - seat.scale) < .001);
    }
});

check('art parts: every part the rig needs exists, and svg / parts.js / png / artParts.ts are in sync', () => {
    const svgDir = path.join(root, 'prototype/art/svg');
    const svgs = readdirSync(svgDir).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, '')).sort();
    const need = ['wheel', 'rider-head', 'rider-forearm', 'cat-body', 'cat-body-run', 'cat-head', 'cat-tail', 'dog-body', 'dog-body-run', 'dog-head', 'dog-tail',
        'eagle-body', 'eagle-wing', 'eagle-perched', 'elephant-body', 'elephant-head', 'elephant-ear', 'elephant-trunk', 'elephant-leg', 'boar-body', 'boar-leg',
        ...config.BIKES.map((b) => 'bike-' + b.id),
        ...['default', 'floral', 'explorer', 'apron', 'songkran'].flatMap((o) => ['rider-torso-' + o, 'rider-upperarm-' + o]),
        ...['jeans', 'khaki'].flatMap((l) => ['rider-thigh-' + l, 'rider-shin-' + l]),
        ...config.COSMETICS.filter((c) => c.target !== 'rider' && c.id !== 'eagle-gold').map((c) => c.id),
        'eagle-wing-gold', 'eagle-folded-gold'];
    for (const n of need) assert.ok(svgs.includes(n), `缺零件图 ${n}.svg`);
    const partsJs = readFileSync(path.join(root, 'prototype/art/parts.js'), 'utf8');
    const readPack = code => {
        const env = { window: {} };
        vm.runInNewContext(code, env);
        return env.window.ART_PARTS;
    };
    const packed = readPack(partsJs);
    const titleEnv = { window: { dispatchEvent() {} }, Event };
    vm.runInNewContext(readFileSync(path.join(root, 'prototype/art/trailhead.js'), 'utf8'), titleEnv);
    const title = titleEnv.window.JMTrailhead;
    assert.equal(title.readLanguage(), rideArt.DEFAULT_LANG);
    const savedEnglish = {getItem: () => 'en'};
    assert.equal(title.readLanguage(savedEnglish, 'zh'), rideArt.readLanguage(savedEnglish,'zh'));
    assert.deepEqual(Object.keys(title.copy).sort(), Object.keys(rideArt.LANGS).sort());
    for (const [lang, entries] of Object.entries(title.copy)) {
        for (const [key, text] of Object.entries(entries)) assert.equal(text, rideArt.LANGS[lang][key], key);
    }
    const streamed = readPack(readFileSync(path.join(root, 'prototype/art/index.js'), 'utf8'));
    assert.deepEqual(Object.keys(streamed).sort(), Object.keys(packed).sort());
    const opening = ['vista-jungle', 'trail-earth', 'chaser-granite', 'ob-log', 'ob-rock-small'];
    const requested = new Map(Array.from(title.preloads, paint => [paint.image, paint.webp]));
    assert.equal(requested.size, opening.length);
    for (const name of opening) {
        const part = streamed[name];
        assert.ok(requested.has(part.image), `missing HTTP preload for ${name}`);
        assert.equal(requested.get(part.image), part.webp, `preload must request the same URL as the renderer for ${name}`);
        if (!name.startsWith('ob-')) assert.ok(part.webp, `missing compact painting for ${name}`);
    }
    for (const [name, part] of Object.entries(streamed)) {
        const full = packed[name];
        assert.deepEqual([...part.vb], [...full.vb], name);
        if (part.svg) { assert.equal(part.svg, full.svg, name); continue; }
        const bytes = readFileSync(path.resolve(root, 'prototype', part.image));
        assert.equal(full.image.split(',')[1], bytes.toString('base64'), name);
        if (part.webp) {
            const compact = readFileSync(path.resolve(root, 'prototype', part.webp));
            assert.equal(compact.toString('ascii', 8, 12), 'WEBP', name);
            assert.ok(compact.length < bytes.length, `${name} streamed variant must save bytes`);
        }
    }

    const artTs = readFileSync(path.join(root, 'assets/scripts/artParts.ts'), 'utf8');
    for (const zone of core.ZONES) {
        const name = 'vista-' + zone.id;
        const jpg = readFileSync(path.join(root, 'assets/resources/art', name + '.jpg'));
        assert.ok(partsJs.includes(jpg.toString('base64')), name + ' differs between the prototype and Creator');
        assert.ok(artTs.includes('"' + name + '":'), name + ' is missing from the Creator sprite metadata');
    }
    for (const n of svgs) {
        assert.ok(partsJs.includes(`"${n}":`), `prototype/art/parts.js 过期(缺 ${n}): 跑 npm run build:art -- --png`);
        assert.ok(artTs.includes(`"${n}":`), `artParts.ts 过期(缺 ${n}): 跑 npm run build:art -- --png`);
        assert.ok(existsSync(path.join(root, 'assets/resources/art', n + '.png')), `缺 PNG ${n}.png: 跑 npm run build:art -- --png`);
        const src = readFileSync(path.join(svgDir, n + '.svg'), 'utf8');
        assert.ok(/viewBox="[^"]+"/.test(src), `${n}.svg 没有 viewBox`);
        assert.ok(!/<text|<image|filter=/.test(src), `${n}.svg 用了不允许的元素(text / image / filter)`);
    }
});

check('language choice is Thai by default and persists independently of the wallet and preview override', () => {
    const data = new Map([['jungle-moto-save-v1','wallet']]);
    const store = { getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,value) };
    const {readLanguage, saveLanguage, LANGUAGE_KEY} = rideArt;
    assert.equal(rideArt.DEFAULT_LANG,'th');
    assert.deepEqual(Object.keys(rideArt.LANGS).sort(), ['en','th']);
    for (const value of [undefined, '', 'zh', 'zh-TW', '__proto__']) {
        assert.equal(readLanguage(store,value),'th');
    }
    assert.equal(readLanguage(store,'en'),'en');
    assert.equal(store.getItem(LANGUAGE_KEY),null);
    saveLanguage(store,'en');
    assert.equal(readLanguage(store),'en');
    assert.equal(readLanguage(store,'zh'),'en');
    assert.equal(readLanguage(store,'th'),'th');
    assert.equal(readLanguage(store),'en', 'using a preview must not persist it');
    saveLanguage(store,'th');
    assert.equal(readLanguage(store),'th');
    assert.equal(store.getItem('jungle-moto-save-v1'),'wallet');
    for (const stale of ['zh','fr','__proto__']) {
        store.setItem(LANGUAGE_KEY,stale);
        assert.equal(readLanguage(store),'th');
    }
    const blocked = {getItem() { throw Error('unavailable'); }, setItem() { throw Error('unavailable'); }};
    assert.equal(readLanguage(blocked),'th');
    assert.doesNotThrow(() => saveLanguage(blocked,'en'));
    assert.equal(readLanguage(blocked,'en'),'en');
});

check('localization: Thai and English menus, markup, literal keys and player-visible text', () => {
    const ts = require('typescript');
    const CJK = /\p{Script=Han}/u;
    const bad = [];
    // 用 TypeScript 解析成语法树, 只看字符串 / 模板字符串(注释不算)
    const scan = (file, text, isTs) => {
        const sf = ts.createSourceFile(isTs ? 'x.ts' : 'x.js', text, ts.ScriptTarget.Latest, true, isTs ? ts.ScriptKind.TS : ts.ScriptKind.JS);
        const K = ts.SyntaxKind, kinds = [K.StringLiteral, K.NoSubstitutionTemplateLiteral, K.TemplateHead, K.TemplateMiddle, K.TemplateTail];
        const walk = (node) => {
            if (kinds.includes(node.kind) && CJK.test(node.text)) bad.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${node.text.slice(0, 40)}`);
            ts.forEachChild(node, walk);
        };
        walk(sf);
    };
    const dir = path.join(root, 'assets/scripts');
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.ts'))) scan('assets/scripts/' + f, readFileSync(path.join(dir, f), 'utf8'), true);
    for (const page of ['prototype/index.html','prototype/art/sheet.html','tests/cocos-preview/index.html']) {
        const html = readFileSync(path.join(root, page), 'utf8');
        for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) scan(page + ' <script>', m[1], false);
        const markup = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
        for (const line of markup.split('\n')) if (CJK.test(line)) bad.push(page + ': ' + line.trim().slice(0,60));
    }
    assert.deepEqual(bad, [], 'Unexpected Chinese in a player-facing string:\n' + bad.join('\n'));
    const keysOf = (f) => [...readFileSync(path.join(root, 'assets/scripts/lang', f), 'utf8').matchAll(/^\s*'([^']+)':/gm)].map(m => m[1]).sort();
    const canonical = keysOf('th.ts');
    const tokens = value => (value.match(/\{\w+\}|<[^>]+>/g) || []).sort();
    for (const lang of ['th', 'en']) {
        const keys = keysOf(lang + '.ts');
        assert.equal(new Set(keys).size, keys.length, lang + ' contains duplicate keys');
        assert.deepEqual(keys, canonical, lang + ' translation keys');
        for (const key of keys) {
            const value = rideArt.LANGS[lang][key];
            assert.ok(!CJK.test(value), lang + '.' + key + ' contains Chinese');
            if (key !== 'language.th' && key !== 'language.en') {
                const plain = value.replace(/\{\w+\}|<[^>]+>/g, '');
                assert.ok(!(lang === 'th' ? /[A-Za-z]/ : /\p{Script=Thai}/u).test(plain), lang + '.' + key + ' mixes languages');
            }
            assert.ok(value.trim(), lang + '.' + key + ' is empty');
            assert.deepEqual(tokens(value), tokens(rideArt.LANGS.th[key]), lang + '.' + key);
        }
    }
    // 代码里用到的 key 都在表里
    const used = new Set();
    for (const f of [...readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f)), path.join(root, 'prototype/index.html')]) {
        const src = readFileSync(f, 'utf8');
        for (const m of src.matchAll(/\b(?:t|tx|tPlain|S\.t)\('([\w.-]+)'/g)) used.add(m[1]);
        for (const m of src.matchAll(/data-i18n(?:-title)?="([\w.-]+)"/g)) used.add(m[1]);
    }
    const missing = [...used].filter((k) => !k.endsWith('.') && k !== 'key' && !canonical.includes(k)); // 'crash.' + 原因 这种拼出来的不查
    assert.deepEqual(missing, [], '代码里用到但文字表里没有的 key: ' + missing.join(', '));
});

check('the illustrated guide ships both complete dictionaries and uses the same saved choice as the game', () => {
    const guide = vm.runInNewContext(readFileSync(path.join(root,'prototype/art/gallery-lang.js'),'utf8') + '\nJMGallery;');
    const html = readFileSync(path.join(root,'prototype/art/sheet.html'),'utf8');
    assert.deepEqual(Object.keys(guide.copy).sort(), ['en','th']);
    assert.deepEqual(Object.keys(guide.copy.th).sort(), Object.keys(guide.copy.en).sort());
    assert.match(html, /<html lang="th">/);
    assert.match(html, /id="staticPreview"/);
    const bakedText = [...html.matchAll(/data-gallery-text="([\w.-]+)"[^>]*>([^<]*)<\//g)];
    assert.ok(bakedText.some(([,key]) => key === 'gallery.animalsPreview'));
    assert.ok(bakedText.length > 8);
    for (const [,key,value] of bakedText) assert.equal(value.replace(/&amp;/g, '&'), guide.copy.th[key], key);
    assert.ok(!Object.keys(rideArt.LANGS.th).some(key => key.startsWith('gallery.')));
    const used = [...html.matchAll(/["'](gallery\.[\w.-]+)["']/g)].map(m => m[1]);
    for (const lang of ['th','en']) {
        const table = lang + 'Gallery';
        const source = require('esbuild').buildSync({entryPoints:[path.join(root,'assets/scripts/lang', table + '.ts')],
            bundle:true, write:false, format:'iife', globalName:'Source'}).outputFiles[0].text;
        const current = vm.runInNewContext(source + '\nSource.' + table);
        for (const key of used) assert.ok(guide.copy[lang][key], lang + '.' + key);
        for (const [key, value] of Object.entries(guide.copy[lang])) {
            assert.ok(value.trim() && !/\p{Script=Han}/u.test(value),key);
            assert.equal(value, key.startsWith('gallery.') ? current[key] : rideArt.LANGS[lang][key], key);
        }
        assert.equal(guide.readLanguage({getItem: () => lang}), lang);
    }
    assert.equal(guide.readLanguage(), 'th');
});

// Ask for one more pixel to advance the normal generator by exactly one beat.
check('course rhythm: forgiving first jump, bounded quiet stretches, contrasting sequences', () => {
    const combinations = new Set();
    for (let seed = 1; seed <= 24; seed++) {
        const m = core.createMap(seed);
        let beatCount = 0, quiet = 0, withoutVine = 0;
        while (m.x < 3500 * config.PX_PER_METER) {
            const start = m.x, obstacleCount = m.obstacles.length, gapCount = m.gaps.length;
            core.mapEnsure(m, start + 1);
            const sequence = [
                ...m.obstacles.slice(obstacleCount),
                ...m.gaps.slice(gapCount).map(x => ({ x, k: 'gap' })),
            ].sort((a, b) => a.x - b.x).map(o => o.k);
            if (beatCount === 0) {
                assert.ok(sequence.length === 1 && ['rock-small', 'log'].includes(sequence[0]),
                    `seed ${seed}: first beat should teach a recoverable jump, got ${sequence}`);
            }
            beatCount++;
            quiet = sequence.length === 0 ? quiet + 1 : 0;
            assert.ok(quiet <= 2, `seed ${seed}: three quiet beats by ${start / config.PX_PER_METER}m`);
            if (start >= core.WARMUP_M * config.PX_PER_METER) {
                withoutVine = sequence.includes('vine') ? 0 : withoutVine + 1;
                assert.ok(withoutVine <= 5, `seed ${seed}: six post-warmup beats without a ground pass`);
            }
            if (sequence.length > 1) combinations.add(sequence.join('/'));
        }
    }
    assert.ok(combinations.has('vine/log'), 'generate a grounded approach followed by a jump');
    assert.ok(combinations.has('log/vine/gap'), 'generate a jump, grounded pass, and second jump');
});

// Await ad completion before counting a test as passed.
const checkAsync = async (name, run) => { await run(); check(name, () => {}); };
await checkAsync('rewarded trials leave the wallet intact, persist per bike and reset at local midnight', async () => {
    const data = new Map();
    const store = {getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v)};
    let day = '2026-12-05';
    const trials = () => new rideArt.BikeTrials(store, () => day);
    const wallet = core.newWallet();
    wallet.coins = 43;
    const before = JSON.stringify(wallet);
    const first = trials();
    assert.equal(await first.watch(wallet, 'starter', async () => true), false);
    assert.equal(await first.watch(wallet, 'thai', async () => true), true);
    assert.equal(await trials().watch(wallet, 'thai', async () => true), false);
    assert.equal(await trials().watch(wallet, 'gold', async () => true), true);
    assert.deepEqual([...data.keys()], [rideArt.TRIAL_KEY]);
    day = '2026-12-06';
    assert.equal(await first.watch(wallet, 'thai', async () => true), true);
    assert.equal(JSON.stringify(wallet), before);
});

await checkAsync('simultaneous ads use the local day of completion and keep other bikes in the ledger', async () => {
    const wallet = core.newWallet(), data = new Map(), finish = [];
    const store = {getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,value)};
    let day = '2026-12-05', current = true;
    const newTab = () => new rideArt.BikeTrials(store, () => day);
    const ad = () => new Promise(resolve => finish.push(resolve));
    const claims = [
        newTab().watch(wallet, 'thai', ad), newTab().watch(wallet, 'thai', ad),
        newTab().watch(wallet, 'gold', ad), newTab().watch(wallet, 'blackgold', ad, () => current)
    ];
    day = '2026-12-06';
    current = false;
    for (const done of finish) done(true);
    assert.deepEqual(await Promise.all(claims), [true, false, true, false]);
    assert.deepEqual(JSON.parse(data.get(rideArt.TRIAL_KEY)), {day, bikes: ['thai','gold']});
    assert.equal(newTab().available(wallet, 'thai'), false);
    assert.equal(newTab().available(wallet, 'blackgold'), true);
});

await checkAsync('an interrupted, rejected, duplicated or stale ad cannot spend the daily trial', async () => {
    const wallet = core.newWallet(), trials = new rideArt.BikeTrials();
    let finish, current = true, requests = 0;
    const ad = () => { requests++; return new Promise(resolve => { finish = resolve; }); };
    const first = trials.watch(wallet, 'thai', ad, () => current);
    assert.equal(await trials.watch(wallet, 'gold', ad), false);
    assert.equal(requests, 1);
    current = false;
    finish(true);
    assert.equal(await first, false);
    assert.equal(await trials.watch(wallet, 'thai', async () => false), false);
    assert.equal(await trials.watch(wallet, 'thai', async () => { throw Error('ad failed'); }), false);
    assert.equal(await trials.watch(wallet, 'thai', async () => true), true);
    assert.equal(trials.available(wallet, 'gold'), true);
});

registerDailyChecks(check, rideArt);
await registerDailyPersistenceChecks(checkAsync, rideArt);
registerCourseFeelChecks(check, core, config, simMod, botStep, rideArt);
registerBambooBridgeChecks(check, core, config, simMod, animals, rideArt);
await registerRideAudioChecks(check, root, checkAsync);

check('Cocos preview: palette changes reuse canvases and keep the visible working set', () => {
    const fixture = path.join(outDir, 'tint-check.cjs');
    require('esbuild').buildSync({entryPoints: [path.join(root, 'tests/cocos-preview/tint-test.ts')], bundle: true,
        platform: 'node', outfile: fixture, logLevel: 'silent'});
    execFileSync(process.execPath, [fixture], {cwd: root, stdio: 'pipe'});
});

console.log(`\nAll ${n} checks passed.`);
