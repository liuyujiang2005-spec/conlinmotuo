import { SIM_STEP, type GameSim, type SimEvent } from './sim';

export function rideClockMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

const IMPACT_SECONDS = .07;

/** Locate button changes and the start/end of a crash pause on the ride clock.
 * Only the portion of the displayed frame outside the impact pause moves the bike. */
export class RideInputClock {
    private frameMs: number | undefined;
    private advanced = 0;
    private resumedMs: number | undefined;
    private active = 0;
    private impact = 0;
    private events: SimEvent[] = [];
    activeFrameSeconds = 0;

    reset(): void {
        this.suspend();
        this.impact = 0;
        this.active = this.activeFrameSeconds = 0;
        this.events = [];
    }

    private suspend(): void {
        this.frameMs = undefined;
        this.resumedMs = undefined;
        this.advanced = 0;
    }

    pause(sim: GameSim, now = rideClockMs()): void {
        this.toInput(sim, now);
        sim.release();
        this.suspend();
    }

    resume(now = rideClockMs()): void {
        this.resumedMs = this.frameMs = now;
    }

    setHeld(sim: GameSim, down: boolean, now = rideClockMs()): void {
        if (sim.state !== 'running' || sim.holding === down) return;
        this.toInput(sim, now);
        if (down) sim.press();
        else sim.release();
    }

    private toInput(sim: GameSim, now: number): void {
        if (this.frameMs === undefined) return;
        const elapsed = Math.min(.1, Math.max(0, (now - this.frameMs) / 1000));
        if (elapsed <= this.advanced) return;
        this.advance(sim, elapsed - this.advanced);
        this.advanced = elapsed;
    }

    private advance(sim: GameSim, seconds: number): void {
        let left = seconds;
        while (left > 1e-12) {
            if (this.impact > 0) {
                const held = Math.min(left, this.impact);
                this.impact -= held;
                left -= held;
                continue;
            }
            // The collision belongs to a physics tick even if four ticks are
            // batched into one paint. Freeze at that contact, before the next tick.
            const dt = Math.min(left, SIM_STEP - sim.renderAheadSec);
            const events = sim.step(dt);
            for (const event of events) {
                this.events.push(event);
                if (event.type === 'crash') this.impact = IMPACT_SECONDS;
            }
            this.active += dt;
            left -= dt;
        }
    }

    frame(sim: GameSim, dt: number, now = rideClockMs()): SimEvent[] {
        let budget = Math.max(0, Math.min(.1, dt));
        if (this.resumedMs !== undefined) {
            budget = Math.min(budget, Math.max(0, (now - this.resumedMs) / 1000));
            this.resumedMs = undefined;
        }
        this.advance(sim, Math.max(0, budget - this.advanced));
        // A shorter reported frame repays any lead already consumed by its input.
        this.advanced = Math.max(0, this.advanced - budget);
        this.frameMs = now;
        this.activeFrameSeconds = this.active;
        this.active = 0;
        // A tap can start a jump exactly on the frame boundary.
        if (!this.impact) this.events.push(...sim.step(0));
        const events = this.events;
        this.events = [];
        return events;
    }
}
