import type { AnimalId } from './config';
import { bridgeDeckSlope, bridgeDeckY, mapBridgeDeckAt, type MapAnimal } from './core';
import { bankFootprint, drawContactShade, drawWaysideShade } from './scenery';
import type { GameSim } from './sim';
import { drawBike, drawCat, drawDog, drawEagle, drawElephant, drawRider } from './art';
import {
    CAT_STRIDE, DOG_STRIDE, ELEPHANT_STRIDE, eagleSeatPose, eagleWingPhase, elephantSaddle, elephantToe, rigBike,
    riderShoulder, rigCat, rigDog, rigEagle, rigEaglePerched, rigElephant, rigRider, wheelExposure, type PartPainter, type RiderRigPose, type SeatBrace
} from './rig';
import {
    bikeGeometry, FRONT_AXLE_X, HOP_SECONDS, PLAYER_ART_SCALE, REAR_AXLE_X, TYRE_RADIUS, trackSurface, bikeSpace, boardingPose, chassisPosition, passengerSeat, pickupOrigin, startBoarding, ridePoint, ridePresentationTime, rideRenderY,
    type Boarding, type PickupOrigin, type RideFrame
} from './ridePose';

const TAU = Math.PI * 2;
const ELEPHANT_SIZE = .95;
const critterSize = (id: AnimalId): number => id === 'elephant' ? PLAYER_ART_SCALE * ELEPHANT_SIZE : 1.1;

const limit = (value: number): number => Math.max(0, Math.min(1, value));
const smooth = (value: number): number => { const k = limit(value); return k*k*(3-2*k); };
const turn = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

interface SeatSample extends SeatBrace {
    animal: AnimalId; x: number; y: number; angle: number; size: number;
    time: number; vx: number; vy: number; spin: number;
    fold: number; spring: number; facing: number;
}

interface SaddleTransfer {
    time: number; x: number; y: number; vx: number; vy: number; angle: number; size: number; saddle: number; rise: number;
}

interface EagleLanding {
    start: number; last: number; x: number; y: number; vx: number; vy: number;
    angle: number; size: number; rackAngle: number; progress: number;
}

interface Seat {
    x: number; y: number; angle: number; scale: number;
}
interface Perch extends Seat { facing: number }
type PassengerId = Exclude<AnimalId, 'elephant'>;
type Place = 'bike' | 'elephant' | 'rack' | 'shoulder';

interface CrewMotion {
    sim: GameSim;
    samples: Partial<Record<AnimalId, SeatSample>>;
    boardings: Partial<Record<'cat' | 'dog', Boarding>>;
    origins: Partial<Record<'eagle' | 'elephant', PickupOrigin>>;
    places: Partial<Record<PassengerId, { place: Place; from?: Perch; start: number }>>;
    eagleJoinedElephant: boolean;
}

export interface ActorMotion {
    wheelA: number; wheelSweep?: number; time: number; elephantWalk: number; trumpetT: number; hopIn: Boarding | null;
    eaglePerchedAt: number; eagleBoardAt: number; elephantBoardAt: number;
    crew?: CrewMotion; pickup?: PickupOrigin; seatSample?: SeatSample; eagleLanding?: EagleLanding; elephantPilot?: SaddleTransfer;
    support?: SeatBrace & { sim: GameSim; time: number; downhill: number; balance: number };
}

function crewMotion(s: GameSim, motion: ActorMotion): CrewMotion {
    if (motion.crew?.sim !== s) {
        motion.crew = { sim:s, samples:{}, boardings:{}, origins:{}, places:{}, eagleJoinedElephant:false };
    }
    return motion.crew;
}

/** Remember each animal separately. Two roadside pickups can be reached during the same handoff. */
export function startActorBoarding(s: GameSim, motion: ActorMotion, id: AnimalId): void {
    const crew = crewMotion(s,motion);
    delete crew.samples[id];
    if (id !== 'elephant') delete crew.places[id];
    if (id === 'cat' || id === 'dog') {
        crew.boardings[id] = startBoarding(s,id);
    } else {
        crew.origins[id] = pickupOrigin(s,id);
        if (id === 'elephant') motion.elephantPilot = undefined;
        else {
            motion.eagleLanding = undefined;
            crew.eagleJoinedElephant = s.ridingElephant;
        }
    }
}

function attach(parent: Seat, local: Seat): Seat {
    const c = Math.cos(parent.angle)*parent.scale, sn = Math.sin(parent.angle)*parent.scale;
    return { x:parent.x + c*local.x - sn*local.y, y:parent.y + sn*local.x + c*local.y,
        angle:parent.angle + local.angle, scale:parent.scale*local.scale };
}

/** A passenger springs across as its moving support changes. The origin is the last drawn
 * pose, including an interrupted boarding hop or the pitch of a departing elephant. */
function changeSeat(s: GameSim, frame: RideFrame, motion: ActorMotion, id: PassengerId, place: Place, target: Perch) {
    const crew = crewMotion(s,motion), time = ridePresentationTime(s);
    let transfer = crew.places[id];
    if (!transfer || transfer.place !== place) {
        const last = transfer && crew.samples[id];
        transfer = crew.places[id] = { place, start:time };
        if (last && time >= last.time && time-last.time < .15) {
            const dt = time-last.time;
            const source = bikeSpace(s, frame, last.x + last.vx*dt, last.y + last.vy*dt);
            transfer.from = { ...source, angle:turn(last.angle+last.spin*dt-frame.angle),
                scale:last.size/frame.size, facing:last.facing };
        }
    }
    if (!transfer.from) return { ...target, arc:0 };
    const k = limit((time-transfer.start)/.34), e = smooth(k), from = transfer.from;
    if (k >= 1) { transfer.from = undefined; return { ...target, arc:0 }; }
    const arc = 16*k*k*(1-k)*(1-k);
    return { x:from.x+(target.x-from.x)*e, y:from.y+(target.y-from.y)*e-(id==='eagle' ? 15 : 9)*arc,
        angle:from.angle + turn(target.angle-from.angle)*e, scale:from.scale + (target.scale-from.scale)*e,
        facing:from.facing + (target.facing-from.facing)*e, arc };
}

