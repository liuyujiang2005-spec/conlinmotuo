import assert from 'node:assert/strict';

const near = (actual, expected, epsilon = 1e-5) =>
    assert.ok(Math.abs(actual - expected) < epsilon, `${actual} differs from ${expected}`);

const noop = () => {};
const painter = {
    has: () => true, save: noop, restore: noop, translate: noop, rotate: noop,
    scale: noop, part: noop, dim: noop, fade: noop, vec: new Proxy({}, { get: () => noop }),
};
const motion = () => ({
    wheelA: 0, time: 0, elephantWalk: 0, trumpetT: 0, hopIn: null,
    eagleBoardAt: -Infinity, elephantBoardAt: -Infinity, eaglePerchedAt: -Infinity,
});
const pose = { mode: 'bike', outfit: null, t: 0, lean: .4, tuck: 0, absorb: 0, flail: 0 };

/** Observe the transforms sent to the production art painter, including socketed accessories. */
function paintedParts(draw) {
    let m = [1,0,0,1,0,0];
    const parts = new Map(), stack = [];
    function multiply(a,b,c,d,x,y) {
        const [A,B,C,D,X,Y] = m;
        m = [A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*x+C*y+X,B*x+D*y+Y];
    }
    draw({...painter, save() { stack.push(m); }, restore() { m=stack.pop(); },
        translate(x,y) { multiply(1,0,0,1,x,y); }, scale(x,y) { multiply(x,0,0,y,0,0); },
        rotate(angle) { const c=Math.cos(angle),s=Math.sin(angle); multiply(c,s,-s,c,0,0); },
        part(id) { parts.set(id,m); }});
    assert.equal(stack.length,0);
    return parts;
}

function socketPoint(socket, part, length = 0) {
    const [a,b,c,d,x,y] = socket, det = a*d-b*c;
    const dx = part[4]+part[0]*length-x, dy = part[5]+part[1]*length-y;
    return [(d*dx-c*dy)/det, (a*dy-b*dx)/det];
}

