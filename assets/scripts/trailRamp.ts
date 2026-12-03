import type { Art2D } from './art';
import { MAP_STEP, type MapRamp } from './core';
import type { GameSim } from './sim';
import { trackSurface } from './ridePose';

/** Weathered boards follow the same curved contact surface as the two tyres.
 * The lip is pinned to an upright with a diagonal brace sunk into the cut bank. */
export function drawTrailRamp(p: Art2D, sim: GameSim, ramp: MapRamp, tint: (c: string) => string): void {
    const start = ramp.x+18, lip = ramp.x+ramp.len-MAP_STEP;
    const surface = (x: number) => trackSurface(sim,x);
    const lipY = surface(lip), postX = lip-4, footY = sim.groundY(lip+MAP_STEP)+3;
    const dark = tint('#594737'), middle = tint('#886340'), sun = tint('#b89463');
    function timber(x: number, y: number, ex: number, ey: number, thickness: number): void {
        p.setStroke(dark,thickness); p.beginPath(); p.moveTo(x,y); p.lineTo(ex,ey); p.stroke();
        p.setStroke(middle,thickness*.62); p.beginPath(); p.moveTo(x-.3,y); p.lineTo(ex-.3,ey); p.stroke();
        p.setStroke(sun,.8); p.beginPath(); p.moveTo(x-1,y+2); p.lineTo(ex-1,ey-1); p.stroke();
    }
    timber(lip-38,surface(lip-38)+5,postX,footY-9,5.2);
    timber(postX,lipY+3,postX+.6,footY,6.4);
    p.setStroke(tint('#c2ae81'),1.15); p.beginPath();
    for (const y of [lipY+6,lipY+8.6,footY-10,footY-7.9]) {
        p.moveTo(postX-3,y); p.lineTo(postX+2.7,y-1.2);
    }
    p.stroke();

    // A continuous supporting sill joins the boards. Fine cuts and exposed end
    // grain show their spacing without a separate heavy outline around each one.
    const thickness = 6.6;
    p.setFill(dark); p.beginPath(); p.moveTo(start,surface(start));
    for (let x=start+6; x<lip; x+=6) p.lineTo(x,surface(x));
    p.lineTo(lip,lipY); p.lineTo(lip,lipY+thickness+1);
    for (let x=lip-6; x>start; x-=6) p.lineTo(x,surface(x)+thickness);
    p.lineTo(start,surface(start)+2); p.closePath(); p.fill();

    const wood = ['#a78256','#b79463','#a98557','#bc9764'].map(tint);
    for (let x=start, i=0; x<lip; x+=13, i++) {
        const end = Math.min(x+12.4,lip), ya=surface(x), yb=surface(end);
        const d0 = Math.min(thickness,1.5+(x-start)*.29);
        p.setFill(wood[(i+Math.floor(ramp.x/13))%wood.length]); p.beginPath();
        p.moveTo(x,ya); p.lineTo(end,yb); p.lineTo(end,yb+thickness-1.1); p.lineTo(x,ya+d0-1.1);
        p.closePath(); p.fill();
    }
    p.setStroke(tint('#d4bb88'),.9); p.beginPath();
    for (let x=start+1.3; x<lip-3; x+=13) {
        const end = Math.min(lip-.5,x+9.3);
        p.moveTo(x,surface(x)+.65); p.lineTo(end,surface(end)+.65);
    }
    p.stroke();
    p.setStroke(tint('#856646'),.85); p.beginPath();
    for (let x=start+5, i=0; x<lip-7; x+=13,i++) {
        const y=surface(x), depth=i%3===0 ? 3.25 : 2.5;
        p.moveTo(x-1,y+depth); p.quadraticCurveTo(x+1.6,y+depth+.45,x+5,surface(x+5)+depth-.25);
    }
    p.stroke();

    // Worn ochre paint wraps the last board. Its upper rim follows the launch tangent.
    const angle=Math.atan2(lipY-surface(lip-10),10);
    p.save(); p.translate(lip,lipY); p.rotate(angle);
    p.setFill(tint('#cca456')); p.beginPath(); p.moveTo(-12,0); p.lineTo(.3,0); p.lineTo(.3,6.2); p.lineTo(-12,6.2); p.closePath(); p.fill();
    p.setFill(dark); p.beginPath();
    for (let i=0; i<2; i++) {
        const x=-11+i*5.4;
        p.moveTo(x,5.9); p.lineTo(x+3.1,.45); p.lineTo(x+5,.45); p.lineTo(x+2,5.9); p.closePath();
    }
    p.fill(); p.restore();

    // A small carved arrow at the approach lets the player recognise the ramp
    // even if the practice hint has already been learned.
    const marker = ramp.x+29;
    p.save(); p.translate(marker,sim.groundY(marker)+.7);
    timber(0,0,-1.1,-19,2.9);
    p.setFill(dark); p.beginPath(); p.moveTo(-10,-16.5); p.lineTo(2,-23); p.lineTo(1.2,-26);
    p.lineTo(11,-24.9); p.lineTo(7.2,-16.4); p.lineTo(5.2,-18.3); p.lineTo(-7.2,-12.3); p.closePath(); p.fill();
    p.setFill(tint('#d3ad63')); p.beginPath(); p.moveTo(-9,-16.4); p.lineTo(3.8,-22.7);
    p.lineTo(2.9,-24.9); p.lineTo(9.8,-24.1); p.lineTo(7.1,-18.1);
    p.lineTo(5.4,-19.6); p.lineTo(-7.2,-13.5); p.closePath(); p.fill();
    p.setStroke(tint('#f1db9b'),.8); p.beginPath(); p.moveTo(-7.5,-16.1); p.lineTo(4.8,-22.1); p.stroke();
    p.restore();
}
