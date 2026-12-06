import { advanceFlipAngle, eagleRideY, landingBridgeDeck, SIM_STEP, type GameSim } from './sim';
import { FLIP_HOLD_SEC, GRAVITY, type AnimalId } from './config';
import { MAP_STEP, bridgeDeckSlope, bridgeDeckY } from './core';

export const PLAYER_ART_SCALE = 1.2;
export const REAR_AXLE_X = -26;
export const FRONT_AXLE_X = 27;
export const TYRE_RADIUS = 14.45;
export const HOP_SECONDS = .34;

/**
 * 每辆车自己的尺寸和骑姿（重型机车每种车型不一样：街车直立、巡航往后靠坐得低、
 * 拉力车高大站得高、仿赛趴着）。单位和车身 SVG 一样：(0,0) = 两个轮子中间的地面点。
 * - rear / front：后轴 / 前轴的 x；tyre：轮子半径（轮子图按它缩放）
 * - hip：骑手屁股（座垫上）的位置；hand / foot：握把、脚踏相对屁股的位置；lean：上身额外前倾（弧度，负数往后靠）
 * - fork / swing / shock：车身上前叉上端、后摇臂枢轴、后减震上端
 * - basket / pillion：猫的车头篮子、狗的后座相对标准位置的偏移；lamp：夜里车灯光束起点；exhaust：排气冒烟点
 * 改这里的数字之前，车身 SVG 要按同样的位置画（见 prototype/art/SPEC.md「摩托」）。
 */
export interface BikeGeometry {
    rear: number; front: number; tyre: number;
    hip: readonly [number, number]; hand: readonly [number, number]; foot: readonly [number, number]; lean: number;
    fork: readonly [number, number]; swing: readonly [number, number]; shock: readonly [number, number];
    basket: readonly [number, number]; pillion: readonly [number, number];
    lamp: readonly [number, number]; exhaust: readonly [number, number];
}
const STANDARD_BIKE: BikeGeometry = {
    rear: REAR_AXLE_X, front: FRONT_AXLE_X, tyre: TYRE_RADIUS,
    hip: [-10, -40], hand: [23, -10], foot: [6.8, 17.4], lean: 0,
    fork: [19, -42], swing: [-4, -23], shock: [-14, -34],
    basket: [0, 0], pillion: [0, 0], lamp: [28, -43], exhaust: [-40, -28],
};
export const BIKE_GEOMETRY: Record<string, BikeGeometry> = {
    // 破旧摩托：乡下旧越野小摩托（标准尺寸）
    starter: STANDARD_BIKE,
    // 丛林绿：街车 / 裸车。17 寸宽胎、车身紧凑、宽把直立坐姿
    jungle: { rear: -27, front: 29, tyre: 13.8, hip: [-10, -39], hand: [21, -14], foot: [6, 16.5], lean: -.1,
        fork: [20, -45], swing: [-3, -22], shock: [-12, -33], basket: [2, -1], pillion: [0, -1], lamp: [28, -43], exhaust: [-34, -26] },
    // 泰式花纹：复古巡航车。车身长、座低、前叉斜长、高把往回拉、脚往前伸、上身往后靠
    thai: { rear: -36, front: 38, tyre: 13.6, hip: [-16, -30], hand: [21, -21], foot: [19, 12], lean: -.38,
        fork: [23, -43], swing: [-8, -21], shock: [-19, -30], basket: [8, 3], pillion: [-8, 8], lamp: [35, -40], exhaust: [-48, -21] },
    // 金色：大型拉力探险车。大轮子、车身高、坐得高、身体直立
    gold: { rear: -28, front: 31, tyre: 17, hip: [-10, -50], hand: [21, -12], foot: [6, 22], lean: -.08,
        fork: [21, -53], swing: [-4, -28], shock: [-14, -42], basket: [3, -8], pillion: [0, -9], lamp: [31, -55], exhaust: [-41, -36] },
    // 终极黑金：仿赛超跑。低矮宽胎、低把、后移脚踏、趴着骑
    blackgold: { rear: -28, front: 29, tyre: 13, hip: [-13, -42], hand: [26, -1], foot: [1, 12], lean: .6,
        fork: [22, -44], swing: [-4, -24], shock: [-12, -35], basket: [5, -2], pillion: [-2, -4], lamp: [31, -41], exhaust: [-37, -27] },
};
export function bikeGeometry(id?: string | null): BikeGeometry {
    return (id && BIKE_GEOMETRY[id]) || STANDARD_BIKE;
}
const PIVOT_Y = -29;

