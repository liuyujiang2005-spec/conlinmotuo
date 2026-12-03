/** The canvas may run on a 30 or 40 Hz display. Compare riding intervals with a cadence
 * the browser has actually delivered, and aim for at most 60 Hz on faster panels. */
function observedInterval(samples: readonly number[]): number {
    const ordered = samples.filter(seconds => seconds >= .003 && seconds < .15).sort((a, b) => a - b);
    if (ordered.length < 4) return 0;
    // A few late callbacks while the menu images decode should not set the display rate.
    const fast = ordered[Math.floor(ordered.length * .2)];
    const near = ordered.filter(seconds => Math.abs(seconds - fast) <= Math.max(.0015, fast * .12)).length;
    return near >= Math.max(3, ordered.length * .12) ? Math.max(1 / 60, fast) : 0;
}

export class CanvasResolution {
    cap = 2;
    private displayInterval = 0;
    private elapsed = 0;
    private samples: number[] = [];
    private cleanSeconds = 0;
    private retryAfter = 24;

    calibrateIdle(intervals: readonly number[]): void {
        const measured = observedInterval(intervals);
        if (measured) this.displayInterval = measured;
    }

    resetSample(): void {
        this.elapsed = 0; this.samples.length = 0;
    }

    sample(seconds: number, nativeScale: number): boolean {
        if (!(seconds > 0 && seconds < .18)) { this.resetSample(); return false; }
        this.elapsed += seconds;
        this.samples.push(seconds);
        if (this.elapsed < 1.4) return false;
        // An immediate start can precede the quiet probe. Repeated fast frames establish
        // a reference in play, even if the display ran more slowly on the static title.
        if (!this.displayInterval || (this.displayInterval > 1 / 60 + .001 && this.samples.some(dt => dt < this.displayInterval * .85))) {
            const measured = observedInterval(this.samples);
            if (measured && (!this.displayInterval || measured < this.displayInterval * .85)) this.displayInterval = measured;
        }
        const span = this.elapsed, limit = this.displayInterval * 1.45;
        const missed = this.displayInterval ? this.samples.filter(dt => dt > limit).length / this.samples.length : 0;
        this.resetSample();
        const current = Math.min(nativeScale, this.cap);
        if (missed > .34 && current > 1.015) {
            this.cap = current > 1.53 ? 1.48 : current > 1.25 ? 1.19 : 1;
            this.cleanSeconds = 0;
            this.retryAfter = 45;
            return true;
        }
        this.cleanSeconds = this.displayInterval && missed < .025 ? this.cleanSeconds + span : 0;
        if (this.cleanSeconds < this.retryAfter || this.cap >= nativeScale) return false;
        this.cap = this.cap < 1.15 ? 1.19 : this.cap < 1.4 ? 1.48 : 2;
        this.cleanSeconds = 0;
        return true;
    }
}
