import assert from 'node:assert/strict';

export function registerCanvasResolutionChecks(check, CanvasResolution) {
    const tick = (density, hz, seconds) => {
        for (let i = 0; i < hz * seconds; i++) density.sample(1 / hz, 2);
    };
    check('canvas density stays sharp on fixed refresh rates, including an immediate start', () => {
        for (const hz of [30, 40, 60, 120]) {
            for (const idle of [true, false]) {
                const density = new CanvasResolution();
                if (idle) {
                    // The first few menu callbacks may be late while art decodes.
                    density.calibrateIdle([2 / hz, 3 / hz, ...Array(10).fill(1 / hz)]);
                }
                tick(density, Math.min(60, hz), 8);
                assert.equal(density.cap, 2, `steady ${hz} Hz, quiet measurement ${idle}`);
            }
        }
        const changedDisplay = new CanvasResolution();
        changedDisplay.calibrateIdle(Array(12).fill(1 / 60));
        changedDisplay.calibrateIdle(Array(12).fill(1 / 30));
        tick(changedDisplay, 30, 8);
        assert.equal(changedDisplay.cap, 2, 'a slower display measured on resume keeps its detail');
    });
    check('sustained missed refreshes reduce the render target and sustained clean frames restore it', () => {
        for (const hz of [30, 40, 60]) {
            const density = new CanvasResolution();
            density.calibrateIdle(Array(12).fill(1 / hz));
            tick(density, hz / 2, 6);
            assert.equal(density.cap, 1);
            density.sample(.9, 2); // a suspended tab does not count as stable play
            tick(density, hz, 10); assert.equal(density.cap, 1);
            tick(density, hz, 40); assert.equal(density.cap, 1.19);
            tick(density, hz, 100); assert.equal(density.cap, 2);
        }
    });
}