/** A wheel leaves a slope in one physics step. A neck and hips keep
 * moving through takeoff or landing instead of instantly changing pose. */
function supportPose(s: GameSim, frame: RideFrame, motion: ActorMotion, pose: RiderRigPose): RiderRigPose {
    const time = ridePresentationTime(s);
    const ground = s.grounded && !s.falling;
    const pitch = ground ? Math.max(-.78, Math.min(.78, turn(frame.angle))) : 0;
    const downhill = ground ? pose.downhill ?? 0 : 0;
    const balance = !ground ? 0 : s.ridingElephant ? .48 * Math.sin(motion.elephantWalk - .42)
        : .72 * Math.sin(motion.wheelA * .34 - .52) + .28 * Math.sin(motion.wheelA * .69 - .36);
    let support = motion.support;
    if (!support || support.sim !== s || time < support.time || time - support.time > .24) {
        support = motion.support = {sim:s, time, pitch, downhill, balance, load:pose.absorb};
    } else if (time > support.time) {
        const dt = time - support.time;
        support.time = time;
        support.pitch += (pitch - support.pitch) * -Math.expm1(-32*dt);
        const settle = -Math.expm1(-15*dt);
        support.downhill += (downhill - support.downhill) * settle;
        support.balance += (balance - support.balance) * settle;
        support.load = pose.absorb;
    }
    let duck = 0;
    if (ground && !s.bridgeDeck && !s.flying && s.map.bridges?.length) {
        const x = s.x+s.speedNow*(s.renderAheadSec ?? 0);
        const vine = s.map.obstacles.find(o => o.vineTopY !== undefined && !o.hit && Math.abs(x-o.x) < 150);
        if (vine) duck = smooth(limit((150-Math.abs(x-vine.x))/105));
    }
    return { ...pose, tuck:Math.max(pose.tuck, .76*duck), look:(pose.look ?? 0)*(1-duck),
        downhill:support.downhill, balance:support.balance, supportPitch:support.pitch };
}

function weightedBrace(brace: SeatBrace | undefined, amount: number): SeatBrace | undefined {
    if (!brace || amount <= 0) return;
    return amount >= 1 ? brace : {pitch:brace.pitch*amount, load:brace.load*amount};
}

function drawMotor(p: PartPainter, s: GameSim, motion: ActorMotion, chassisY: number, load: number, night: number): void {
    const wheelA = motion.wheelA, exposure = wheelExposure(motion.wheelSweep);
    if (night > .01 && p.has('fx-headlamp')) {
        // The beam shares the lens, suspension, and opacity of the visible motorcycle.
        const lamp = bikeGeometry(s.bike.id).lamp;
        p.save(); p.translate(lamp[0], chassisY + lamp[1]); p.scale(3, 3); p.fade?.(night);
        p.part('fx-headlamp'); p.restore();
    }
    if (!rigBike(p, { id: s.bike.id, wheelA, exposure, bob: chassisY - load * 4.5, compress: load })) {
        drawBike(p.vec, { color: s.bike.color, id: s.bike.id, wheelA, exposure, bob: chassisY });
    }
}

function drawPilot(p: PartPainter, x: number, y: number, pose: RiderRigPose): void {
    if (!rigRider(p, x, y, pose)) drawRider(p.vec, x, y, pose);
}

/** Save the actual displayed attachment. A contact can clear the simulation's
 * flip angle or change its vertical speed before the departure effect starts. */
function rememberSeat(s: GameSim, frame: RideFrame, motion: ActorMotion, animal: AnimalId,
    x: number, y: number, angle: number, size: number, fold = 0, spring = 0, brace?: SeatBrace, facing = 1): void {
    const at = ridePoint(frame, x, y);
    x = s.x + s.speedNow * (s.renderAheadSec ?? 0) + at.x; y = s.y + at.y;
    angle += frame.angle; size *= frame.size;
    const samples = crewMotion(s,motion).samples;
    const previous = samples[animal];
    const time = s.time + (s.renderAheadSec ?? 0);
    const pitch = brace?.pitch ?? 0, load = brace?.load ?? 0;
    if (!previous || previous.animal !== animal || time < previous.time) {
        motion.seatSample = samples[animal] = { animal, x, y, angle, size, time, vx: s.speedNow, vy: s.vy, spin: 0, fold, spring, pitch, load, facing };
        return;
    }
    const dt = time - previous.time;
    if (dt > 1e-5 && dt < .15) {
        previous.vx = (x - previous.x) / dt; previous.vy = (y - previous.y) / dt;
        previous.spin = turn(angle - previous.angle) / dt;
    }
    previous.x = x; previous.y = y; previous.angle = angle; previous.size = size;
    previous.time = time; previous.fold = fold; previous.spring = spring; previous.pitch = pitch; previous.load = load; previous.facing = facing;
    motion.seatSample = previous;
}

function petPose(p: PartPainter, animal: 'cat' | 'dog', time: number, wear: string | null, wind: number,
    spring: number, gait?: number, jump?: number, brace?: SeatBrace): void {
    if (spring < 1) {
        p.save(); p.fade?.(1 - spring);
        if (animal === 'cat') {
            if (!rigCat(p, time, 'sit', wear, wind, undefined, undefined, brace)) drawCat(p.vec, time, 'basket', wear, wind);
        } else if (!rigDog(p, time, 'sit', wear, wind, undefined, undefined, brace)) drawDog(p.vec, time, 'seat', wear, wind);
        p.restore();
    }
    if (spring > 0) {
        p.save(); p.fade?.(spring);
        if (animal === 'cat') {
            if (!rigCat(p, time, 'run', wear, wind, gait, jump)) drawCat(p.vec, time, 'leap', wear, wind);
        } else if (!rigDog(p, time, 'run', wear, wind, gait, jump)) drawDog(p.vec, time, 'run', wear, wind);
        p.restore();
    }
}

