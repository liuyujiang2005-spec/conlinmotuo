import assert from 'node:assert/strict';

export function registerDailyChecks(check, game) {
    const { DailyChallenges, dailySelection, GameSim, newWallet, restoreWallet } = game;
    const allIds = ['flips', 'distance', 'coins', 'cat', 'dog', 'eagle', 'elephant', 'perfect', 'gaps'];
    const dates = Array.from({ length: 365 }, (_, day) =>
        new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10));
    const includesTask = (day, id) => dailySelection(day).some(task => task.id === id);
    function challenge(id) {
        const day = dates.find(date => includesTask(date, id));
        assert.ok(day, 'missing task in annual pool: ' + id);
        const wallet = newWallet();
        const daily = new DailyChallenges(wallet, () => {}, () => day);
        daily.startRun();
        return {daily, card: () => daily.cards().find(card => card.id === id)};
    }

    check('local dates select three distinct reproducible tasks with reachable targets and modest coin rewards', () => {
        const found = new Set(), combinations = new Set();
        for (const day of dates) {
            const list = dailySelection(day);
            assert.deepEqual(dailySelection(day), list);
            const ids = list.map(task => task.id);
            assert.equal(list.length, 3);
            assert.equal(new Set(ids).size, 3);
            combinations.add([...ids].sort().join('/'));
            for (const task of list) {
                found.add(task.id);
                assert.equal(task.key, 'dailyTasks.' + task.id);
                assert.ok(Number.isInteger(task.target) && task.target >= 1);
                assert.ok(Number.isInteger(task.reward) && task.reward > 0);
            }
            assert.ok(list.reduce((sum, task) => sum + task.reward, 0) < game.BIKES[1].price);
        }
        assert.deepEqual([...found].sort(), [...allIds].sort());
        assert.ok(combinations.size > 3);
    });

    check('single-ride goals keep the best ride while a revive continues the current attempt', () => {
        const flipTask = challenge('flips');
        const flip = {type:'flip', flips:1, coins:1, perfect:false};
        const goal = flipTask.card().target;
        assert.ok(goal >= 2);
        flipTask.daily.advance([flip], 10);
        flipTask.daily.startRun();
        assert.equal(flipTask.daily.changes().length, 0);
        flipTask.daily.advance([flip], 11);
        assert.equal(flipTask.card().value, 1, 'separate rides cannot be added for a single-ride goal');
        flipTask.daily.advance([{type:'die', cause:'gap'}, {type:'revive'}, {...flip, flips:goal-1}], 15);
        assert.equal(flipTask.card().value, goal);

        const distance = challenge('distance');
        const halfway = Math.floor(distance.card().target / 2);
        distance.daily.advance([], halfway);
        distance.daily.startRun();
        distance.daily.advance([], halfway);
        assert.equal(distance.card().value, halfway);
        distance.daily.advance([{type:'revive'}], distance.card().target);
        assert.equal(distance.card().value, distance.card().target);
    });

    check('coins, perfect landings and animal boarding use only their matching gameplay events', () => {
        const coins = challenge('coins');
        coins.daily.advance([{type:'flip', flips:3, coins:9, perfect:true}], 0);
        coins.daily.advance([{type:'coin'}], 2);
        coins.daily.startRun();
        coins.daily.advance([{type:'coin'}, {type:'coin'}], 3);
        assert.equal(coins.card().value, Math.min(3, coins.card().target));

        const perfect = challenge('perfect');
        perfect.daily.advance([{type:'land', impact:1200}, {type:'flip', flips:2, perfect:false}], 4);
        assert.equal(perfect.card().value, 0);
        perfect.daily.advance([{type:'flip', flips:3, perfect:true}], 6);
        assert.equal(perfect.card().value, 1, 'one landing, even after three rotations');
        for (const animal of ['cat','dog','eagle','elephant']) {
            const boarding = challenge(animal);
            boarding.daily.advance([{type:'perch', animal:'eagle'}, {type:'dismount', animal, reason:'hit'}], 2);
            assert.equal(boarding.card().value, 0);
            boarding.daily.advance([{type:'mount', animal}], 3);
            assert.equal(boarding.card().value, 1);
        }
    });

    check('a reward and its receipt survive a wallet reload and can only be claimed once', () => {
        const day = dates.find(date => includesTask(date, 'coins'));
        let saved;
        let wallet = newWallet();
        wallet.coins = 17;
        const open = () => new DailyChallenges(wallet, () => { saved = JSON.stringify(wallet); }, () => day);
        let daily = open();
        daily.startRun();
        const card = () => daily.cards().find(task => task.id === 'coins');
        const {target, reward} = card();
        daily.claim('coins');
        assert.equal(wallet.coins, 17, 'no early reward');
        const completed = daily.advance(Array.from({length:target}, () => ({type:'coin'})), 12);
        assert.equal(completed.filter(task => task.id === 'coins').length, 1);
        assert.equal(daily.advance([{type:'coin'}], 13).length, 0, 'announce completion only once');
        assert.equal(daily.changes().find(row => row.card.id === 'coins').delta, target);
        daily.flush();
        assert.ok(saved);
        wallet = restoreWallet(JSON.parse(saved));
        daily = open();
        assert.equal(card().value, target);
        daily.claim('coins');
        assert.equal(wallet.coins, 17 + reward);
        assert.equal(card().claimed, true);
        // No explicit flush: claiming must commit both wallet and receipt before returning.
        wallet = restoreWallet(JSON.parse(saved));
        daily = open();
        daily.claim('coins');
        assert.equal(wallet.coins, 17 + reward);
        assert.equal(card().claimed, true);
    });

    check('midnight clears the old progress and summary even when a ride is still open', () => {
        const i = dates.findIndex((day, i) => i + 1 < dates.length && includesTask(day, 'coins') && includesTask(dates[i+1], 'coins'));
        assert.ok(i >= 0);
        let day = dates[i];
        const wallet = newWallet();
        const daily = new DailyChallenges(wallet, () => {}, () => day);
        daily.startRun();
        daily.advance([{type:'coin'}, {type:'coin'}], 100);
        day = dates[i+1];
        assert.ok(daily.cards().every(card => card.value === 0 && !card.claimed));
        assert.equal(daily.changes().length, 0);
        daily.advance([{type:'coin'}], 103);
        const coins = daily.cards().find(card => card.id === 'coins');
        assert.equal(coins.value, 1);
    });

    check('gap credit requires a real jump and landing beyond the far edge, independent of frame rate', () => {
        function ride(jump, fly, hz, badLanding = false) {
            const sim = new GameSim({seed:13});
            game.mapEnsure(sim.map, 20000);
            sim.map.ys.fill(sim.y);
            sim.vy = 0;
            sim.map.obstacles = [];
            sim.map.animals = [];
            sim.map.coins = [];
            const lip = sim.x + 75;
            sim.map.gaps = [lip];
            if (fly) sim.mount = game.mountAnimal(sim.mount, 'eagle');
            if (jump) { sim.press(); sim.release(); }
            const events = [];
            for (let n = 0; n < hz * 2 && sim.state === 'running'; n++) {
                if (badLanding && sim.vy > 300 && sim.y > sim.groundY(sim.x) - 60) sim.flipAngle = 170;
                const emitted = sim.step(1 / hz);
                if (emitted.some(e => e.type === 'gap-clear')) {
                    assert.ok(sim.x > lip + game.GAP_WIDTH_PX);
                    assert.ok(emitted.some(e => e.type === 'land'), 'credit should accompany the landing');
                }
                events.push(...emitted);
            }
            return {events, sim};
        }
        for (const hz of [30,120]) {
            const cleared = ride(true, false, hz);
            const counts = cleared.events.filter(event => event.type === 'gap-clear');
            assert.equal(counts.length, 1);
            const task = challenge('gaps');
            task.daily.advance(cleared.events, cleared.sim.distanceM);
            assert.equal(task.card().value, 1);
        }
        const crash = ride(true, false, 60, true);
        assert.ok(crash.events.some(e => e.type === 'crash' && e.reason === 'flip'));
        assert.ok(crash.events.every(e => e.type !== 'gap-clear'), 'a crash on landing is not a clean jump');
        const fall = ride(false, false, 60);
        assert.equal(fall.sim.dieCause, 'gap');
        assert.equal(fall.sim.revive(), true);
        fall.events.push(...fall.sim.step(1/60));
        assert.ok(fall.events.every(e => e.type !== 'gap-clear'));
        assert.ok(ride(false, true, 60).events.every(e => e.type !== 'gap-clear'));
    });
}