export interface RideFrame {
    x: number;
    y: number;
    angle: number;
    size: number;
}

interface Placement {
    x: number; y: number; angle: number; scale: number;
}

export interface PickupOrigin { x: number; y: number; grade: number }

export interface Boarding {
    animal: 'cat' | 'dog'; startedAt: number; startX: number; startY: number; startGrade: number;
}

const ramp = (x: number): number => Math.max(0, Math.min(1, x));
const ease = (t: number): number => t * t * (3 - 2 * t);
const rampUp = (distance: number): number => ramp(distance / 9);

/** The tops of wooden boards stand just above the soil profile. */
export function trackSurface(s: GameSim, x: number): number {
    const ground = s.groundY(x);
    for (const board of s.map.ramps) {
        const start = board.x + 18;
        if (x >= start && x <= board.x + board.len - MAP_STEP) return ground - 6 * rampUp(x - start);
    }
    return ground;
}

/** Surface chord beneath the two contact patches; a wheel beyond the lip
 * cannot contribute a height sample. Both the camera and the rig may use it. */
export function wheelContact(s: GameSim, visualAngle: number): { angle: number; height: number } {
    const center = s.x + s.speedNow * (s.renderAheadSec ?? 0);
    if (s.bridgeDeck) {
        return { angle: Math.atan(bridgeDeckSlope(s.bridgeDeck)), height: bridgeDeckY(s.bridgeDeck, center) - s.y };
    }
    const reach = PLAYER_ART_SCALE * Math.cos(visualAngle);
    const g = bikeGeometry(s.ridingElephant ? null : s.bike?.id);
    let rearX = center + g.rear * reach, frontX = center + g.front * reach;
    if (s.isGapAt(rearX)) rearX = center;
    if (s.isGapAt(frontX)) frontX = center;
    let rearLift = 0, frontLift = 0;
    for (const ramp of s.map.ramps) {
        const lip = ramp.x + ramp.len - MAP_STEP, start = ramp.x + 18;
        if (frontX < start || rearX > lip) continue;
        // Beyond the last board the course height describes the landing floor.
        // The front wheel has no support there and must leave on the ramp tangent.
        if (frontX > lip) {
            if (center <= lip || s.y < s.groundY(lip) + 5) frontX = lip;
            else rearX = Math.min(center, lip + MAP_STEP * 2);
        }
        const deck = (x: number): number => x >= start && x <= lip ? 6 * rampUp(x - start) : 0;
        rearLift = deck(rearX); frontLift = deck(frontX);
        break;
    }
    const rearY = s.groundY(rearX) - rearLift, frontY = s.groundY(frontX) - frontLift;
    const width = Math.max(1, frontX - rearX);
    return {
        angle: Math.atan2(frontY - rearY, width),
        height: rearY + (frontY - rearY) * (center - rearX) / width - s.y,
    };
}

export function ridePresentationTime(s: GameSim): number {
    return s.time + (s.renderAheadSec ?? 0);
}

/** Sample the current fixed-step trajectory at the display time. Bound a
 * descending rider by the next supported landing, without performing it. */
export function rideRenderY(s: GameSim): number {
    const ahead = s.renderAheadSec ?? 0;
    if (ahead < 1e-9 || s.grounded || s.falling || s.state !== 'running') return s.y;
    if (s.flying) {
        if (s.mount.timeLeftSec <= SIM_STEP) return s.y;
        const nextX = s.x + s.speedNow * SIM_STEP;
        return eagleRideY(s.y, s.groundY(nextX), s.time + SIM_STEP, ahead);
    }
    const x = s.x + s.speedNow * ahead, y = s.y + (s.vy + GRAVITY * SIM_STEP) * ahead;
    const deck = landingBridgeDeck(s.map, s.x, s.y, x, y);
    if (deck) return bridgeDeckY(deck, x);
    return s.isGapAt(x) ? y : Math.min(y, s.groundY(x));
}