function passenger(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion,
    animal: 'cat' | 'dog', wear: string | null, chassisY: number, target = passengerSeat(animal,chassisY,s.bike?.id)): void {
    const hop = crewMotion(s,motion).boardings[animal] ?? (motion.hopIn?.animal === animal ? motion.hopIn : null);
    const k = hop ? limit((ridePresentationTime(s) - hop.startedAt) / HOP_SECONDS) : 1;
    const regular = passengerSeat(animal,chassisY,s.bike?.id);
    let landing = target;
    if (hop && k < 1) {
        const leap = boardingPose(s,frame,hop,chassisY), e = smooth(k);
        landing = { x:leap.x+(target.x-regular.x)*e, y:leap.y+(target.y-regular.y)*e,
            angle:leap.angle+target.angle*e, scale:leap.scale+(target.scale-regular.scale)*e };
    }
    const seat = changeSeat(s,frame,motion,animal,s.ridingElephant ? 'elephant' : 'bike',{ ...landing, facing:1 });
    const spring = smooth((k - .07) / .13) * smooth((.85 - k) / .15);
    const gather = smooth(1 - k / .2);
    const brace = weightedBrace(motion.support, smooth((k-.70)/.30));
    rememberSeat(s,frame,motion,animal,seat.x,seat.y,seat.angle,seat.scale,0,spring,brace);
    p.save(); p.translate(seat.x, seat.y); p.rotate(seat.angle);
    p.scale(-seat.scale * (1 + .075 * gather), seat.scale * (1 - .19 * gather));
    petPose(p,animal,motion.time,wear,Math.min(1,s.speedNow/700)*smooth(k),spring,undefined,k,brace);
    p.restore();
}

function eagle(p: PartPainter, time: number, phase: number, wear: string | null, perched: boolean, fold = 0, brace?: SeatBrace): void {
    if (!(perched ? rigEaglePerched(p, time, wear, brace) : rigEagle(p, phase, wear, fold))) drawEagle(p.vec, time, phase, wear, perched);
}

/** Use the same silhouettes while folding onto the rack and springing off it. */
function foldingEagle(p: PartPainter, time: number, phase: number, wear: string | null, fold: number, brace?: SeatBrace): void {
    const perched = smooth((fold - .62) / .28);
    if (perched < 1) {
        p.save(); p.fade?.(1 - perched); eagle(p,time,phase,wear,false,fold); p.restore();
    }
    if (perched > 0) {
        p.save(); p.fade?.(perched); eagle(p,time,phase,wear,true,fold,brace); p.restore();
    }
}

/** The stump stays at its world location after the eagle launches. */
function drawEagleStump(p: PartPainter, x: number, groundY: number, grade: number): void {
    // Tilt around the crown. The talons retain their perch on either grade.
    p.save(); p.translate(x,groundY-18); p.rotate(grade*.42); p.translate(0,22); p.scale(-1,1);
    if (p.has('prop-stump')) p.part('prop-stump');
    else {
        const a = p.vec;
        a.beginPath(); a.moveTo(-9,0); a.lineTo(-8,-22); a.lineTo(8,-22); a.lineTo(10,0);
        a.closePath(); a.setFill('#6b4934'); a.fill();
        a.beginPath(); a.ellipse(0,-22,8,3,0); a.setFill('#ad875b'); a.fill();
    }
    p.restore();
}

function basket(p: PartPainter, chassisY: number, bikeId?: string): void {
    const at = bikeGeometry(bikeId).basket;
    p.save(); p.translate(at[0], chassisY + at[1]);
    if (p.has('bike-basket')) p.part('bike-basket');
    else {
        const a = p.vec;
        a.beginPath(); a.moveTo(16, -43); a.quadraticCurveTo(27, -41, 40, -45);
        a.lineTo(37, -33); a.quadraticCurveTo(28, -30, 19, -32); a.closePath();
        a.setFill('#c0925a'); a.fill(); a.setStroke('#76593f', 1.4); a.stroke();
    }
    p.restore();
}

export function startEaglePerch(s: GameSim, frame: RideFrame, motion: ActorMotion): void {
    const now = s.time + (s.renderAheadSec ?? 0);
    const last = crewMotion(s,motion).samples.eagle;
    const dt = last ? Math.min(.1, Math.max(0, now-last.time)) : 0;
    const airborne = eagleSeatPose(0,0,eagleWingPhase(motion.time)), at = ridePoint(frame,airborne.x,airborne.y);
    const x = last ? last.x + last.vx*dt : s.x+at.x, y = last ? last.y + last.vy*dt : s.y+at.y;
    motion.eagleLanding = { start: now, last: now, x, y, vx: last?.vx ?? s.speedNow, vy: last?.vy ?? s.vy,
        angle: last?.angle ?? frame.angle, size: last?.size ?? frame.size*airborne.scale,
        rackAngle: turn(frame.angle), progress: 0 };
}

/** After release the eagle flies under its own weight. A turning rear rack
 * cannot pull it underneath the motorcycle before its talons make contact. */
function perchPose(s: GameSim, frame: RideFrame, motion: ActorMotion, target: Perch, phase: number) {
    const glide = motion.eagleLanding;
    if (!glide || glide.progress >= 1) return { ...target, fold:1 };
    const now = s.time + (s.renderAheadSec ?? 0), age = Math.max(0,now-glide.start);
    const dt = Math.max(0,Math.min(.1,now-glide.last));
    glide.last = now;
    const steady = s.grounded || (!s.holding && Math.abs(turn(s.flipAngle*Math.PI/180)) < .1);
    if (age > .2) glide.progress = limit(glide.progress + dt * (steady ? 1/.36 : -1/.23));
    const dock = smooth(glide.progress), gather = smooth(age/.38);
    glide.rackAngle = dock > 0 ? glide.rackAngle + turn(frame.angle-glide.rackAngle) : turn(frame.angle);
    const coastX = glide.x + glide.vx*age, coastY = glide.y + glide.vy*age;
    const riderX = s.x + s.speedNow*(s.renderAheadSec ?? 0);
    const chaseX = riderX-49, chaseY = rideRenderY(s)-83+Math.sin(phase)*1.9;
    const hover = bikeSpace(s,frame,coastX+(chaseX-coastX)*gather,coastY+(chaseY-coastY)*gather);
    const level = glide.angle * (1-gather);
    return { x: hover.x + (target.x-hover.x)*dock, y: hover.y + (target.y-hover.y)*dock,
        angle: level + (glide.rackAngle+target.angle-level)*dock - frame.angle,
        scale: glide.size/frame.size + (target.scale-glide.size/frame.size)*dock, facing: 1+(target.facing-1)*dock,
        fold: smooth((dock-.28)/.65) };
}

