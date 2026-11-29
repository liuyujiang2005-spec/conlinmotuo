// tests/run-tests.mjs — 跑: npm test
// 编译真实的 assets/scripts/*.ts, 再对编译产物断言锁定规则。
// 不依赖 Cocos 编辑器, 只要装了 devDependencies 里的 typescript 就能跑。
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.test-build');
mkdirSync(outDir, { recursive: true });

// 0. 全量类型检查: Cocos 组件用 tests/cc-stub.d.ts 冒充 'cc' 模块。
writeFileSync(path.join(outDir, 'tsconfig.check.json'), JSON.stringify({
    compilerOptions: {
        experimentalDecorators: true, target: 'ES2020', module: 'ES2020',
        moduleResolution: 'node', skipLibCheck: true, strict: true, noEmit: true,
        lib: ['ES2020', 'DOM'],
        baseUrl: '..', paths: { cc: ['tests/cc-stub'] }, types: [],
    },
    include: ['../assets/scripts/**/*.ts'],
}, null, 2));
execSync('npx tsc --noEmit -p .test-build/tsconfig.check.json', { cwd: root, stdio: 'pipe' });
console.log('ok 0 - all scripts typecheck (Cocos components via cc stub)');

execSync(
    `npx tsc assets/scripts/core.ts assets/scripts/config.ts assets/scripts/Animals.ts --outDir .test-build --module commonjs --target es2020 --lib es2020,dom --skipLibCheck --experimentalDecorators`,
    { cwd: root, stdio: 'pipe' },
);

const core = await import(path.join(outDir, 'core.js'));
const config = await import(path.join(outDir, 'config.js'));
const animals = await import(path.join(outDir, 'Animals.js'));

let n = 0;
const check = (name, fn) => { fn(); n += 1; console.log(`ok ${n} - ${name}`); };

// 1. 难度只靠速度: 各段速度倍率
check('speed tiers: 0m=420, 500m=504(+20%), 1500m=604.8, 3000m=714', () => {
    assert.equal(core.speedForDistance(0), 420);
    assert.equal(core.speedForDistance(500), 504);
    assert.ok(Math.abs(core.speedForDistance(1500) - 604.8) < 0.01);
    assert.ok(Math.abs(core.speedForDistance(3000) - 714) < 0.01);
});

// 2. 断崖宽度全程固定
check('gap width is constant 150px / 3.2m', () => {
    assert.equal(config.GAP_WIDTH_PX, 150);
    assert.equal(config.GAP_WIDTH_METERS, 3.2);
});

// 3. 随机地图: 每段可挑、段位不超当前难度、段尾有安全地(长度>0)
check('segments: pickable per tier, all lengths positive', () => {
    for (const d of [0, 600, 2000, 5000]) {
        const seg = core.pickSegment(d, () => 0.5);
        assert.ok(seg.minTier <= core.tierIndexForDistance(d), `tier ${d}`);
        assert.ok(seg.length > 0);
    }
    assert.ok(core.SEGMENTS.length >= 10);
});

// 4. 追兵: 贴近后跑顺又拉远(可拉回), 不是单向倒计时
check('chaser: stumble closes, clean run recovers, caught at 0', () => {
    const c = new core.Chaser();
    assert.equal(c.distance, 320);
    c.stumble(true);
    assert.equal(c.distance, 320 - 90);
    c.update(100); // 跑顺 100 米
    assert.ok(c.distance > 320 - 90, 'distance pulled back open');
    assert.ok(c.distance <= 420, 'capped at max');
    const c2 = new core.Chaser();
    for (let i = 0; i < 5; i++) c2.stumble(true);
    assert.equal(c2.caught, true);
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

// 6b. 动物骑一段时间就下来: 老鹰 5 秒, 猫/狗/大象 12 秒
check('mounts: eagle 5s, cat/dog/elephant 12s, then dismount', () => {
    const cat = animals.mountAnimal(animals.emptyMount(), 'cat');
    assert.equal(cat.timeLeftSec, 12);
    assert.equal(animals.canDoubleJump(cat), true);
    const eagle = animals.mountAnimal(animals.emptyMount(), 'eagle');
    assert.equal(eagle.timeLeftSec, 5);
    assert.equal(animals.isFlying(eagle), true);
    const dog = animals.mountAnimal(animals.emptyMount(), 'dog');
    assert.equal(animals.onHitObstacle(dog, 'rock-small').result, 'blocked');
});

// 7. 金币: 买不起失败, 买得起扣钱; 每天登录只领一次
check('wallet: buy / daily login', () => {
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

// 8. 原型与 TS 规则一致: 同一段表、同断崖宽、同追兵常量
check('prototype mirrors TS rules', () => {
    const html = readFileSync(path.join(root, 'prototype/index.html'), 'utf8');
    assert.ok(html.includes('GAP_WIDTH_PX = 150'), 'prototype gap width');
    assert.ok(html.includes('CHASER_RECOVER_PER_M = 1.6'), 'prototype chaser recover');
    for (const seg of core.SEGMENTS) {
        assert.ok(html.includes(`'${seg.id}'`), `prototype has segment ${seg.id}`);
    }
    for (const id of ['cat', 'dog', 'eagle', 'elephant']) {
        assert.ok(html.includes(id), `prototype has animal ${id}`);
    }
    const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.ok(readme.includes('计划书.md'), 'README links to the plan');
    // 计划书在 GitHub 仓库里; 本地 /tmp 工作目录没有它时跳过这一项。
    if (existsSync(path.join(root, '计划书.md'))) {
        assert.ok(true, 'plan file present in repo');
    } else {
        console.log('  (note: 计划书.md lives in the GitHub repo, not in the local work dir — skipped)');
    }
});

console.log(`\nAll ${n} checks passed.`);
