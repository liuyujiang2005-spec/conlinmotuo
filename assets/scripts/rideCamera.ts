import type { GameSim } from './sim';
import { rideRenderY, wheelContact } from './ridePose';

export const CAMERA_GROUND_Y = 282;
export const RIDE_ZOOM = 0.8;

/** These values are visual only. Pixel coordinates use the 540-high game surface. */
interface RideCamera {
    camY: number;
    camV: number;
    visAngle: number;
    zoom: number;
}

export function resetRideCamera(view: RideCamera, sim: GameSim): void {
    view.camY = sim.y - CAMERA_GROUND_Y;
    view.camV = 0;
    view.visAngle = Math.atan(sim.groundSlope(sim.x));
    view.zoom = RIDE_ZOOM;
}

export function updateRideCamera(view: RideCamera, sim: GameSim, dt: number, boost: number): void {
    if (dt <= 0) return;
    const ground = sim.falling ? sim.fallFromY : sim.groundY(sim.x);
    const speed = sim.speedNow || 420;
    const advance = Math.min(370, Math.max(230, speed * 0.52));
    const ahead = sim.falling ? ground : sim.groundY(sim.x + advance);
    const terrainTarget = ground - CAMERA_GROUND_Y + (ahead - ground) * 0.34;
    const riderY = rideRenderY(sim);
    const headroom = (sim.flying ? 198 : sim.ridingElephant ? 183 : 153) + (sim.eagleOnShoulder ? 18 : 0);
    // Start following the descent before a high jump lands so the next obstacle stays in view.
    const descent = Math.min(150, Math.max(0, sim.vy) * .2);
    const target = Math.min(terrainTarget, riderY - headroom + descent);
    const delta = view.camY - target;
    if (Math.abs(delta) > 440) {
        view.camY = target;
        view.camV = 0;
    } else {
        // Closed-form critically damped spring. A dropped render frame can't introduce overshoot.
        const rate = 6.5, decay = Math.exp(-rate * dt);
        const velocity = view.camV + rate * delta;
        view.camY = target + (delta + velocity * dt) * decay;
        view.camV = (view.camV - rate * velocity * dt) * decay;
    }
    const topLimit = riderY - headroom + 20;
    if (view.camY > topLimit) {
        view.camY = topLimit;
        view.camV = Math.min(0, view.camV);
    }
    const air = sim.grounded || sim.falling ? 0 : Math.max(0, ground - riderY);
    const speedZoom = Math.max(0, speed - 500) / 2400;
    const airZoom = Math.max(0, air - 190) / 760;
    const targetZoom = Math.max(0.60, RIDE_ZOOM - speedZoom - airZoom - Math.min(1, boost / 0.8) * 0.035);
    view.zoom += (targetZoom - view.zoom) * -Math.expm1(-2.5 * dt);

    const slope = sim.grounded ? wheelContact(sim, view.visAngle).angle
        : sim.flying ? 0.05 : Math.max(-0.5, Math.min(0.6, Math.atan2(sim.vy, Math.max(200, speed)) * 0.6));
    const turn = (slope - view.visAngle) * -Math.expm1(-(sim.grounded ? 16 : 6) * dt);
    view.visAngle += Math.min(5 * dt, Math.max(-5 * dt, turn));
}

/** Screen-space impact offsets, sampled at display time to avoid random jumps between frames. */
export function impactOffset(time: number, strength: number): [number, number] {
    return [
        strength * .5 * (.6 * Math.sin(time * 61) + .4 * Math.sin(time * 37.3)),
        strength * .5 * (.6 * Math.sin(time * 53.7) + .4 * Math.sin(time * 29.1)),
    ];
}