function facingWidth(facing: number): number {
    return (facing < 0 ? -1 : 1) * Math.max(.12,Math.abs(facing));
}

function seatedEagle(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion,
    pilot: Seat, pose: RiderRigPose, chassisY: number, wear: string | null): void {
    if (!s.hasAnimal('eagle') || s.flying) return;
    const shoulder = s.eagleOnShoulder;
    const destination = shoulder
        ? attach(pilot,{ ...riderShoulder(0,0,pose), angle:0, scale:.92 })
        : (() => { const back = bikeGeometry(s.bike.id).pillion; // 停在后座 / 尾架上, 跟着车型的后座高低走
            return { x:-32+back[0], y:chassisY-38+back[1], angle:0, scale:1 }; })();
    const target = changeSeat(s,frame,motion,'eagle',shoulder ? 'shoulder' : 'rack',
        { ...destination, facing:shoulder ? -1 : 1 });
    const phase = eagleWingPhase(motion.time);
    let landing = perchPose(s,frame,motion,target,phase);
    const crew = crewMotion(s,motion), origin = crew.origins.eagle;
    const k = limit((ridePresentationTime(s)-motion.eagleBoardAt)/.45);
    if (crew.eagleJoinedElephant && origin && k < 1) {
        const launch = bikeSpace(s,frame,origin.x,origin.y-20), e = smooth(k);
        const arc = 16*k*k*(1-k)*(1-k);
        landing = { x:launch.x + (target.x-launch.x)*e, y:launch.y + (target.y-launch.y)*e - 26*arc,
            angle:-turn(frame.angle)*(1-e) + target.angle*e, scale:1.25/frame.size*(1-e) + target.scale*e,
            facing:-1 + (target.facing+1)*e, fold:1-.98*arc };
    }
    const fold = Math.min(landing.fold,1-.40*target.arc);
    const support = weightedBrace(motion.support,smooth(fold));
    // The shoulder bird looks back over the trail; its neck still counters the world slope.
    const brace = support && landing.facing < 0 ? { pitch:-support.pitch, load:support.load } : support;
    rememberSeat(s,frame,motion,'eagle',landing.x,landing.y,landing.angle,landing.scale,fold,0,brace,landing.facing);
    p.save(); p.translate(landing.x,landing.y); p.rotate(landing.angle);
    p.scale(landing.scale*facingWidth(landing.facing),landing.scale);
    foldingEagle(p,motion.time,phase,wear,fold,brace); p.restore();
}

function motorAndRider(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion,
    pose: RiderRigPose, wear: Record<string, string>, chassisY: number, night: number): void {
    const g = bikeGeometry(s.bike.id), [seatX, seatY] = g.hip;
    pose = { ...pose, reach: g };
    let pilot = { x:seatX, y:chassisY+seatY, angle:0, scale:1 };
    let leadX=0, leadY=0, motorAlpha=1;
    const transfer = motion.elephantPilot, age = transfer ? ridePresentationTime(s)-transfer.time : 1;
    if (transfer && age >= 0 && age < .36) {
        const e = smooth(age/.36), arc = Math.sin(Math.PI*e);
        const from = bikeSpace(s,frame,transfer.x + transfer.vx*age,transfer.y + transfer.vy*age);
        const c = Math.cos(frame.angle)/frame.size, sn = Math.sin(frame.angle)/frame.size;
        const lead = 45*(1-e), jump = 25*arc, lift = -18*arc;
        leadX = lead*c; leadY = -lead*sn; motorAlpha = smooth(age/.18);
        pilot = { x:from.x + (seatX+leadX-from.x)*e + c*jump + sn*lift,
            y:from.y + (seatY+chassisY+leadY-from.y)*e - sn*jump + c*lift,
            angle:turn(transfer.angle-frame.angle)*(1-e), scale:transfer.size/frame.size + (1-transfer.size/frame.size)*e };
        pose = { ...pose, saddle:transfer.saddle*(1-e), saddleRise:transfer.rise*(1-e) };
    }
    const movingSeat = (animal:'cat' | 'dog') => {
        const seat = passengerSeat(animal,chassisY,s.bike?.id);
        seat.x += leadX; seat.y += leadY;
        return seat;
    };
    if (s.hasAnimal('dog')) {
        if (p.has('bike-pillion')) {
            const back = bikeGeometry(s.bike.id).pillion;
            p.save(); p.translate(leadX+back[0],chassisY+leadY+back[1]); p.fade?.(motorAlpha); p.part('bike-pillion'); p.restore();
        }
        passenger(p,s,frame,motion,'dog',wear.dog,chassisY,movingSeat('dog'));
    }
    seatedEagle(p,s,frame,motion,pilot,pose,chassisY,wear.eagle);
    p.save(); p.fade?.(motorAlpha); p.translate(leadX,leadY);
    drawMotor(p,s,motion,chassisY,pose.absorb,night); p.restore();
    p.save(); p.translate(pilot.x,pilot.y); p.rotate(pilot.angle); p.scale(pilot.scale,pilot.scale);
    drawPilot(p,0,0,pose); p.restore();
    if (s.hasAnimal('cat')) {
        passenger(p,s,frame,motion,'cat',wear.cat,chassisY,movingSeat('cat'));
        p.save(); p.translate(leadX,leadY); p.fade?.(motorAlpha); basket(p,chassisY,s.bike.id); p.restore();
    }
}

function elephantPlacement(s: GameSim, frame: RideFrame, motion: ActorMotion, k: number, e: number) {
    let x = 0, y = 0, angle = 0;
    const origin = crewMotion(s,motion).origins.elephant ?? motion.pickup;
    if (k < 1 && origin) {
        const renderX = s.x+s.speedNow*(s.renderAheadSec ?? 0);
        const wx = origin.x + (renderX-origin.x)*e;
        const ground = bikeSpace(s,frame,wx,s.groundY(wx)+2*(1-e));
        const settle = smooth((k-.65)/.35);
        x = ground.x*(1-settle); y = ground.y*(1-settle);
        // The elephant keeps its feet and back aligned to the track while
        // the dismounting motorcycle completes any residual roll overhead.
        angle = turn(Math.atan(s.groundSlope(wx))-frame.angle)*(1-settle);
    }
    const scale = .85 / PLAYER_ART_SCALE + (ELEPHANT_SIZE - .85 / PLAYER_ART_SCALE) * e;
    const gait = Math.sin(motion.time*1.5)*.4*(1-e) + motion.elephantWalk*e;
    return { x, y, angle, scale, gait };
}