/** A released turn completes only the circle the simulator has committed to. */
function rideFlip(s: GameSim): number {
    const ahead = s.renderAheadSec ?? 0, angle = s.flipAngle;
    if (ahead < 1e-9 || !angle || s.grounded || s.falling || !s.canFlip || s.state !== 'running') return angle;
    return advanceFlipAngle(angle, s.holding && s.holdT >= FLIP_HOLD_SEC, ahead);
}

/** A grounded frame hangs between wheel contacts. In the air it turns around
 * its centre of mass. Riders, baggage and departure effects share this frame. */
export function rideFrame(s: GameSim, visualAngle: number, fallTime: number, crashTime: number): RideFrame {
    const size = PLAYER_ART_SCALE;
    let grade = 0, angle = visualAngle, height = rideRenderY(s) - s.y;
    if (s.grounded && !s.falling) {
        const contact = wheelContact(s, visualAngle);
        grade = angle = contact.angle;
        height = contact.height;
    } else if (s.falling) {
        angle += Math.min(1.1, fallTime * 2.2);
    } else if (s.airT < .12 && !s.flying) {
        const releaseX = s.x - s.speedNow * s.airT;
        for (const board of s.map.ramps) {
            if (releaseX >= board.x + 18 && releaseX <= board.x + board.len) {
                height -= 6 * (1 - ease(ramp((s.airT + (s.renderAheadSec ?? 0)) / .12))); break;
            }
        }
    }
    if (crashTime > 0) {
        const t = ramp(1 - crashTime / .55);
        const kick = Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t * .5);
        angle += -.5 * kick + Math.sin(crashTime * 45) * .18 * crashTime;
        height -= 12 * kick;
    }
    angle -= rideFlip(s) * Math.PI / 180;
    const pivot = PIVOT_Y * size;
    return {
        x: pivot * (Math.sin(angle) - Math.sin(grade)),
        y: height + pivot * (Math.cos(grade) - Math.cos(angle)),
        angle, size,
    };
}

/** In gameplay the result is relative to the player's simulated foot point. */
export function ridePoint(frame: RideFrame, localX: number, localY: number): { x: number; y: number } {
    const c = Math.cos(frame.angle) * frame.size, s = Math.sin(frame.angle) * frame.size;
    return { x: frame.x + localX * c - localY * s, y: frame.y + localX * s + localY * c };
}

interface RollSample {
    time: number; angle: number; speed: number; flip: number; displayedFlip: number;
    cx: number; cy: number; vx: number; vy: number;
}
interface RollRecovery {
    start: number; time: number; angle: number; speed: number; target: number; rawAngle: number;
    cx: number; cy: number;
}
export interface RideRotation { last?: RollSample; recovery?: RollRecovery }
const wrapped = (angle: number): number => Math.atan2(Math.sin(angle),Math.cos(angle));

/** Picking up a companion clears the simulator's flip counter, occasionally
 * while the motorcycle is upside down. Keep its displayed angular momentum. */
export function beginPickupRotation(s: GameSim, frame: RideFrame, rotation: RideRotation): void {
    const prev = rotation.last, now = s.time+(s.renderAheadSec ?? 0);
    if (!prev || prev.flip <= 0 || now < prev.time || now-prev.time > .12) return;
    const dt = now-prev.time, angle = prev.angle+prev.speed*dt;
    let arc = wrapped(frame.angle-angle);
    if (Math.abs(arc) < .44) return;
    if (Math.abs(arc) > 2.15 && arc*prev.speed < 0) arc -= Math.sign(arc)*Math.PI*2;
    const at = ridePoint(frame,0,PIVOT_Y);
    rotation.recovery = { start: now, time: now, angle, speed: prev.speed, target: angle+arc, rawAngle: frame.angle,
        cx: prev.cx+prev.vx*dt - s.x-s.speedNow*(s.renderAheadSec ?? 0)-at.x,
        cy: prev.cy+prev.vy*dt - s.y-at.y };
}

/** Move around the same centre of mass while the ride and the newly acquired
 * passenger settle. At most one release of the spring is evaluated per frame. */