export async function registerDailyPersistenceChecks(checkAsync, game) {
    await checkAsync('independent wallets share claim receipts and stale saves keep coins, gear and progress', async () => {
        const data = new Map();
        const store = {getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v)};
        const day = '2026-12-02';
        const [first, second, animal] = game.dailySelection(day);
        const initial = game.newWallet();
        initial.coins = 800;
        initial.dailyChallenges = {day, progress: {[first.id]:first.target, [second.id]:second.target}, claimed:[]};
        new game.WalletPersistence(store).save(initial);
        const tab = () => {
            const disk = new game.WalletPersistence(store), wallet = disk.load();
            const tasks = new game.DailyChallenges(wallet, w => disk.save(w), () => day, disk);
            return {disk, wallet, tasks};
        };
        const a = tab(), b = tab(), stale = tab(), other = tab();
        const results = await Promise.all([a.tasks.claimOnce(first.id), b.tasks.claimOnce(first.id), other.tasks.claimOnce(second.id)]);
        assert.deepEqual(results.slice(0,2).sort((x,y)=>x-y), [0, first.reward]);
        assert.equal(results[2], second.reward);
        assert.equal(game.buyBike(stale.wallet, 'jungle'), true);
        stale.disk.save(stale.wallet);
        stale.tasks.advance([{type:'mount', animal:animal.id}], 1);
        const fresh = tab();
        assert.equal(fresh.wallet.coins, 800 - 500 + first.reward + second.reward);
        assert.equal(fresh.wallet.equippedBike, 'starter');
        assert.ok(fresh.wallet.ownedBikes.includes('jungle'));
        assert.equal(fresh.tasks.cards().find(c => c.id === animal.id).value, 1);
        assert.equal(await fresh.tasks.claimOnce(first.id), 0);
        assert.equal(await fresh.tasks.claimOnce(second.id), 0);
        b.wallet.coins += 3;
        b.disk.sync(b.wallet);
        assert.equal(b.wallet.coins, fresh.wallet.coins + 3);
        assert.ok(b.wallet.ownedBikes.includes('jungle'));
    });
}