function elephantAndRider(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion, pose: RiderRigPose,
    wear: Record<string, string>, chassisY: number, night: number): void {
    const k = Math.max(0, Math.min(1, (ridePresentationTime(s) - motion.elephantBoardAt) / .32));
    const e = k * k * (3 - 2 * k), arc = Math.sin(k * Math.PI), air = pose.air ?? 0;
    if (k < 1) {
        p.save(); p.translate(-73 * e, 0); p.fade?.(Math.min(1, (1 - k) / .63)); drawMotor(p, s, motion, chassisY, 0, night); p.restore();
    }
    const { x, y, angle, scale, gait } = elephantPlacement(s, frame, motion, k, e);
    rememberSeat(s,frame,motion,'elephant',x,y,angle,scale);
    p.save(); p.translate(x, y); p.rotate(angle); p.scale(scale, scale);
    const up = Math.sin(Math.min(1, motion.trumpetT / .9) * Math.PI);
    if (!rigElephant(p, motion.time, gait, wear.elephant, up, air)) drawElephant(p.vec, motion.time, gait, wear.elephant);
    p.restore();
    const pilotSize = 1 + (scale-1)*e, pilotAngle = angle*e;
    const saddle = elephantSaddle(gait,air), c = Math.cos(angle)*scale, sn = Math.sin(angle)*scale;
    const saddleX = x - 6*c - saddle*sn, saddleY = y - 6*sn + saddle*c;
    const [seatX, seatY] = bikeGeometry(s.bike.id).hip;
    const hipX = seatX + (saddleX-seatX)*e - Math.sin(frame.angle)*10*arc;
    const hipY = (seatY+chassisY)*(1-e) + saddleY*e - Math.cos(frame.angle)*10*arc;
    const hip = ridePoint(frame,hipX,hipY);
    const time = s.time + (s.renderAheadSec ?? 0), wx = s.x+s.speedNow*(s.renderAheadSec ?? 0)+hip.x, wy = s.y+hip.y;
    const pilot = motion.elephantPilot;
    if (pilot && time > pilot.time && time-pilot.time < .15) {
        const dt = time-pilot.time;
        pilot.vx = (wx-pilot.x)/dt; pilot.vy = (wy-pilot.y)/dt;
    }
    const rise = Math.sin(gait*2)*(1-air)*e;
    const next = motion.elephantPilot ?? { time, x: wx, y: wy, vx: s.speedNow, vy: s.vy, angle: frame.angle, size: 1, saddle: e, rise };
    next.x = wx; next.y = wy; next.time = time; next.angle = frame.angle+pilotAngle; next.size = frame.size*pilotSize; next.saddle = e;
    next.rise = rise; motion.elephantPilot = next;
    const rider = { ...pose, mode:'elephant' as const, saddle:e, saddleRise:rise, lean:pose.lean+arc*.35, reach: bikeGeometry(s.bike.id) };
    const pilotSeat = { x:hipX, y:hipY, angle:pilotAngle, scale:pilotSize };
    const back = { x, y, angle, scale };
    if (s.hasAnimal('dog')) {
        const haunch = attach(back,{ x:-25, y:saddle+.8, angle:0, scale:.9 });
        passenger(p,s,frame,motion,'dog',wear.dog,chassisY,haunch);
    }
    seatedEagle(p,s,frame,motion,pilotSeat,rider,chassisY,wear.eagle);
    p.save(); p.translate(hipX,hipY); p.rotate(pilotAngle); p.scale(pilotSize,pilotSize);
    drawPilot(p,0,0,rider); p.restore();
    if (s.hasAnimal('cat')) {
        const neck = attach(back,{ x:23, y:saddle-4, angle:0, scale:.84 });
        passenger(p,s,frame,motion,'cat',wear.cat,chassisY,neck);
    }
}

/** Project the wheels or feet onto the visible surface. At a cliff, the
 * remaining part of a footprint shrinks to the lip before disappearing. */
export function drawRideGroundShadow(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion,
    screenX: number, cameraY: number, air: number): void {
    if (s.falling) return;
    const center = s.x + s.speedNow*(s.renderAheadSec ?? 0);
    function footprint(localX: number, localY: number, radiusY: number, width: number, height: number, opacity: number, reach: number, lead = 0): void {
        if (opacity < .01) return;
        const at = ridePoint(frame, localX, localY), wx = center + at.x + lead;
        const footY = s.y + at.y + radiusY;
        const deck = mapBridgeDeckAt(s.map,wx);
        let support = bankFootprint(s.map.gaps,wx,width);
        let y = trackSurface(s,support.x), grade = s.groundSlope(support.x);
        if (deck && (s.bridgeDeck === deck || footY <= bridgeDeckY(deck,wx) + 2)) {
            const left = Math.max(deck.x, wx-width), right = Math.min(deck.endX, wx+width);
            support = {x:(left+right)/2, half:(right-left)/2};
            y = bridgeDeckY(deck,support.x); grade = bridgeDeckSlope(deck);
        }
        if (support.half < 1) return;
        const x = support.x, clearance = Math.max(0,y-footY);
        const closeness = 1-smooth(clearance/reach);
        drawContactShade(p,screenX+x-center,y-cameraY+1.3,Math.atan(grade),
            support.half,height+(1-closeness)*1.5,opacity*closeness*support.half/width);
    }
    if (s.ridingElephant) {
        const k = limit((ridePresentationTime(s)-motion.elephantBoardAt)/.32), e = smooth(k);
        const body = elephantPlacement(s,frame,motion,k,e), c = Math.cos(body.angle)*body.scale, sn = Math.sin(body.angle)*body.scale;
        footprint(body.x,body.y,0,46,4.4,.29,185);
        function foot(hipX: number, offset: number, hind: boolean, strength: number): void {
            const toe = elephantToe(body.gait,air,hipX,offset,hind);
            footprint(body.x+toe.x*c-toe.y*sn,body.y+toe.x*sn+toe.y*c,0,11,2.8,strength,38);
        }
        foot(-18,.50,true,.26); foot(23,.69,false,.26);
        foot(-24,0,true,.50); foot(17,.19,false,.50);
    } else {
        const transfer = motion.elephantPilot;
        const age = transfer ? s.time+(s.renderAheadSec ?? 0)-transfer.time : 1;
        const lead = age >= 0 && age < .36 ? 45*(1-smooth(age/.36)) : 0;
        const show = lead ? smooth(age/.18) : 1;
        footprint(0,0,0,44,4.2,.27*show,230,lead);
        const g = bikeGeometry(s.bike.id);
        for (const axle of [g.rear, g.front]) {
            footprint(axle,-g.tyre,g.tyre*frame.size,11.5,2.7,.52*show,48,lead);
        }
    }
}

