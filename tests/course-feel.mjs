import assert from 'node:assert/strict';

// Deliver the same input at the same wall-clock instant, including between display frames.
// The dog still has its shield and the chaser is already close when the jump starts.
function replayJump(GameSim, step, frameTimes, holdMs) {
    const sim = new GameSim({ seed: 8 });
    sim.map.animals = [{ x: sim.x, k: 'dog', taken: false }];
    sim.step(step);
    sim.chaser.stumble(true);
    sim.press();
    const events = [];
    let time = 0, frame = 0, nextFrame = frameTimes[0];
    const advanceUntil = (end) => {
        while (time < end - 1e-10) {
            const next = Math.min(end, nextFrame);
            events.push(...sim.step(next - time));
            time = next;
            if (time === nextFrame) nextFrame += frameTimes[++frame % frameTimes.length];
        }
    };
    advanceUntil(holdMs / 1000);
    sim.release();
    advanceUntil(1);
    return { events, x: sim.x, y: sim.y, speed: sim.speedNow, coins: sim.runCoins,
        mount: sim.mount, chaser: sim.chaser.distance, cause: sim.dieCause };
}

export function registerCourseFeelChecks(check, core, config, simMod, botStep, presentation) {
    const { GameSim, SIM_STEP } = simMod;

    check('airborne displays share the moving centre and roll while the natural ramp jump keeps its landing', () => {
        for (const hz of [30,60,144,165]) {
            const sim = new GameSim({seed:40}), rotation = {};
            let start, finished = false, previous, repeated = 0, turns = 0;
            for (let frame = 0; frame < hz*8 && !finished; frame++) {
                const board = sim.map.ramps.find(r => {
                    const toLip = r.x+r.len-core.MAP_STEP-sim.x;
                    return toLip>0 && toLip<75;
                });
                if (start === undefined && board && sim.grounded) {
                    start = sim.time; sim.press();
                } else if (start === undefined) botStep(sim);
                else if (sim.time-start>.47) sim.release();
                const events = sim.step(1/hz);
                if (start === undefined) continue;
                if (events.some(e => e.type==='land')) {
                    assert.ok(events.some(e => e.type==='flip' && e.perfect));
                    finished = true;
                    continue;
                }
                const pose = presentation.presentedRideFrame(sim,presentation.rideFrame(sim,0,0,0),rotation);
                const com = sim.y+presentation.ridePoint(pose,0,-29).y;
                if (hz<=60) assert.equal(presentation.rideRenderY(sim),sim.y);
                if (previous && sim.airT>.14 && sim.time===previous.tick && Math.abs(sim.vy)>180) {
                    assert.ok(Math.abs(com-previous.com)>.1, `repeated airborne position at ${hz}Hz`);
                    repeated++;
                }
                if (previous && previous.spin>60 && sim.flipAngle<340) {
                    const degrees = (previous.angle-pose.angle)*180/Math.PI;
                    assert.ok(Math.abs(degrees-720/hz)<1e-7, `uneven mid-turn at ${hz}Hz`);
                    turns++;
                }
                previous = {tick:sim.time,com,angle:pose.angle,spin:sim.flipAngle};
            }
            assert.ok(finished && turns>5);
            if (hz>120) assert.ok(repeated>4);
        }
    });

    check('fractional poses respect contact, shallow release, completed turns, and stopped simulations', () => {
        const sim = new GameSim({seed:8}), rotation = {};
        const pose = () => presentation.presentedRideFrame(sim,presentation.rideFrame(sim,0,0,0),rotation);
        sim.press();
        sim.step(config.FLIP_HOLD_SEC / 2);
        sim.step(config.FLIP_HOLD_SEC / 2 - .001);
        assert.equal(sim.flipAngle,0);
        assert.equal(pose().angle,0, 'a short tap should not preview an unconfirmed turn');
        let prior;
        for (let i = 0; i<12*8; i++) {
            sim.step(1/165); prior = pose();
            if (sim.flipAngle>10 && sim.flipAngle<35 && sim.renderAheadSec>.005) break;
        }
        assert.ok(sim.flipAngle>10 && sim.flipAngle<35);
        sim.release();
        assert.ok(Math.abs(pose().angle-prior.angle)<1e-8, 'release should retain the displayed pose at the same instant');
        sim.state = 'dead';
        const stoppedFrame = presentation.rideFrame(sim,0,0,0);
        const stoppedRotation = {last:{...rotation.last}};
        assert.equal(presentation.presentedRideFrame(sim,stoppedFrame,stoppedRotation).angle,stoppedFrame.angle);
        sim.state = 'running';
        const stopped = sim.flipAngle;
        for (let i=0;i<14;i++) {sim.step(1/165); pose();}
        assert.equal(sim.flipAngle,stopped);
        assert.ok(Math.abs(pose().angle+stopped*Math.PI/180)<1e-8);
        assert.equal(simMod.advanceFlipAngle(358,false,.006),360);
        assert.equal(simMod.advanceFlipAngle(360,false,.006),360);
        const edge = {x:100,y:100,vy:850,speedNow:500,time:0,renderAheadSec:.006,
            state:'running',grounded:false,falling:false,flying:false,isGapAt:()=>false,groundY:()=>102};
        assert.equal(presentation.rideRenderY(edge),102);
        edge.isGapAt = () => true;
        assert.ok(presentation.rideRenderY(edge)>102);
        edge.falling = true;
        assert.equal(presentation.rideRenderY(edge),edge.y);
        edge.falling = false; edge.state = 'dead';
        assert.equal(presentation.rideRenderY(edge),edge.y);
        edge.state = 'running'; edge.flying = true; edge.mount = {timeLeftSec:SIM_STEP*.5};
        assert.equal(presentation.rideRenderY(edge),edge.y, 'never continue powered lift across eagle release');
        edge.mount.timeLeftSec = 2;
        const projectedY = presentation.rideRenderY(edge);
        assert.ok(projectedY < edge.y);
        assert.equal(presentation.rideRenderY(edge),projectedY, 'repainting must not advance the flight');
    });

    check('a naturally collected passenger keeps boarding between physics ticks', () => {
        for (const hz of [144,165]) {
            const sim = new GameSim({seed:8});
            let boarding, previous, subframes = 0;
            while (sim.time < 14 && sim.state === 'running') {
                botStep(sim);
                const events = sim.step(1/hz);
                if (events.some(e => e.type === 'mount' && e.animal === 'cat')) {
                    boarding = presentation.startBoarding(sim,'cat');
                }
                if (!boarding) continue;
                const age = sim.time - boarding.startedAt;
                if (age > .27) break;
                if (age < .06) continue;
                const frame = presentation.rideFrame(sim,0,0,0);
                const passenger = presentation.boardingPose(sim,frame,boarding,0);
                if (previous && previous.time === sim.time) {
                    assert.ok(passenger.scale < previous.scale, 'the jump to the seat should keep advancing on this display frame');
                    subframes++;
                }
                previous = {time:sim.time,scale:passenger.scale};
            }
            assert.ok(subframes >= 4);
        }
    });

    check('reflections follow the painted water through biome transitions and mirrored tiles', () => {
        const wet = new Set(['vista-river','vista-terraces']);
        const mirrors = new Set();
        let blended = 0;
        const width = 960, height = 540;
        for (let meters = 0; meters < 5500; meters += 9) {
            const tiles = [], reflections = [];
            const scroll = simMod.START_X + meters*config.PX_PER_METER - width/2;
            assert.equal(presentation.paintValleyPanorama(scroll,width,height,name=>name.startsWith('vista-'),
                (...tile)=>tiles.push(tile), (...water)=>reflections.push(water)), true);
            const lastPart = tiles.at(-1)[0], changing = lastPart !== tiles[0][0];
            for (const [name,x,y,sx,sy,alpha] of reflections) {
                assert.ok(wet.has(name));
                assert.ok(tiles.some(t=>t[0]===name && t[1]===x && t[2]===y && t[3]===sx && t[4]===sy));
                const blend = changing ? tiles.at(-1)[5] : 1;
                assert.ok(Math.abs(alpha-(name===lastPart ? blend : 1-blend)) < 1e-8);
                mirrors.add(Math.sign(sx));
                if (alpha < .99) blended++;
            }
            if (tiles.length && !changing && wet.has(lastPart)) assert.equal(reflections.length,tiles.length);
        }
        assert.deepEqual([...mirrors].sort(),[-1,1]);
        assert.ok(blended > 10);
        assert.equal(presentation.paintValleyPanorama(0,width,height,()=>false,
            ()=>assert.fail('missing painting'),()=>assert.fail('unanchored water')), false);
    });

    check('roadside materials follow the local slope and stay out of ravines and ramps', () => {
        const found = new Set();
        for (const seed of [11,27,104]) {
            const s = new GameSim({seed});
            const end = 2800*config.PX_PER_METER;
            core.mapEnsure(s.map,end+1200);
            const marks = [];
            presentation.visitTrailMaterial(s,0,end,(...args)=>marks.push(args));
            assert.ok(marks.length > 400);
            for (const [name,x,y,angle,sx,sy] of marks) {
                found.add(name);
                assert.equal(name,'bg-tread-'+core.zoneAt((x-simMod.START_X)/config.PX_PER_METER).zone.id);
                for (let u=-36; u<=36; u+=3) {
                    const dx=u*sx,dy=-2*sy;
                    const wx = x+dx*Math.cos(angle)-dy*Math.sin(angle);
                    const wy = y+dx*Math.sin(angle)+dy*Math.cos(angle);
                    assert.ok(wy >= s.groundY(wx)-.1, 'paint rose above the riding surface');
                    assert.equal(s.isGapAt(wx),false);
                    assert.ok(!s.map.ramps.some(r=>wx>=r.x && wx<=r.x+r.len));
                }
            }
        }
        assert.equal(found.size,5);
    });

    check('the charging boar plants its hooves and raises dust only at physical ground contacts', () => {
        const { boarCycle, boarHoof, boarIsCharging, boarStep, boarXAfter, BoarDust } = presentation;
        const encounter = (hz) => {
            const sim = new GameSim({seed:8}), steps = [];
            const boar = {k:'boar', x:sim.x + core.BOAR_TRIGGER_PX + 60, hit:false};
            sim.map.obstacles = [boar];
            sim.map.gaps = []; sim.map.ramps = []; sim.map.animals = [];
            for (let frame = 0; frame < hz * 2; frame++) {
                if (frame === hz) { sim.press(); sim.release(); }
                steps.push(...sim.step(1/hz).filter(e => e.type === 'boar-step'));
            }
            assert.ok(steps.length >= 4);
            for (let i = 1; i < steps.length; i++) {
                assert.notEqual(steps[i].hind, steps[i-1].hind);
                assert.ok(Math.abs((steps[i].time-steps[i-1].time)*core.BOAR_SPEED-36)<1e-8);
            }
            return steps;
        };
        const steps = encounter(60);
        for (const hz of [30,75,120,144,165]) assert.deepEqual(encounter(hz),steps);
        const slope = -.3, planted = x => x+boarHoof(0,boarCycle(x),slope).x*Math.cos(slope);
        assert.ok(Math.abs(planted(720)-planted(709))<1e-8);
        const gap = {groundSlope:()=>0, isGapAt:()=>true};
        assert.equal(boarStep(gap, 720.5, 719.5),undefined);
        assert.equal(boarStep(gap, 719.5, 720.5),undefined);
        assert.equal(boarStep(gap, 720, 720),undefined);

        assert.equal(boarIsCharging(700, 0), false);
        assert.equal(boarIsCharging(699, 0), true);
        assert.equal(boarIsCharging(-80, 0), false);
        const smooth = new GameSim({seed:8});
        const moving = {k:'boar', x:smooth.x+500, hit:false};
        smooth.map.obstacles = [moving];
        let prior = moving.x;
        for (let frame = 0; frame < 24; frame++) {
            smooth.step(1/165);
            const x = boarXAfter(moving.x, smooth.renderAheadSec);
            assert.ok(Math.abs(prior-x-core.BOAR_SPEED/165)<1e-8);
            prior = x;
        }

        const dust = new BoarDust(), step = steps[0], run = {time:step.time, renderAheadSec:0};
        dust.add(run,step);
        const paint = (source = run) => {
            const shapes = [];
            dust.draw({beginPath(){}, ellipse(...args){shapes.push(args);}, setFill(){}, fill(){}},source,0,0);
            return shapes;
        };
        const before = paint();
        for (let i = 0; i < 120; i++) assert.deepEqual(paint(),before);
        assert.equal(before.length,1);
        run.time += .08;
        const after = paint();
        assert.ok(after[0][0]>before[0][0] && after[0][1]<before[0][1]);
        assert.deepEqual(paint({time:run.time}),[]);
        run.time += .4;
        assert.deepEqual(paint(),[]);
    });

    check('roadside milestones, gates and record masts find ground on both banks', () => {
        let moved = 0;
        for (const seed of [2,13,40,46,60]) {
            const m = core.createMap(seed);
            core.mapEnsure(m,config.START_X+2800*config.PX_PER_METER);
            for (const gap of m.gaps) {
                for (const width of [5,6,40]) {
                    for (let original = gap-80; original <= gap+config.GAP_WIDTH_PX+80; original += 4) {
                        const x = presentation.waysideFoot(m.gaps,original,width);
                        // The pole tips stay inside the supporting soil even when the label is in the ravine.
                        for (const foot of [x-width+.01,x,x+width-.01]) assert.equal(core.mapGapAt(m,foot),null);
                        if (x !== original) moved++;
                    }
                }
            }
        }
        assert.ok(moved>1000);
    });

    check('input edges delivered between paints keep the same takeoff, landing and payout across refresh rates', () => {
        const rates = [30,60,120,144,165];
        function run(rate, edges, splitAtInput) {
            const sim = new GameSim({seed:1}), clock = new presentation.RideInputClock();
            const events = [];
            let edge = 0, previous = 0;
            clock.frame(sim,0,0);
            for (let frame = 1; frame <= 5*rate; frame++) {
                const t = frame/rate;
                while (edge < edges.length && edges[edge][0] <= t+1e-10) {
                    const [at,down] = edges[edge++];
                    if (splitAtInput) {
                        events.push(...sim.step(at-previous));
                        previous = at;
                        if (down) sim.press(); else sim.release();
                    } else {
                        clock.setHeld(sim,down,at*1000);
                        assert.equal(sim.holding,down, 'physical button state changes immediately');
                    }
                }
                if (splitAtInput) events.push(...sim.step(t-previous));
                else events.push(...clock.frame(sim,t-previous,t*1000));
                previous = t;
            }
            return {events, x:sim.x, y:sim.y, coins:sim.runCoins, chaser:sim.chaser.distance};
        }
        const board = [[1.18,true],[1.22,false]];
        for (const [at,hold] of [[3.215,.170],[3.235,.25],[3.22,.65],[3.265,.68]]) {
            const edges = [...board,[at,true],[at+hold,false]];
            const expected = run(120,edges,hold !== .68);
            if (hold === .68) assert.ok(expected.events.some(e => e.type === 'crash' && e.reason === 'flip'));
            for (const rate of rates) assert.deepEqual(run(rate,edges,false),expected);
        }
        const taps = [...board,[3.201,true],[3.207,false],[3.218,true],[3.226,false]];
        const expected = run(120,taps,true);
        for (const rate of rates) assert.deepEqual(run(rate,taps,false),expected);
    });

    check('input during a frozen first frame, impact, pause, or restart never fast-forwards the bike', () => {
        const sim = new GameSim({seed:1}), clock = new presentation.RideInputClock();
        clock.setHeld(sim,true,4000);
        assert.equal(sim.time,0);
        assert.ok(clock.frame(sim,1/60,4210).some(e => e.type === 'jump'));
        const beforeFreeze = sim.time;
        clock.pause(sim,4210);
        clock.setHeld(sim,false,4400);
        clock.setHeld(sim,true,4450);
        assert.equal(sim.time,beforeFreeze);
        clock.pause(sim,4450);
        clock.setHeld(sim,false,54200);
        clock.frame(sim,1/60,54216);
        assert.ok(Math.abs(sim.time-beforeFreeze-1/60) < 1e-8);
        // A second edge can already have drained a jump event before paint.
        const next = new GameSim({seed:1});
        clock.reset();
        clock.frame(next,0,0);
        clock.setHeld(next,true,5);
        clock.setHeld(next,false,24);
        clock.pause(next,24);
        assert.equal(clock.frame(next,1/60,99000).filter(e => e.type === 'jump').length,1);
        assert.equal(clock.frame(next,1/60,99017).filter(e => e.type === 'jump').length,0);
        clock.reset();
        assert.equal(clock.frame(new GameSim({seed:1}),0,0).length,0);
    });

    check('impact freezes the bike for 70ms from the collision tick and uses the remainder of that paint', () => {
        const seed = 7, reference = new GameSim({seed});
        let hitTick = 0;
        while (++hitTick < 300 && !reference.step(SIM_STEP).some(e => e.type === 'crash')) {}
        assert.equal(hitTick%4,1, 'the crash should happen in the first quarter of a 30Hz frame');
        const hit = hitTick*SIM_STEP, frozenX = reference.x;
        // Both button edges below occur inside the freeze, so no ride time
        // elapses between them. After thaw the short jump advances for 100ms.
        reference.press(); reference.release(); reference.step(.1);
        for (const hz of [30,60,120,144,165]) {
            const sim = new GameSim({seed}), clock = new presentation.RideInputClock();
            const edges = [[hit+.012,true],[hit+.054,false]];
            const events = [];
            let time = 0, edge = 0, next = 1/hz;
            clock.frame(sim,0,0);
            function until(end) {
                while (time < end-1e-10) {
                    const at = Math.min(next,end);
                    while (edge < edges.length && edges[edge][0] <= at+1e-10) {
                        const [when,down] = edges[edge++];
                        clock.setHeld(sim,down,when*1000);
                        assert.equal(sim.x,frozenX);
                    }
                    events.push(...clock.frame(sim,at-time,at*1000));
                    time = at;
                    if (Math.abs(at-next)<1e-10) next += 1/hz;
                }
            }
            until(hit+.069);
            assert.equal(sim.x,frozenX);
            assert.ok(Math.abs(sim.time-hit)<1e-9);
            until(hit+.170);
            assert.equal(sim.x,reference.x);
            assert.equal(sim.y,reference.y);
            assert.equal(sim.time,reference.time);
            assert.equal(sim.flipAngle,0);
            assert.equal(events.filter(e => e.type === 'crash').length,1);
            assert.equal(events.filter(e => e.type === 'jump').length,1);
        }
    });

    check('pausing mid-impact keeps the unspent freeze and reviving starts a fresh ride clock', () => {
        const sim = new GameSim({seed:7}), clock = new presentation.RideInputClock(), hit = 133*SIM_STEP;
        let time = 0;
        while (time < hit+.023-1e-10) {
            const next = Math.min(hit+.023,time+.025);
            clock.frame(sim,next-time,next*1000); time = next;
        }
        const x = sim.x;
        clock.pause(sim,(hit+.025)*1000);
        clock.resume(50000);
        clock.frame(sim,.1,50044);
        assert.equal(sim.x,x);
        clock.frame(sim,.011,50055);
        assert.ok(sim.x>x);
        const revived = new GameSim({seed:7});
        clock.reset();
        for (let i=0;i<133;i++) clock.frame(revived,SIM_STEP,(i+1)*SIM_STEP*1000);
        revived.state = 'dead'; revived.dieCause = 'chaser';
        assert.ok(revived.revive());
        clock.reset();
        const start = revived.x;
        const events = clock.frame(revived,1/60,55000);
        assert.ok(revived.x>start);
        assert.deepEqual(Array.from(events,e=>e.type),['revive']);
    });

    check('identical input across display rates: jump, flip grades, protection, chase, and landing', () => {
        const displays = [30, 60, 75, 90, 120, 144, 165].map(hz => [1 / hz]);
        displays.push([1 / 90, 1 / 48, 1 / 144, 1 / 30, 1 / 165]);
        const holds = [...Array.from({ length: 31 }, (_, i) => 160 + i), 500, 650, 680];
        for (const ms of holds) {
            const reference = replayJump(GameSim, SIM_STEP, [SIM_STEP], ms);
            const flip = reference.events.find(e => e.type === 'flip');
            assert.equal(reference.mount.animal, 'dog');
            assert.equal(reference.mount.dogShield, true);
            if (ms === 160) assert.equal(flip, undefined);
            if (ms === 190 || ms === 500) assert.deepEqual([flip.perfect, flip.coins], [true, 2]);
            if (ms === 650) assert.deepEqual([flip.perfect, flip.coins], [false, 1]);
            if (ms === 680) assert.equal(reference.cause, 'chaser');
            for (const intervals of displays) {
                assert.deepEqual(replayJump(GameSim, SIM_STEP, intervals, ms), reference,
                    `hold ${ms}ms at intervals ${intervals}`);
            }
        }
    });

    check('repeated down events preserve a hold; lift and tap still triggers the cat double jump', () => {
        const sim = new GameSim({ seed: 5 });
        sim.map.animals = [{ x: sim.x, k: 'cat', taken: false }];
        sim.step(SIM_STEP);
        sim.press();
        sim.step(0.1);
        const held = sim.holdT;
        sim.press();
        assert.equal(sim.holdT, held);
        assert.equal(sim.mount.doubleJumpUsed, false);
        sim.release();
        sim.press();
        assert.ok(sim.step(SIM_STEP).some(e => e.type === 'jump' && e.double));
    });

    check('a downhill cat double jump keeps the rider in frame and reveals the next log in time', () => {
        for (const hz of [30, 60, 144]) {
            const sim = new GameSim({ seed: 1 });
            const map = sim.map;
            map.ys = map.ys.map((_, i) => (map.x0 + i * core.MAP_STEP) * .34);
            map.gaps = [];
            map.ramps = [];
            map.obstacles = [];
            map.animals = [{ x: sim.x, k: 'cat', taken: false }];
            sim.y = sim.groundY(sim.x);
            sim.distanceM = 3200;
            sim.speedNow = config.targetSpeedForDistance(sim.distanceM);
            sim.step(SIM_STEP);
            const logX = sim.x + 1350;
            map.obstacles = [{ x: logX, k: 'log', hit: false }];
            const view = {};
            presentation.resetRideCamera(view, sim);
            let warningTime, minHeadroom = Infinity;
            for (let frame = 0; frame < 1.4 * hz; frame++) {
                if (frame === 0 || frame === Math.round(hz / 6)) {
                    sim.press();
                    sim.release();
                }
                sim.step(1 / hz);
                presentation.updateRideCamera(view, sim, 1 / hz, 0);
                const pivotY = sim.y - view.camY;
                minHeadroom = Math.min(minHeadroom, pivotY - 110 * view.zoom);
                const screenX = 210 + (logX - sim.x - sim.speedNow * sim.renderAheadSec) * view.zoom;
                const screenY = pivotY + (sim.groundY(logX) - core.OBSTACLES.log.h - sim.y) * view.zoom;
                if (warningTime === undefined && screenX <= 955 && screenY <= 532) {
                    warningTime = (logX - sim.x - core.OBSTACLES.log.hw - 18.2) / sim.speedNow;
                }
            }
            assert.ok(warningTime >= .6, `only ${warningTime}s to read the log at ${hz}Hz`);
            assert.ok(minHeadroom >= 48, `rider near the top edge at ${hz}Hz`);
        }
    });

    check('first vine leads with a ground pass; first animal can be skipped safely during real runs', () => {
        for (let seed = 1; seed <= 128; seed++) {
            const sim = new GameSim({ seed });
            let firstAnimal, jumpedOver = false, firstVine;
            while (sim.distanceM < 185 && sim.state === 'running') {
                firstAnimal ??= sim.map.animals[0];
                firstVine ??= sim.map.obstacles.find(o => o.k === 'vine');
                if (!jumpedOver && sim.grounded && firstAnimal && firstAnimal.x - sim.x < 150) {
                    assert.ok(firstAnimal.x > sim.x, `missed the takeoff to skip the animal, seed ${seed}`);
                    sim.press();
                    sim.release();
                    jumpedOver = true;
                } else {
                    botStep(sim);
                }
                const events = sim.step(1 / 60);
                assert.ok(!events.some(e => e.type === 'crash' || e.type === 'die'),
                    `opening route failed on seed ${seed} at ${sim.distanceM}m`);
            }
            assert.ok(firstVine);
            assert.ok(jumpedOver && !firstAnimal.taken);
            assert.ok((firstAnimal.x - config.START_X) / config.PX_PER_METER <= 155);
            const m = core.createMap(seed);
            while (m.x < config.START_X + 185 * config.PX_PER_METER && !m.obstacles.some(o => o.k === 'vine')) {
                const before = m.obstacles.length;
                core.mapEnsure(m, m.x + 1);
                const added = m.obstacles.slice(before);
                if (added.some(o => o.k === 'vine')) assert.equal(added[0].k, 'vine');
            }
        }
    });

    check('rolling off a trail board and jumping at its lip collect distinct lines on natural courses', () => {
        function rideBoard(seed, lip, hz, jump, gap) {
            const sim = new GameSim({seed});
            while (sim.x < lip-230 && sim.state === 'running') {
                botStep(sim);
                sim.step(1/hz);
            }
            assert.ok(sim.map.ramps.some(r => r.x+r.len === lip), 'board missing from its seeded course');
            assert.equal(sim.map.gaps.some(x => x > lip && x < lip+80), gap);
            const coins = sim.map.coins.filter(c => c.x >= lip-70 && c.x < lip+sim.speedNow*.8);
            assert.equal(coins.length,gap ? 3 : 6);
            assert.ok(coins[0].x < lip && coins[0].h <= 40, 'the first coin should mark where to commit');
            let pressed, landed = false, perfect = false;
            while (sim.x < lip+sim.speedNow*1.4 && sim.state === 'running') {
                if (jump && pressed === undefined && sim.x >= lip-48) {
                    sim.press();
                    pressed = sim.time;
                }
                if (pressed !== undefined && sim.time >= pressed+.25) sim.release();
                for (const e of sim.step(1/hz)) {
                    assert.notEqual(e.type,'crash');
                    if (e.type === 'land') landed = true;
                    if (e.type === 'flip') perfect = e.perfect;
                }
            }
            assert.equal(sim.state,'running');
            assert.ok(landed);
            assert.equal(perfect,jump);
            return coins.map(c => !!c.taken);
        }
        for (const [seed,lip,hz] of [[1,1870,60],[25,25500,144],[49,156900,30]]) {
            const low = rideBoard(seed,lip,hz,false,false);
            const high = rideBoard(seed,lip,hz,true,false);
            assert.ok(low[0] && high[0]);
            assert.ok(high.filter((taken,i) => taken && !low[i]).length >= 2);
            assert.ok(low.some((taken,i) => taken && !high[i]));
        }
        for (const [seed,lip,hz] of [[23,4980,30],[2,12170,60],[60,11600,144]]) {
            assert.deepEqual(rideBoard(seed,lip,hz,false,true),[true,true,true]);
        }
    });

    check('the marked jump spans both flooded terraces, with a second takeoff available on their dry ridge', () => {
        function crossPools(seed, first, hz, early, retry) {
            const sim = new GameSim({seed});
            while (sim.x < first-650 && sim.state === 'running') {
                botStep(sim);
                sim.step(1/hz);
            }
            const pools = sim.map.obstacles.filter(o => o.k === 'mud' && o.x >= first && o.x < first+450);
            assert.equal(pools.length,2);
            const second = pools[1].x;
            const coins = sim.map.coins.filter(c => c.x > first-230 && c.x < second+125);
            assert.equal(coins.length,3);
            assert.ok(coins[0].x < first && coins[1].x > first && coins[1].x < second && coins[2].x > second);
            const pressedAt = coins[0].x - sim.speedNow*early;
            let firstTap = false, secondTap = false;
            const splashes = [];
            while (sim.x < second+420 && sim.state === 'running') {
                const onRidge = sim.grounded && sim.x > first+76 && sim.x < second-76;
                if (!firstTap && sim.x >= pressedAt) {
                    firstTap = true;
                    sim.press(); sim.release();
                } else if (retry && firstTap && !secondTap && onRidge) {
                    secondTap = true;
                    sim.press(); sim.release();
                }
                for (const event of sim.step(1/hz)) {
                    if (event.type === 'mud' && (event.x === first || event.x === second)) splashes.push(event.x);
                    assert.notEqual(event.type,'crash');
                }
            }
            assert.equal(sim.state,'running');
            return {second, taken:coins.filter(c => c.taken).length, splashes, secondTap};
        }
        for (const [seed,first,hz] of [[6,55170,60],[13,48790,144],[1,205380,30]]) {
            const clean = crossPools(seed,first,hz,0,false);
            assert.deepEqual(clean.splashes,[]);
            assert.equal(clean.taken,3);
            const early = crossPools(seed,first,hz,.25,false);
            assert.deepEqual(early.splashes,[early.second]);
        }
        const split = crossPools(1,205380,30,.38,true);
        assert.ok(split.secondTap);
        assert.deepEqual(split.splashes,[]);
    });

    check('a normal anticipatory jump can follow the cliff coins across to the landing', () => {
        let crossed = 0, followed = 0;
        for (const seed of [2, 8, 13, 21, 34, 55]) {
            const sim = new GameSim({ seed });
            const watched = new Map();
            while (sim.distanceM < 1100 && sim.state === 'running') {
                for (const gap of sim.map.gaps) {
                    if (watched.has(gap) || gap - sim.x < 180 || gap - sim.x > 800) continue;
                    const arc = sim.map.coins.filter(c => c.h > 55 && c.x > gap-140 && c.x < gap+280);
                    if (arc.length === 3 && arc[0].x < gap && arc[2].x > gap + config.GAP_WIDTH_PX) watched.set(gap, arc);
                }
                botStep(sim, .21);
                sim.step(1/60);
            }
            for (const [gap, arc] of watched) {
                if (sim.x < gap + 320) continue;
                crossed++;
                if (arc.every(c => c.taken)) followed++;
            }
        }
        assert.ok(crossed >= 10, 'did not encounter enough isolated cliffs with a landing coin');
        assert.ok(followed/crossed >= .75, `followed only ${followed}/${crossed} cliff arcs`);
    });

    check('each biome introduces its terrain at the start of the visit, including the second cycle', () => {
        const loopM = core.ZONES.reduce((sum, zone) => sum + zone.lengthM, 0);
        const ride = new GameSim({ seed: 42 });
        const transitions = [];
        while (ride.distanceM < loopM * 2 + 1 && ride.state === 'running') {
            botStep(ride);
            for (const e of ride.step(1 / 60)) {
                if (e.type === 'zone') {
                    assert.equal(core.ZONES[ride.zoneIndex]?.id, e.zone.id);
                    transitions.push(e.zone.id);
                }
            }
        }
        assert.equal(transitions.length, 2 * core.ZONES.length);
        for (let seed = 1; seed <= 96; seed++) {
            const m = core.createMap(seed);
            const reached = new Set();
            while (m.x < config.START_X + loopM * 2 * config.PX_PER_METER) {
                const start = (m.x - config.START_X) / config.PX_PER_METER;
                const { zone, startM } = core.zoneAt(start);
                const before = m.obstacles.length, gapsBefore = m.gaps.length;
                core.mapEnsure(m, m.x + 1);
                if (reached.has(startM) || !zone.signature.includes(m.previousBeat)) continue;
                const visibleX = Math.min(m.x, ...m.obstacles.slice(before).map(o => o.x), ...m.gaps.slice(gapsBefore));
                const firstFeatureM = (visibleX - config.START_X) / config.PX_PER_METER;
                assert.ok(firstFeatureM < startM + 150, `${zone.id} started at ${startM}, first feature at ${firstFeatureM}`);
                reached.add(startM);
            }
            assert.equal(reached.size, core.ZONES.length * 2);
        }
    });
}