export function registerRideActorChecks(check, art) {
    check('the one cat control hint waits for a visible airtime and stays retired across pickups and runs', () => {
        const previous = art.getLang();
        try {
            for (const [lang, space] of [['en','Space'], ['th','สเปซบาร์']]) {
                art.setLang(lang);
                const s = new art.GameSim({seed:6});
                const learned = {jumped:false, flipped:false};
                const hints = new art.CatJumpHints();
                const tip = keyboard => art.controlTip(s,learned,keyboard,hints.available);
                assert.equal(tip(true),'');
                s.press(); s.release();
                assert.equal(tip(true),'', 'ordinary jumps have no repeated controls');
                s.mount = art.mountAnimal(s.mount,'cat');
                hints.observe(s,{type:'mount',animal:'cat'});
                assert.ok(tip(true).includes(space));
                assert.equal(tip(false),art.t('tut.touchCat'));
                // Higher-priority feedback owns this airtime. The renderer never calls markShown().
                for (let i=0; !s.grounded && i<150; i++) {
                    for (const event of s.step(1/60)) hints.observe(s,event);
                }
                assert.equal(s.grounded,true);
                assert.equal(hints.available,true);
                s.press(); s.release();
                assert.equal(hints.markShown(),true);
                assert.equal(hints.markShown(),false);
                assert.ok(tip(true), 'the same airborne hint stays visible on following frames');
                for (let i=0; !s.grounded && i<150; i++) {
                    for (const event of s.step(1/60)) hints.observe(s,event);
                }
                assert.equal(s.grounded,true);
                s.press(); s.release();
                assert.equal(tip(true),'');
                hints.observe(s,{type:'dismount',animal:'cat'});
                hints.observe(s,{type:'mount',animal:'cat'});
                assert.equal(tip(false),'');
                const restored = new art.CatJumpHints(true);
                assert.equal(art.controlTip(s,learned,true,restored.available),'');
                s.press(); s.release();
                const double = s.step(1/60).find(e => e.type==='jump' && e.double);
                assert.ok(double,'the cat can still double jump after the lesson is dismissed');
                assert.equal(art.learnRideControl(learned,double),true);
                assert.equal(art.learnRideControl(learned,double),false);
                s.mount.doubleJumpUsed = false;
                assert.equal(art.controlTip(s,learned,false,true),'', 'legacy learned saves are silent');
            }
        } finally { art.setLang(previous); }
    });

    check('only an approaching gap and low vine teach once; an intervening rock has priority', () => {
        const s = new art.GameSim({seed:10});
        const vine = {k:'vine', x:s.x+200, hit:false};
        const rock = {k:'rock-small', x:s.x+70, hit:false};
        s.map.obstacles = [vine,rock]; s.map.gaps = [];
        const seen = {}, shown = new Set(); let saves = 0;
        const read = () => art.nearestTrailHint(s,seen,shown,()=>saves++);
        assert.equal(read(),null);
        s.map.obstacles = [vine];
        assert.equal(read().text,art.t('hint.vine'));
        assert.equal(read().text,art.t('hint.vine'));
        assert.equal(saves,1);
        s.map.obstacles = [{...vine,x:vine.x+10}];
        assert.equal(read(),null);
        s.map.gaps = [s.x+45];
        assert.equal(read().text,art.t('hint.gap'));
        assert.equal(saves,2);
        assert.equal(art.nearestTrailHint(s,JSON.parse(JSON.stringify(seen)),new Set(),()=>saves++),null);
        assert.equal(saves,2);
    });

    check('ride notices only explain an imminent risk or spent protection', () => {
        for (const e of [{type:'perch'}, {type:'mount',animal:'cat'}, {type:'zone'}, {type:'recovered'},
            {type:'mud',slowed:true}, {type:'revive'}, {type:'crash',warning:false}, {type:'blocked',by:'elephant'},
            {type:'dismount',animal:'dog',reason:'hit'}]) assert.equal(art.rideEventNotice(e),'');
        for (const [e,key] of [[{type:'crash',warning:true},'crash.warning'],
            [{type:'blocked',by:'dog'},'blocked.dog'],[{type:'blocked',by:'shield'},'blocked.shield'],
            [{type:'dismount',animal:'elephant',reason:'gap'},'dismount.gap']]) {
            assert.equal(art.rideEventNotice(e),art.t(key));
        }
    });

    check('wet soil sprays from the local slope and settles on contact', () => {
        const ground = x => 80 + .37 * x;
        const spray = art.impactFragments('mud', 100, ground(100), 'terraces', ground, () => .5);
        assert.deepEqual(new Set(spray.map(chip => chip.material)), new Set(['water', 'mud']));
        for (const chip of spray) {
            const floor = ground(chip.x);
            assert.ok(chip.y < floor);
            art.landFragment(chip, floor);
            assert.equal(chip.y, floor);
            assert.equal(chip.vy, 0);
            assert.ok(chip.life <= .075);
        }
    });

    check('the chase boulder enters at the projected camera edge and rolls under a fixed light', () => {
        assert.equal(art.stoneInView(-140,210,.8),false);
        assert.equal(art.stoneInView(-140,210,.64),true);
        assert.equal(art.stoneInView(-40,210,.8),true);
        const stack = [], stamps = []; let angle = 0;
        const p = {...painter, save() {stack.push(angle);}, restore() {angle=stack.pop();},
            rotate(a) {angle+=a;}, part(id) {stamps.push([id,angle]);}};
        art.drawChasingStone(p,22,64,1.4);
        assert.deepEqual(stamps,[['chaser-granite',1.4],['boulder-shade',0]]);
        const s = new art.GameSim({seed:9});
        s.map.gaps=[100]; s.groundSlope = () => .45;
        for (let x=245; x<265; x+=2) {
            const c = art.stoneContact(s,x);
            assert.ok(!c.grounded || !s.isGapAt(c.x), 'dust must come from solid ground');
        }
    });

    check('roadside companions keep their idle pose and only advertise an open seat', () => {
        const s = new art.GameSim({ seed: 4 });
        s.groundY = () => 100; s.groundSlope = () => .32; s.map.gaps = [];
        const looks = { cat: 'cat-vest', dog: 'dog-cape', eagle: 'eagle-band', elephant: 'elephant-blanket' };
        const bodies = { cat: 'cat-body', dog: 'dog-body', eagle: 'eagle-perched', elephant: 'elephant-body' };
        function observe(k, ahead, seat, taken = false) {
            s.x = 320-ahead; s.mount.animal = seat;
            const parts = [], scales = [], strokes = [];
            const p = { ...painter, part(id) { parts.push(id); }, scale(x,y) { scales.push([x,y]); },
                vec: new Proxy({}, { get: (_, name) => name === 'setStroke' ? (color) => strokes.push(color) : noop }) };
            art.drawRoadsideAnimal(p,s,{ k, x:320, taken },0,0,1,looks[k],.68);
            return { parts, scales, hints: strokes.filter(c => c === '#fff1c9').length };
        }
        for (const k of Object.keys(looks)) {
            const empty = observe(k,180,null), occupied = observe(k,180,k);
            const other = k === 'dog' ? 'cat' : 'dog';
            assert.deepEqual(observe(k,180,other),empty,'a different passenger leaves this seat open');
            assert.ok(empty.parts.includes(bodies[k]) && occupied.parts.includes(bodies[k]), k);
            assert.deepEqual(empty.parts,occupied.parts);
            assert.ok(empty.hints>0); assert.equal(occupied.hints,0);
            assert.deepEqual(observe(k,15,k).scales,occupied.scales, 'a full seat should leave the waiting animal undisturbed');
            assert.equal(observe(k,-140,null).hints,0);
            assert.deepEqual(observe(k,-140,null).scales,occupied.scales);
            if (k === 'cat' || k === 'dog') assert.notDeepEqual(observe(k,33,null).scales,occupied.scales);
            const taken = observe(k,80,null,true);
            assert.equal(taken.hints,0); assert.equal(taken.parts.includes(bodies[k]),false);
            assert.equal(taken.parts.includes('prop-stump'),k==='eagle');
        }
    });

    check('rolling exposure preserves both axle contacts and the sharp garage wheels', () => {
        const sharp = art.wheelExposure(0), fast = art.wheelExposure(1.4);
        assert.equal(sharp,0); assert.equal(fast,1);
        const blend = art.wheelExposure(.175);
        near(blend,.5); near(art.wheelExposure(-.175),blend);
        const sample = (exposure, loaded = true) => {
            let x=0, y=0, alpha=1;
            const stack = [], stamps = [];
            // 只“有”车身和共用零件(每辆车自己的 wheel-xxx-thai 之类这里当作没画, 单独在下面测)
            const p = { ...painter, has: key => (key === 'bike-thai' || !key.endsWith('-thai')) && (loaded || key !== 'wheel-rolling'),
                save: () => stack.push([x,y,alpha]), restore: () => { [x,y,alpha]=stack.pop(); },
                translate: (dx,dy) => { x+=dx; y+=dy; }, fade: k => { alpha*=k; },
                part: name => { if (name.startsWith('wheel')) stamps.push({ name,x,y,alpha }); } };
            art.rigBike(p,{ id:'thai', wheelA:19, bob:2, compress:.6, exposure });
            return stamps;
        };
        const base = sample(undefined);
        assert.ok(base.length >= 4, 'rigBike 应该画出两个轮子(防止测试变成空数组比较)');
        assert.deepEqual(sample(sharp),base);
        assert.deepEqual(sample(fast,false),base);
        assert.deepEqual(sample(fast),base.map(s => ({ ...s, name:s.name==='wheel-spokes' ? 'wheel-rolling' : s.name })));
        for (const needed of ['wheel-spokes','wheel-rolling']) {
            const rolling = sample(blend).filter(s => s.name===needed);
            assert.deepEqual(rolling.map(s => [s.x,s.y]),base.filter(s => s.name==='wheel').map(s => [s.x,s.y]));
            rolling.forEach(s => near(s.alpha,.5));
        }
    });

    check('a bike uses its own wheel / fork / swingarm / shock art when drawn, the shared parts otherwise', () => {
        const drawn = (own) => {
            const names = [];
            const p = { ...painter, has: key => !key.endsWith('-gold') || key === 'bike-gold' || own.includes(key),
                save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, fade(){}, part: name => names.push(name) };
            art.rigBike(p, { id:'gold', wheelA:0, bob:0, compress:0 });
            return names;
        };
        const shared = drawn([]);
        for (const n of ['wheel','wheel-spokes','bike-fork','bike-shock','bike-swingarm','bike-gold']) assert.ok(shared.includes(n), n);
        const own = drawn(['wheel-gold','wheel-spokes-gold','bike-fork-gold','bike-shock-gold','bike-swingarm-gold']);
        for (const n of ['wheel-gold','wheel-spokes-gold','bike-fork-gold','bike-shock-gold','bike-swingarm-gold','bike-gold']) assert.ok(own.includes(n), n);
        assert.ok(!own.includes('wheel') && !own.includes('bike-fork'), 'own parts replace the shared ones');
    });

    check('tyre and hoof shadows recede at the cliff lip and follow actual support', () => {
        const s = new art.GameSim({seed: 9}), actor = motion();
        s.groundY = () => 100; s.groundSlope = () => 0; s.y = 100;
        s.map.ramps = []; s.map.gaps = [200];
        const frame = {x:0, y:0, angle:0, size:art.PLAYER_ART_SCALE};
        const patches = center => {
            s.x = center;
            const drawn = []; let x, radius, y;
            const pen = { ...painter,
                translate(cx,cy) { x = cx; y = cy; }, scale(sx) { radius = sx*32; },
                part(name) { assert.equal(name,'fx-contact'); drawn.push({ x, y, radius }); } };
            art.drawRideGroundShadow(pen,s,frame,actor,center,0,0);
            return drawn;
        };
        assert.equal(patches(140).length,3);
        for (let center = 154; center <= 395; center++) {
            for (const patch of patches(center)) {
                assert.ok(patch.x+patch.radius <= 200+1e-8 || patch.x-patch.radius >= 350-1e-8);
            }
        }
        assert.deepEqual(patches(277),[]);
        s.map.gaps = []; s.map.ramps = [{x:100,len:160}];
        assert.ok(patches(175).every(p => p.y < 100), 'shadow should fall onto the boards');
        s.y -= 290; assert.deepEqual(patches(170),[]);
        s.y = 100; s.mount.animal = 'elephant';
        const first = patches(80); actor.elephantWalk = 1.3;
        const later = patches(80); assert.equal(first.length,5); assert.notDeepEqual(first,later);
        s.falling = true; assert.deepEqual(patches(80),[]);
    });

    check('the night beam follows the motorcycle through an elephant transfer', () => {
        const sim = new art.GameSim({ seed: 9 }), actor = motion();
        const drawn = night => {
            const parts = [];
            art.drawRideActors({ ...painter, part: name => parts.push(name) }, sim, art.rideFrame(sim, .2, 0, 0),
                actor, pose, {}, night);
            return [parts.includes('bike-starter'), parts.includes('fx-headlamp')];
        };
        assert.deepEqual(drawn(0), [true, false]);
        assert.deepEqual(drawn(1), [true, true]);
        sim.mount.animal = 'elephant'; sim.time = actor.elephantBoardAt = 4;
        sim.time += .15;
        assert.deepEqual(drawn(1), [true, true]);
        sim.time += .40;
        assert.deepEqual(drawn(1), [false, false]);
        sim.mount.animal = null; sim.time += .1;
        assert.deepEqual(drawn(1), [true, true]);
    });

    check('passenger leaps leave the ground at rest and match the rolling seat velocity on landing', () => {
        for (const animal of ['cat', 'dog']) {
            const sim = new art.GameSim({ seed: 29 });
            const hop = { animal, startedAt: 0, startX: 80, startY: 28, startGrade: .24 };
            const point = (t, onSeat) => {
                sim.time = t; sim.x = 46 + 550*t; sim.y = 8 - 120*t;
                const frame = { x: -3, y: 7, angle: .24 - t*8, size: art.PLAYER_ART_SCALE };
                const at = onSeat ? art.passengerSeat(animal,1.3) : art.boardingPose(sim,frame,hop,1.3);
                const world = art.ridePoint(frame,at.x,at.y);
                return [sim.x + world.x, sim.y + world.y];
            };
            const dt = 1e-5, duration = art.HOP_SECONDS;
            const start = point(0,false), push = point(dt,false), arrival = point(duration,false);
            const before = point(duration-dt,false), seat = point(duration,true), priorSeat = point(duration-dt,true);
            near(start[0],hop.startX); near(start[1],hop.startY);
            for (let axis = 0; axis < 2; axis++) {
                near((push[axis]-start[axis])/dt,0,.3);
                near(arrival[axis],seat[axis]);
                near((arrival[axis]-before[axis])/dt, (seat[axis]-priorSeat[axis])/dt, .3);
            }
        }
    });

    check('eagle leaves its stump in place and waits above a flipping bike before folding onto the rack', () => {
        for (const hz of [30,60,120]) {
            const sim = new art.GameSim({ seed: 52 }), actor = motion();
            sim.mount.animal = 'eagle'; sim.mount.timeLeftSec = 5; sim.grounded = false; sim.airT = .5;
            sim.x = 210; sim.y = 20; sim.time = actor.time = actor.eagleBoardAt = 2;
            actor.pickup = { x: 247, y: 24, grade: .3 };
            const render = () => {
                const frame = art.rideFrame(sim,.09,0,0);
                art.drawRideActors(painter,sim,frame,actor,pose,{});
                return frame;
            };
            render();
            near(actor.seatSample.x,247); near(actor.seatSample.y,4);
            near(actor.seatSample.angle,0); near(actor.seatSample.size,1.25); near(actor.seatSample.fold,1);

            for (let n = 0; n < hz; n++) {
                sim.time += 1/hz; sim.x += 500/hz; actor.time = sim.time;
                render();
            }
            sim.mount.timeLeftSec = 0; sim.holding = true;
            art.startEaglePerch(sim,art.rideFrame(sim,.09,0,0),actor);
            for (let n = 0; n < hz/2; n++) {
                sim.time += 1/hz; sim.x += 500/hz; actor.time = sim.time;
                sim.flipAngle = 720*(n+1)/hz;
                render();
                assert.ok(actor.seatSample.y < sim.y-40, 'the free bird orbited underneath the bike');
                assert.ok(Math.abs(actor.seatSample.angle % (2*Math.PI)) < .25, 'the free bird rolled with the bike');
            }
            sim.holding = false; sim.flipAngle = 0;
            let frame;
            for (let n = 0; n < hz; n++) {
                sim.time += 1/hz; sim.x += 500/hz; actor.time = sim.time;
                frame = render();
            }
            const rack = art.ridePoint(frame,-32,-38+art.chassisPosition(0,false,0));
            near(actor.seatSample.x,sim.x+rack.x); near(actor.seatSample.y,sim.y+rack.y); near(actor.seatSample.fold,1);
        }
    });

    check('a mid-flip pickup preserves the displayed roll and centre of mass when the rules reset the counter', () => {
        for (const hz of [30,60,120]) {
            const sim = new art.GameSim({ seed: 59 }), history = {};
            sim.grounded = false; sim.airT = .5;
            for (let n = 0; n <= hz/4; n++) {
                sim.time = 1+n/hz; sim.flipAngle = 720*n/hz; sim.x = 100+500*n/hz; sim.y = -600+180*n/hz;
                art.presentedRideFrame(sim,art.rideFrame(sim,.12,0,0),history);
            }
            const prev = { ...history.last }, dt = 1/hz;
            sim.time += dt; sim.x += 500*dt; sim.y += 180*dt; sim.flipAngle = 0;
            const reset = art.rideFrame(sim,.12,0,0);
            art.beginPickupRotation(sim,reset,history);
            const frame = art.presentedRideFrame(sim,reset,history);
            near(frame.angle,prev.angle+prev.speed*dt);
            const centre = art.ridePoint(frame,0,-29);
            near(sim.x+centre.x,prev.cx+prev.vx*dt); near(sim.y+centre.y,prev.cy+prev.vy*dt);
            for (let n = 0; n < hz; n++) {
                sim.time += dt; sim.x += 500*dt;
                art.presentedRideFrame(sim,art.rideFrame(sim,.12,0,0),history);
            }
            assert.equal(history.recovery,undefined);
            assert.equal(sim.flipAngle,0);
        }
    });

    check('seated pets absorb a landing through planted feet, keep their faces solid, and leave in the same pose', () => {
        const wear = { cat:'cat-glasses', dog:'dog-bandana', eagle:'eagle-band' };
        for (const animal of Object.keys(wear)) {
            const body = animal === 'eagle' ? 'eagle-perched' : animal+'-body';
            const head = animal === 'eagle' ? 'eagle-perched-head' : animal+'-head';
            function record(pitch, load) {
                const sim = new art.GameSim({seed:14}), actor=motion();
                sim.mount.animal=animal; sim.mount.timeLeftSec=0; sim.time=actor.time=2; sim.grounded=true;
                const frame = {x:2,y:7,angle:pitch,size:.83};
                const seated = paintedParts(p => {
                    p.translate(sim.x+frame.x,sim.y+frame.y); p.rotate(frame.angle); p.scale(frame.size,frame.size);
                    art.drawRideActors(p,sim,frame,actor,{...pose,absorb:load},wear);
                });
                const free = art.leavingAnimal(sim,frame,actor,animal,0);
                const released = paintedParts(p => {
                    p.translate(free.x,free.y); art.drawLeavingCompanion(p,free,actor.time,wear[animal]);
                });
                for (const id of [head,body,wear[animal]]) {
                    assert.equal(released.has(id),true,id);
                    released.get(id).forEach((value,i) => near(value,seated.get(id)[i]));
                }
                assert.deepEqual(seated.get(wear[animal]),seated.get(head));
                return seated;
            }
            const flat=record(0,0), inclined=record(.55,0), landed=record(0,.9);
            const a=flat.get(head), b=inclined.get(head);
            const roll=Math.atan2(a[0]*b[1]-a[1]*b[0],a[0]*b[0]+a[1]*b[1]);
            assert.ok(roll>0 && roll<.55*.65,animal+' should keep looking ahead through a change of grade');
            const determinant=m=>m[0]*m[3]-m[1]*m[2];
            near(determinant(a),determinant(landed.get(head)));
            assert.ok(Math.abs(determinant(landed.get(body))/determinant(flat.get(body)))<.94);
            // Compare contact relative to the chassis, which has its own suspension travel.
            const feet = parts => socketPoint(parts.get('bike-starter'),parts.get(body));
            const unloaded=feet(flat), loaded=feet(landed); near(unloaded[0],loaded[0]); near(unloaded[1],loaded[1]);
        }
    });

    check('cat, dog and eagle occupy separate supports on the motorcycle, in flight and on the elephant', () => {
        for (const elephant of [false,true]) {
            const s = new art.GameSim({seed:17}), actor = motion();
            s.grounded=true; s.time=actor.time=2; actor.elephantWalk=1.7;
            for (const id of ['cat','eagle','dog',...(elephant ? ['elephant'] : [])]) {
                s.mount=art.mountAnimal(s.mount,id);
            }
            s.mount.timeLeftSec=0;
            for (const r of [pose, {...pose, lean:1,tuck:.4,absorb:.8}]) {
                const parts=paintedParts(p=>art.drawRideActors(p,s,{x:0,y:0,angle:.3,size:1},actor,r,{}));
                for (const id of ['cat-head','dog-head','eagle-perched-head','rider-head']) assert.ok(parts.has(id),id);
                const torso=parts.get('rider-torso-default'), talons=parts.get('eagle-perched');
                const shoulder=socketPoint(torso,talons);
                near(shoulder[0],-6.7); near(shoulder[1],-19);
                assert.ok(talons[0]*talons[3]-talons[1]*talons[2]<0,'the shoulder bird faces out past the helmet');
                assert.ok(parts.get('dog-body')[4]<torso[4]-12);
                assert.ok(parts.get('cat-body')[4]>torso[4]+14);
                assert.equal(parts.has('bike-basket'),!elephant);
                assert.equal(parts.has('elephant-body'),elephant);
            }
            if (!elephant) {
                s.mount.timeLeftSec=4; s.grounded=false;
                const parts=paintedParts(p=>art.drawRideActors(p,s,{x:0,y:0,angle:.05,size:1},actor,pose,{}));
                for (const id of ['cat-body','dog-body','eagle-body','eagle-wing','bike-basket','bike-pillion']) assert.ok(parts.has(id),id);
                assert.equal(parts.has('eagle-perched'),false);
            }
        }
    });

    check('a crowded eagle hops between rack and shoulder, and each departing animal retains its own attachment', () => {
        const s=new art.GameSim({seed:3}), actor=motion();
        s.mount=art.mountAnimal(s.mount,'eagle'); s.mount.timeLeftSec=0;
        s.mount=art.mountAnimal(s.mount,'cat');
        s.time=actor.time=1; s.grounded=true; s.groundY=()=>0; s.groundSlope=()=>0; s.y=0;
        const frame={x:0,y:0,angle:0,size:1};
        const render=()=>art.drawRideActors(painter,s,frame,actor,pose,{});
        const advance=()=>{s.time+=1/60;actor.time=s.time;render();};
        render(); advance();
        const rack={...actor.crew.samples.eagle};
        s.mount=art.mountAnimal(s.mount,'dog'); art.startActorBoarding(s,actor,'dog'); render();
        near(actor.crew.samples.eagle.x,rack.x); near(actor.crew.samples.eagle.y,rack.y);
        for(let n=0;n<21;n++) advance();
        const shoulder={...actor.crew.samples.eagle};
        assert.ok(shoulder.y<rack.y-13 && shoulder.x>rack.x+9);
        near(shoulder.facing,-1);
        for (const id of ['cat','dog','eagle']) {
            const seat=actor.crew.samples[id], free=art.leavingAnimal(s,frame,actor,id,0);
            near(free.x,seat.x); near(free.y,seat.y); near(free.release.size,seat.size);
            near(free.release.facing,seat.facing);
        }
        s.mount.animals=['cat','eagle']; render();
        near(actor.crew.samples.eagle.x,shoulder.x); near(actor.crew.samples.eagle.y,shoulder.y);
        for(let n=0;n<21;n++) advance();
        near(actor.crew.samples.eagle.x,rack.x); near(actor.crew.samples.eagle.y,rack.y);
        near(actor.crew.samples.eagle.facing,1);
    });

    check('boarding two pets in quick succession retains each grounded takeoff and the individual landing', () => {
        const s=new art.GameSim({seed:4}), actor=motion();
        s.x=210; s.y=0; s.groundY=()=>0; s.groundSlope=()=>0; s.grounded=true;
        s.map.animals=[{k:'cat',x:231,taken:true},{k:'dog',x:244,taken:true}];
        const frame={x:0,y:0,angle:0,size:1};
        s.time=actor.time=1;
        const board=id=>{s.mount=art.mountAnimal(s.mount,id);art.startActorBoarding(s,actor,id);};
        const draw=()=>art.drawRideActors(painter,s,frame,actor,pose,{});
        board('cat'); draw(); near(actor.crew.samples.cat.x,231);
        s.time=actor.time=1.06; board('dog'); draw();
        near(actor.crew.samples.dog.x,244);
        const cat=art.boardingPose(s,frame,actor.crew.boardings.cat,art.chassisPosition(0,true,0));
        near(actor.crew.samples.cat.x,s.x+cat.x);
        s.time=actor.time=1.5; draw();
        for (const id of ['cat','dog']) {
            const seat=art.passengerSeat(id,art.chassisPosition(0,true,0));
            near(actor.crew.samples[id].x,s.x+seat.x); near(actor.crew.samples[id].y,s.y+seat.y);
        }
    });

    check('a rider carries weight across takeoff at 30, 60 and 144 Hz, including repeated draws of the same instant', () => {
        for (const hz of [30,60,144]) {
            const sim=new art.GameSim({seed:7}), actor=motion(), frame={x:0,y:0,angle:.55,size:1};
            sim.time=actor.time=1; sim.grounded=true;
            function draw() {
                const parts=paintedParts(p=>art.drawRideActors(p,sim,frame,actor,
                    {...pose,t:actor.time,downhill:sim.grounded ? .8 : 0},{}));
                return socketPoint(parts.get('bike-starter'),parts.get('rider-head'));
            }
            const seated=draw();
            sim.grounded=false; sim.airT=.01;
            for (let i=1;i<=hz/6;i++) {
                sim.time=actor.time=1+i/hz;
                const helmet=draw(); assert.deepEqual(helmet,draw(),'a second camera advanced the rider');
                if (i===1) assert.ok(Math.hypot(helmet[0]-seated[0],helmet[1]-seated[1])*hz<120, 'takeoff snapped the helmet');
            }
            near(actor.support.downhill,.8*Math.exp(-15/6)); near(actor.support.pitch,.55*Math.exp(-32/6));
        }
    });

    check('an elephant rider follows the lifting and lowering saddle through the knees while the hand stays on the loop', () => {
        const sim=new art.GameSim({seed:23}); sim.mount.animal='elephant'; sim.grounded=true;
        function attachments(gait) {
            const actor=motion(); actor.time=sim.time=2; actor.elephantWalk=gait;
            const frame={x:0,y:0,angle:.28,size:1};
            const parts=paintedParts(p=>art.drawRideActors(p,sim,frame,actor,
                {...pose,outfit:'rider-explorer'},{elephant:'elephant-blanket'}));
            const hold=parts.get('elephant-handhold');
            assert.deepEqual(parts.get('rider-acc-explorer'),parts.get('rider-torso-explorer'));
            assert.deepEqual(parts.get('elephant-body'),parts.get('elephant-blanket'));
            const hand=socketPoint(hold,parts.get('rider-forearm'),10.5); near(hand[0],14); near(hand[1],-7);
            return {hold,boot:socketPoint(hold,parts.get('rider-shin-khaki'),12)};
        }
        const rising=attachments(Math.PI/4), lowering=attachments(3*Math.PI/4);
        near(rising.hold[4],lowering.hold[4]); near(rising.hold[5],lowering.hold[5]);
        assert.ok(rising.boot[0]>lowering.boot[0]+1.5 && rising.boot[1]<lowering.boot[1]-1);
    });

    check('a departing passenger inherits the previous seat velocity, angle, and held pose through hitstop', () => {
        for (const animal of ['cat','dog','eagle','elephant']) {
            const dt = 1/60, sim = new art.GameSim({ seed: 14 }), actor = motion();
            sim.mount.animal = animal; sim.mount.timeLeftSec = 0; sim.grounded = false; sim.airT = .8;
            for (let n = 0; n < 3; n++) {
                sim.time = actor.time = 1+n*dt; sim.flipAngle = n*9;
                sim.x = 60+n*8; sim.y = 250-n*3;
                art.drawRideActors(painter,sim,art.rideFrame(sim,-.13,0,0),actor,pose,{});
            }
            const attached = { ...actor.seatSample };
            sim.time += dt; sim.x += 8; sim.y -= 3; sim.mount.animal = null; sim.flipAngle = 0;
            const free = art.leavingAnimal(sim,art.rideFrame(sim,0,0,0),actor,animal,0);
            near(free.x,attached.x+attached.vx*dt); near(free.y,attached.y+attached.vy*dt);
            near(free.vx,attached.vx); near(free.vy,attached.vy);
            near(free.grade,attached.angle+attached.spin*dt); near(free.release.size,attached.size);
            near(free.release.fold,attached.fold); near(free.release.spring,attached.spring);
            const start = [free.x,free.y,free.grade];
            art.stepLeavingAnimal(sim,free,dt);
            assert.deepEqual([free.x,free.y,free.grade],start, 'the first frame advanced a second time');
        }
    });
}