/** The two leather stays join the rear luggage rack to the eagle's talons.
 * Their apex tracks the actual wingbeat so the bird carries the bike's weight. */
function drawSling(p: PartPainter, x: number, y: number, chassisY: number, tension: number, bikeId?: string): void {
    const a = p.vec, slack = (1 - tension) * 8, g = bikeGeometry(bikeId);
    // 两根皮带: 一根拴在尾架(跟后座走), 一根拴在座垫前端(跟座位走)
    for (const [rackX, rackY] of [[-32 + g.pillion[0], -36 + g.pillion[1]], [8 + g.hip[0] + 10, -33 + g.hip[1] + 40]]) {
        a.beginPath(); a.moveTo(x, y); a.quadraticCurveTo((x + rackX) / 2 - 1, (y + rackY + chassisY) / 2 + slack, rackX, rackY + chassisY);
        a.setStroke('#513b2b', 1.65); a.stroke();
    }
}

export function drawRideActors(p: PartPainter, s: GameSim, frame: RideFrame, motion: ActorMotion,
    pose: RiderRigPose, wear: Record<string, string>, night = 0): void {
    const chassisY = chassisPosition(motion.wheelA, s.grounded, pose.absorb);
    pose = supportPose(s,frame,motion,pose);
    if (s.ridingElephant) {
        elephantAndRider(p, s, frame, motion, pose, wear, chassisY, night);
        return;
    }
    if (s.flying) {
        const phase = eagleWingPhase(motion.time), lift = eagleSeatPose(0,0,phase);
        const k = limit((ridePresentationTime(s) - motion.eagleBoardAt) / .43), e = smooth(k);
        // Its talons start on the stump, even on a steep bank or if the
        // motorcycle is already rising. The bird turns after pushing off.
        const origin = crewMotion(s,motion).origins.eagle ?? motion.pickup;
        const from = k < 1 && origin ? bikeSpace(s,frame,origin.x,origin.y-20) : lift;
        const x = from.x*(1-e) + lift.x*e, y = from.y*(1-e) + lift.y*e - 10*Math.sin(Math.PI*e);
        const angle = -turn(frame.angle)*(1-e);
        const size = 1.25/frame.size*(1-e) + lift.scale*e, fold = 1-smooth(k/.39);
        rememberSeat(s,frame,motion,'eagle',x,y,angle,size,fold);
        if (e > .5) {
            p.save(); p.fade?.(smooth((e-.5)/.5)); drawSling(p,x,y+1.2,chassisY,e,s.bike.id); p.restore();
        }
        const facing = smooth((k-.09)/.48), width = .52 + .48*Math.abs(Math.cos(Math.PI*facing));
        p.save(); p.translate(x,y); p.rotate(angle); p.scale(size*width,size);
        if (facing < 1) {
            p.save(); p.fade?.(1-facing); p.scale(-1,1); foldingEagle(p,motion.time,phase,wear.eagle,fold); p.restore();
        }
        if (facing > 0) {
            p.save(); p.fade?.(facing); foldingEagle(p,motion.time,phase,wear.eagle,fold); p.restore();
        }
        p.restore();
    }
    motorAndRider(p, s, frame, motion, pose, wear, chassisY, night);
}

interface Release extends SeatBrace {
    time: number; age: number; startVx: number; startVy: number;
    size: number; fold: number; spring: number; facing: number; wind: number;
    angularSpeed: number; flightSpeed: number; touchedGround: boolean;
}

export interface LeavingAnimal {
    animal: AnimalId | 'boar'; x: number; y: number; vx: number; vy: number; g: number; life: number;
    spin?: number; gait?: number; grade?: number; grounded?: boolean; release?: Release;
}

export function leavingAnimal(s: GameSim, frame: RideFrame, motion: ActorMotion,
    id: AnimalId, load: number): LeavingAnimal {
    const time = s.time + (s.renderAheadSec ?? 0);
    const prior = crewMotion(s,motion).samples[id];
    const last = prior && prior.animal === id && time >= prior.time && time - prior.time < .15 ? prior : undefined;
    const bodyY = chassisPosition(motion.wheelA,s.grounded,load);
    const activeHop = id === 'cat' || id === 'dog' ? crewMotion(s,motion).boardings[id] : undefined;
    const hop = !last ? activeHop ?? (motion.hopIn?.animal === id ? motion.hopIn : null) : null;
    const launch = hop ? boardingPose(s,frame,hop,bodyY) : undefined;
    const local = id === 'eagle' ? eagleSeatPose(time-motion.eaglePerchedAt,bodyY,eagleWingPhase(motion.time))
        : id === 'elephant' ? { x: 0, y: 0, scale: ELEPHANT_SIZE } : launch ?? passengerSeat(id,bodyY,s.bike?.id);
    const point = ridePoint(frame,local.x,local.y);
    const gathered = hop ? smooth((time-hop.startedAt)/HOP_SECONDS) : 1;
    const vx = last?.vx ?? s.speedNow*gathered, vy = last?.vy ?? s.vy*gathered;
    const dt = last ? time - last.time : 0, spin = last?.spin ?? 0;
    // Extrapolate the last actual attachment through the contact tick. The
    // simulator may already have reset the bike's flip on impact.
    const x = last ? last.x + vx*dt : s.x + point.x;
    const y = last ? last.y + vy*dt : s.y + point.y;
    return {
        animal: id, x, y, vx, vy, g: id === 'eagle' ? 0 : id === 'elephant' ? 1400 : 1200,
        grade: (last?.angle ?? frame.angle + (launch?.angle ?? 0)) + spin*dt, life: 1.65,
        gait: id === 'elephant' ? motion.elephantWalk : 0, grounded: id === 'elephant' && s.grounded,
        release: { time, age: 0, startVx: vx, startVy: vy, wind: Math.min(1,s.speedNow/700),
            size: last?.size ?? frame.size*local.scale, fold: last?.fold ?? 0, spring: last?.spring ?? 0,
            pitch:last?.pitch ?? 0, load:last?.load ?? 0, facing:last?.facing ?? 1,
            angularSpeed: spin, flightSpeed: s.speedNow*1.28, touchedGround: false },
    };
}

