import assert from 'node:assert/strict';

export function registerBambooBridgeChecks(check, core, config, { GameSim }, animals, presentation) {
    const circuit = core.ZONES.reduce((m, zone) => m + zone.lengthM, 0);
    const toX = m => config.START_X + m * config.PX_PER_METER;

    check('each bamboo visit has one seeded pair of broken decks above a continuous lower road', () => {
        for (const seed of [1, 8, 23, 57]) {
            const limit = toX(circuit + 960);
            const map = core.createMap(seed), streamed = core.createMap(seed);
            core.mapEnsure(map, limit);
            for (let x = 2000; x < limit; x += 1700) core.mapEnsure(streamed, x);
            core.mapEnsure(streamed, limit);
            assert.deepEqual(streamed.bridges, map.bridges);
            assert.equal(map.bridges.length, 2);
            for (const [lap, bridge] of map.bridges.entries()) {
                const [first, second] = bridge.decks;
                assert.ok(bridge.approachX > toX(lap * circuit + 450) && bridge.mudX < toX(lap * circuit + 950));
                assert.ok(bridge.approachX < first.x && first.endX < second.x && second.endX < bridge.mudX);
                const vine = map.obstacles.find(o => o.k === 'vine' && o.x === bridge.vineX);
                assert.ok(vine && Number.isFinite(vine.vineTopY));
                assert.ok(map.obstacles.some(o => o.k === 'mud' && o.x === bridge.mudX));
                assert.ok(!map.gaps.some(x => x >= bridge.approachX - config.GAP_WIDTH_PX && x <= bridge.mudX + 180));
                for (const deck of bridge.decks) {
                    for (let x = deck.x; x <= deck.endX; x += 24) {
                        assert.ok(core.mapGroundY(map, x) - core.bridgeDeckY(deck, x) > 75,
                            'the lower road needs clearance for a mounted rider');
                    }
                }
            }
            const last = map.bridges[1];
            core.mapTrim(map, last.approachX);
            assert.deepEqual(map.bridges, [last], 'streaming past one bridge must retain the upcoming crossing');
        }
    });

    function approach(seed, bikeId, lap, party = []) {
        const sim = new GameSim({ seed, bikeId });
        core.mapEnsure(sim.map, toX(lap * circuit + 960));
        const bridge = sim.map.bridges[lap];
        sim.x = bridge.approachX - 260;
        sim.distanceM = (sim.x - config.START_X) / config.PX_PER_METER;
        sim.speedNow = config.targetSpeedForDistance(sim.distanceM);
        for (const animal of party) sim.mount = animals.mountAnimal(sim.mount, animal);
        sim.speedNow *= animals.factorsForMount(sim.mount).speed;
        sim.y = sim.groundY(sim.x); sim.vy = sim.groundSlope(sim.x) * sim.speedNow;
        return { sim, bridge };
    }

    function ride({sim, bridge}, taps, hz) {
        const contacts = [], events = [];
        let tap = 0;
        while (sim.state === 'running' && sim.x < bridge.mudX + sim.speedNow * .95 && !sim.falling) {
            if (tap < taps.length && sim.x >= taps[tap]) {
                sim.press(); sim.release(); tap++;
            }
            events.push(...sim.step(1 / hz));
            if (sim.bridgeDeck && sim.grounded) {
                assert.ok(Math.abs(core.bridgeDeckY(sim.bridgeDeck, sim.x) - sim.y) < 1e-6);
                const index = bridge.decks.indexOf(sim.bridgeDeck);
                if (contacts.at(-1) !== index) contacts.push(index);
            }
        }
        assert.ok(sim.state === 'running' && !sim.falling);
        assert.ok(!events.some(e => e.type === 'die' || e.type === 'gap-clear'), 'broken boards have a real lower road');
        return {contacts, events};
    }

    check('the upper line is rideable with normal taps on all five bikes in both bamboo speed tiers', () => {
        for (const [lap, seed] of [[0, 8], [1, 23]]) {
            for (const [i, bike] of config.BIKES.entries()) {
                const entry = approach(seed, bike.id, lap);
                const {sim, bridge} = entry, [a, b] = bridge.decks;
                const speed = sim.speedNow;
                const taps = [bridge.approachX, a.endX - speed * .18, b.endX - speed * .12];
                const {contacts, events} = ride(entry, taps, [30, 60, 144][i % 3]);
                assert.deepEqual(contacts, [0, 1], bike.id);
                assert.equal(events.filter(e => e.type === 'jump').length, 3);
                assert.ok(!events.some(e => ['mud','blocked','crash'].includes(e.type)), bike.id);
                assert.ok(sim.grounded && !sim.bridgeDeck);
            }
        }
    });

    check('the lower route, dropped board and elephant can all continue with their passengers', () => {
        const party = ['cat', 'dog'];
        for (const scenario of ['lower', 'miss', 'short', 'elephant']) {
            const mounted = scenario === 'elephant' ? [...party, 'elephant'] : party;
            const entry = approach(8, 'starter', 0, mounted), {sim, bridge} = entry;
            const lowerJump = bridge.mudX - sim.speedNow * .25;
            const taps = {
                lower: [lowerJump],
                miss: [bridge.approachX, lowerJump],
                short: [bridge.approachX - sim.speedNow * .34, lowerJump],
                elephant: [],
            }[scenario];
            const {contacts, events} = ride(entry, taps, 60);
            assert.deepEqual(contacts, scenario === 'miss' ? [0] : [], scenario);
            assert.deepEqual(sim.mount.animals, mounted);
            assert.ok(!events.some(e => ['dismount','blocked','crash'].includes(e.type)), scenario);
            const mud = events.filter(e => e.type === 'mud');
            if (scenario === 'elephant') assert.ok(mud.length === 1 && !mud[0].slowed);
            else assert.equal(mud.length, 0);
        }
    });
    check('the broken bridge leaves both choices untutored and rewards the starter bike for its higher line', () => {
        for (const lap of [0, 1]) {
            const upper = approach(8, 'starter', lap), lower = approach(8, 'starter', lap);
            const {bridge, sim} = upper, [first, second] = bridge.decks;
            const seen = {}, shown = new Set();
            const approachX = lower.sim.x;
            lower.sim.x = bridge.approachX;
            assert.equal(presentation.nearestTrailHint(lower.sim, seen, shown, () => assert.fail('bridge spent a tutorial hint')), null);
            assert.equal(shown.size, 0);
            assert.deepEqual(seen, {});
            lower.sim.x = approachX;
            const speed = sim.speedNow;
            const highRide = ride(upper, [bridge.approachX, first.endX - speed * .18, second.endX - speed * .12], 60);
            const lowRide = ride(lower, [bridge.mudX - speed * .25], 60);
            const highCoins = highRide.events.filter(e => e.type === 'coin');
            const lowCoins = lowRide.events.filter(e => e.type === 'coin');
            assert.ok(highCoins.some(c => c.x > bridge.approachX && c.x < first.x));
            assert.ok(highCoins.some(c => c.x > first.endX && c.x < second.x));
            assert.ok(highCoins.length > lowCoins.length && lowCoins.length > 0);
        }
    });
}