export function presentedRideFrame(s: GameSim, frame: RideFrame, rotation: RideRotation): RideFrame {
    const ahead = s.renderAheadSec ?? 0, now = s.time+ahead, recovery = rotation.recovery;
    if (recovery && now < recovery.start) {
        rotation.recovery = rotation.last = undefined;
        return frame;
    }
    if (!recovery && !s.flipAngle) {
        rotation.last = undefined;
        return frame;
    }
    let displayedFlip = rideFlip(s);
    const previous = rotation.last;
    // Releasing in the shallow stop window can arrive between physics ticks.
    // Let the small displayed lead settle over a few frames around the same pivot.
    const shallowRelease = !s.holding && s.canFlip && !s.grounded && !s.falling && s.state === 'running';
    if (shallowRelease && !recovery && previous && previous.flip === s.flipAngle && previous.displayedFlip > displayedFlip) {
        const excess = previous.displayedFlip - displayedFlip - 120 * Math.max(0, now - previous.time);
        if (excess > 0) {
            const angle = frame.angle - excess * Math.PI / 180, pivot = PIVOT_Y*frame.size;
            frame = { ...frame, angle, x: frame.x+pivot*(Math.sin(angle)-Math.sin(frame.angle)),
                y: frame.y+pivot*(Math.cos(frame.angle)-Math.cos(angle)) };
            displayedFlip += excess;
        }
    }
    if (recovery) {
        const dt = Math.max(0,Math.min(.1,now-recovery.time)), age = now-recovery.start;
        const offset = wrapped(frame.angle-recovery.rawAngle);
        const target = recovery.target+offset;
        if (dt > 1e-6) {
            const targetSpeed = Math.max(-13,Math.min(13,offset/dt));
            const error = recovery.angle - (target-targetSpeed*dt), velocity = recovery.speed-targetSpeed;
            const spring = 16, c = velocity+spring*error, damp = Math.exp(-spring*dt);
            recovery.angle = target+(error+c*dt)*damp;
            recovery.speed = targetSpeed+(velocity-spring*c*dt)*damp;
        }
        recovery.rawAngle = frame.angle; recovery.target = target; recovery.time = now;
        const angle = recovery.angle, pivot = PIVOT_Y*frame.size, decay = Math.exp(-age*13);
        const corrected = { angle, size: frame.size,
            x: frame.x+pivot*(Math.sin(angle)-Math.sin(frame.angle))+recovery.cx*decay,
            y: frame.y+pivot*(Math.cos(frame.angle)-Math.cos(angle))+recovery.cy*decay };
        // If the flip ends just above the road, stay clear of the visible soil
        // as the machine returns to its tyres. Ease in from the real prior pose.
        let sunk = 0;
        const g = bikeGeometry(s.bike?.id);
        for (const [x,y,r] of [[g.rear,-g.tyre,g.tyre],[g.front,-g.tyre,g.tyre],[0,-72,8]]) {
            const at = ridePoint(corrected,x,y), wx = s.x+s.speedNow*ahead+at.x;
            if (!s.isGapAt(wx)) {
                const deck = s.bridgeDeck;
                const floor = deck && wx >= deck.x && wx <= deck.endX ? bridgeDeckY(deck,wx) : s.groundY(wx);
                sunk = Math.max(sunk,s.y+at.y+r*frame.size-floor);
            }
        }
        corrected.y -= Math.min(27,sunk)*ease(ramp(age/.13))*Math.min(1,Math.abs(wrapped(target-angle))*2);
        frame = corrected;
        const settled = age > .2 && Math.abs(wrapped(target-angle)) < .005 && Math.abs(recovery.speed) < .3;
        if (settled || age > .85) {
            rotation.recovery = undefined;
        }
    }
    const com = ridePoint(frame,0,PIVOT_Y), cx = s.x+s.speedNow*ahead+com.x, cy = s.y+com.y;
    const prev = rotation.last, dt = prev ? now-prev.time : 0;
    if (prev && dt >= 0 && dt < .15) {
        if (dt > 1e-6) {
            prev.speed = wrapped(frame.angle-prev.angle)/dt; prev.vx = (cx-prev.cx)/dt; prev.vy = (cy-prev.cy)/dt;
        }
        prev.angle = frame.angle; prev.time = now; prev.flip = s.flipAngle; prev.displayedFlip = displayedFlip; prev.cx = cx; prev.cy = cy;
    } else rotation.last = { angle: frame.angle, speed: 0, time: now, flip: s.flipAngle, displayedFlip, cx, cy, vx: s.speedNow, vy: s.vy };
    return frame;
}