export function strideAdvance(speed: number, dt: number, grade: number, size: number, stride: number): number {
    return Math.abs(speed) * dt * TAU / (size * stride * Math.max(.55, Math.cos(grade)));
}

export function stepLeavingAnimal(s: GameSim, r: LeavingAnimal, dt: number): void {
    const release = r.release;
    if (release) {
        const now = s.time + (s.renderAheadSec ?? 0);
        dt = Math.max(0,Math.min(.1,now - release.time)); release.time = now;
        if (dt === 0) return;
        release.age += dt;
        // Retain the velocity of the moving seat, then develop the push-off.
        // A dog or cat first coasts with the bike and brakes against the ground.
        const k = smooth(release.age / (r.animal === 'eagle' ? .29 : .24));
        if (r.animal === 'eagle') {
            r.vx = release.startVx + (release.flightSpeed-release.startVx)*k;
            r.vy = release.startVy + (-260-release.startVy)*k;
        } else if (r.animal === 'elephant') {
            r.vx = release.startVx + (138-release.startVx)*k;
        } else if (release.touchedGround) {
            const backwards = r.animal === 'cat' ? -82 : -106;
            r.vx += (backwards-r.vx)*(1-Math.exp(-dt*12));
        } else {
            r.vx = release.startVx - 175*k;
            r.vy -= 118 * (k - smooth((release.age-dt)/.24));
        }
    }
    r.x += r.vx * dt; r.life -= dt;
    r.y += r.vy * dt + (release ? .5*r.g*dt*dt : 0); r.vy += r.g * dt;
    if (r.spin !== undefined && !r.grounded) r.spin += dt * 11;
    const solid = !s.isGapAt(r.x);
    if (r.g && solid && (r.grounded || r.y >= s.groundY(r.x))) {
        r.y = s.groundY(r.x); r.vy = 0; r.grounded = true;
        if (release) release.touchedGround = true;
        if (r.spin !== undefined) { r.spin = 0; r.vx = 230; }
    } else { r.grounded = false; }
    const desiredAngle = r.grounded ? Math.atan(s.groundSlope(r.x)) : 0;
    if (release) {
        const angle = r.grade ?? 0;
        const change = turn(desiredAngle-angle) * (1-Math.exp(-dt*(r.grounded ? 15 : 8)));
        r.grade = angle + release.angularSpeed*dt + change*smooth(release.age/.14);
        release.angularSpeed *= Math.exp(-dt*9);
    } else r.grade = desiredAngle;
    if (r.animal === 'eagle' || r.animal === 'boar') return;
    const stride = r.animal === 'elephant' ? ELEPHANT_STRIDE : r.animal === 'cat' ? CAT_STRIDE : DOG_STRIDE;
    // Cats and dogs face back down their landing path. While they brake
    // through zero groundspeed their paws must also reverse the stance cycle.
    const direction = Math.sign(r.vx) * (r.animal === 'elephant' ? 1 : -1);
    const step = r.grounded ? direction*strideAdvance(r.vx,dt,r.grade ?? 0,critterSize(r.animal),stride) : dt*5;
    r.gait = (r.gait ?? 0) + step;
}

/** The first free silhouette retains its planted feet, outline and weight.
 * Wings unfold and a seated pet extends its limbs over the following frames. */
export function drawLeavingCompanion(p: PartPainter, r: LeavingAnimal, time: number, wear: string | null): void {
    if (r.animal === 'boar') return;
    const release = r.release;
    const k = release ? smooth(release.age/.19) : 1;
    const normalSize = r.animal === 'eagle' ? 1.2 : critterSize(r.animal);
    const size = release ? release.size + (normalSize-release.size)*k : normalSize;
    p.save(); p.rotate(r.grade ?? 0); p.scale(size,size);
    if (r.animal === 'eagle') {
        const facing = release?.facing ?? 1;
        p.scale(facingWidth(facing + (1-facing)*k),1);
        foldingEagle(p,time,eagleWingPhase(time),wear,(release?.fold ?? 0)*(1-k),weightedBrace(release,1-k));
    } else if (r.animal === 'elephant') {
        if (!rigElephant(p,time,r.gait ?? 0,wear)) drawElephant(p.vec,time,r.gait ?? 0,wear);
    } else {
        p.scale(-1,1);
        const stretched = (release?.spring ?? 0)*(1-k)+k;
        petPose(p,r.animal,time,wear,(release?.wind ?? 0)*(1-k),stretched,r.gait,
            !r.grounded && release ? Math.min(1,release.age/.33) : undefined,weightedBrace(release,1-k));
    }
    p.restore();
}

/** The brighter edge catches the air ahead of the motorcycle; the softer
 * trailing edge leaves the passenger's face and silhouette unobstructed. */