/** The shoulder and saddle absorb a short impulse; peak compression occurs
 * after impact and is followed by recovery, rather than a single-frame squash. */
export function landingLoad(remaining: number, strength: number): number {
    const t = ramp(1 - remaining / .16);
    return strength * Math.sin(Math.PI * t) * (1 - .34 * t);
}

export function chassisPosition(wheelAngle: number, grounded: boolean, load: number): number {
    const road = grounded ? .85 * Math.sin(wheelAngle * .34) + .38 * Math.sin(wheelAngle * .69 + .8) : -.75;
    return road + 4.5 * load;
}

export function passengerSeat(animal: 'cat' | 'dog', chassisY: number, bikeId?: string | null): Placement {
    const g = bikeGeometry(bikeId);
    return animal === 'cat' ? { x: 28 + g.basket[0], y: -35.8 + g.basket[1] + chassisY, angle: 0, scale: .84 }
        : { x: -30 + g.pillion[0], y: -39.5 + g.pillion[1] + chassisY, angle: 0, scale: .9 };
}

export function pickupOrigin(s: GameSim, animal: AnimalId): PickupOrigin {
    let startX = s.x + 30, distance = 45;
    for (const pickup of s.map.animals) {
        const d = Math.abs(pickup.x - s.x);
        if (pickup.k === animal && pickup.taken && d < distance) {
            startX = pickup.x; distance = d;
        }
    }
    return { x: startX, y: s.groundY(startX) + 2, grade: Math.atan(s.groundSlope(startX)) };
}

export function startBoarding(s: GameSim, animal: 'cat' | 'dog'): Boarding {
    const at = pickupOrigin(s, animal);
    return { animal, startedAt: s.time, startX: at.x, startY: at.y, startGrade: at.grade };
}

/** Locate a planted paw or talon in the current moving, rotating vehicle frame. */
export function bikeSpace(s: GameSim, ride: RideFrame, x: number, y: number): { x: number; y: number } {
    const renderX = s.x + s.speedNow * (s.renderAheadSec ?? 0);
    const dx = x - renderX - ride.x, dy = y - s.y - ride.y;
    const c = Math.cos(ride.angle) / ride.size, sn = Math.sin(ride.angle) / ride.size;
    return { x: dx * c + dy * sn, y: -dx * sn + dy * c };
}

/** Express the full hop in bike space. It starts on the actual pickup and
 * ends exactly at the moving seat even if the player jumps or enters a bend. */
export function boardingPose(s: GameSim, ride: RideFrame, boarding: Boarding, chassisY: number): Placement {
    const k = ramp((ridePresentationTime(s) - boarding.startedAt) / HOP_SECONDS), e = ease(k);
    const seat = passengerSeat(boarding.animal, chassisY, s.bike?.id);
    const launch = bikeSpace(s, ride, boarding.startX, boarding.startY);
    // Zero slope at toe-off and landing connects the stationary ground
    // to the moving seat without an extra sideways kick at either endpoint.
    const arc = 16 * k * k * (1 - k) * (1 - k);
    const angle = Math.atan2(Math.sin(boarding.startGrade - ride.angle), Math.cos(boarding.startGrade - ride.angle));
    return {
        x: launch.x + (seat.x - launch.x) * e + (boarding.animal === 'cat' ? 4 : -4) * arc,
        y: launch.y + (seat.y - launch.y) * e - (boarding.animal === 'cat' ? 23 : 30) * arc,
        angle: angle * (1 - e) - .32 * Math.sin(e * 2 * Math.PI),
        scale: (boarding.animal === 'cat' ? 1.25 : 1.2) / ride.size * (1 - e) + seat.scale * e,
    };
}

export function emissionPoint(s: GameSim, angle: number, fallTime: number, crashTime: number,
    wheelA: number, load: number, exhaust: boolean): { x: number; y: number } {
    const frame = rideFrame(s, angle, fallTime, crashTime);
    const chassisY = exhaust ? chassisPosition(wheelA, s.grounded, load) : 0;
    const g = bikeGeometry(s.bike?.id);
    const at = ridePoint(frame, exhaust ? g.exhaust[0] : g.rear, exhaust ? g.exhaust[1] + chassisY : -.8);
    return { x: s.x + s.speedNow * (s.renderAheadSec ?? 0) + at.x, y: s.y + at.y };
}