export function drawRideShield(p: PartPainter, time: number, dog: boolean): void {
    const a = p.vec, pulse = .5 + .5 * Math.sin(time * 4.4), rx = dog ? 53 : 50;
    const color = dog ? '#f4c960' : '#98e6e1', light = dog ? '#fff0a9' : '#dcfffa';
    function edge(start: number, end: number, inset: number): void {
        const mid = (start + end) * .5, ratio = 1 / Math.cos((end - start) * .5);
        const cx = -3, cy = -37, x = rx - inset, y = 52 - inset;
        a.moveTo(cx + x * Math.cos(start), cy + y * Math.sin(start));
        a.quadraticCurveTo(cx + x * Math.cos(mid) * ratio, cy + y * Math.sin(mid) * ratio,
            cx + x * Math.cos(end), cy + y * Math.sin(end));
    }
    p.save(); p.fade?.(.22 + pulse * .10);
    a.beginPath(); a.ellipse(-3, -37, rx, 52, 0); a.setStroke(color, 1.3); a.stroke(); p.restore();
    p.save(); p.fade?.(.78);
    a.beginPath(); edge(-1.23, -.42, 0); edge(-.39, .19, 0); edge(1.95, 2.47, 0);
    a.setStroke(color, 2.1); a.stroke();
    a.beginPath(); edge(-1.09, -.72, 1.5); a.setStroke(light, .95); a.stroke();
    p.restore();
}

/** A cream rim against dark foliage and a petrol-blue face against daylight
 * keep these small trail markers readable without washing out the animal. */
function drawPickupMarker(p: PartPainter, animal: AnimalId, x: number, tipY: number, opacity: number, zoom: number): void {
    if (opacity <= .01) return;
    const a = p.vec, ink = '#24453e', ivory = '#fff1c9';
    const size = .9 / Math.max(.6, zoom);
    p.save(); p.translate(x,tipY); p.scale(size,size); p.translate(0,-17); p.fade?.(opacity);
    a.beginPath(); a.moveTo(-4,10);
    a.quadraticCurveTo(-14,9,-14,-1); a.quadraticCurveTo(-14,-13,-2,-13);
    a.quadraticCurveTo(12,-15,14,-4); a.quadraticCurveTo(17,8,5,11);
    a.lineTo(0,17); a.closePath(); a.setFill(ink); a.fill(); a.setStroke(ivory,2); a.stroke();
    a.setFill(ivory); a.setStroke(ivory,2.5); a.beginPath();
    if (animal === 'cat') {
        for (const row of [-5,2]) { a.moveTo(-6,row+3); a.lineTo(0,row-2); a.lineTo(6,row+3); }
        a.stroke();
    } else if (animal === 'dog') {
        a.moveTo(-7,-7); a.quadraticCurveTo(-3,-6,0,-8); a.quadraticCurveTo(3,-6,7,-7);
        a.lineTo(6,0); a.quadraticCurveTo(5,4,0,7); a.quadraticCurveTo(-6,4,-7,-1); a.closePath(); a.fill();
        a.beginPath(); a.moveTo(0,-5); a.quadraticCurveTo(2,-4,4,-5);
        a.lineTo(3,0); a.lineTo(0,4); a.closePath();
        a.setFill(ink); a.fill();
    } else if (animal === 'eagle') {
        a.moveTo(-8,5); a.quadraticCurveTo(-5,-7,9,-8); a.quadraticCurveTo(8,-4,3,-2);
        a.lineTo(7,-3); a.quadraticCurveTo(5,1,0,2); a.lineTo(3,2);
        a.quadraticCurveTo(-1,5,-8,5); a.closePath(); a.fill();
    } else {
        a.moveTo(-8,5); a.lineTo(-6,-1); a.lineTo(-1,-4); a.lineTo(1,-1);
        a.lineTo(-2,1); a.lineTo(-2,5); a.closePath();
        a.moveTo(1,5); a.lineTo(2,1); a.lineTo(5,-1); a.lineTo(8,3); a.lineTo(7,5); a.closePath(); a.fill();
        a.beginPath(); a.moveTo(-5,-6); a.lineTo(-7,-9); a.moveTo(3,-5); a.lineTo(6,-9); a.setStroke(ivory,1.8); a.stroke();
    }
    p.restore();
}

const WAITING_ANIMAL = {
    cat:      { shadow: 15, marker: 66 },
    dog:      { shadow: 18, marker: 69 },
    eagle:    { shadow: 14, marker: 83 },
    elephant: { shadow: 35, marker: 86 },
};

/** A roadside animal remains part of the landscape while another passenger is
 * riding. Only an open seat prompts a boarding pose or a skill marker. */
export function drawRoadsideAnimal(p: PartPainter, s: GameSim, a: MapAnimal, scroll: number, cameraY: number,
    time: number, wear: string | null, zoom: number): void {
    if (a.taken && a.k !== 'eagle') return;
    const x = a.x-scroll, y = s.groundY(a.x)-cameraY, grade = Math.atan(s.groundSlope(a.x));
    const ahead = a.x-s.x, available = s.canPickAnimal(a.k);
    const style = WAITING_ANIMAL[a.k];
    drawWaysideShade(p,s,a.x,scroll,cameraY,style.shadow,a.k === 'elephant' ? 4.4 : 2.8,.62);
    if (a.k === 'eagle') {
        drawEagleStump(p,x,y,grade);
        if (a.taken) return;
    }
    p.save(); p.translate(x,y+2);
    if (a.k === 'eagle') {
        p.translate(0,-20); p.scale(-1.25,1.25); eagle(p,time,0,wear,true);
    } else {
        p.rotate(grade);
        if (a.k === 'elephant') {
            p.scale(.85,.85);
            const stand = Math.sin(time*1.5)*.4;
            if (!rigElephant(p,time,stand,wear)) drawElephant(p.vec,time,stand,wear);
        } else {
            // Keep the spring loaded throughout the pickup window, then let
            // the animal settle back onto its haunches if the rider jumped past.
            const gather = available ? limit((122-ahead)/82)*smooth((ahead+105)/65) : 0;
            const size = a.k === 'cat' ? 1.25 : 1.2;
            p.scale(-size*(1+.075*gather),size*(1-.19*gather));
            if (a.k === 'cat') {
                if (!rigCat(p,time,'sit',wear)) drawCat(p.vec,time,'sit',wear);
            } else if (!rigDog(p,time,'sit',wear)) drawDog(p.vec,time,'sit',wear);
        }
    }
    p.restore();
    if (available && ahead>40) {
        drawPickupMarker(p,a.k,x,y-style.marker+17,limit((ahead-40)/84),zoom);
    }
}
