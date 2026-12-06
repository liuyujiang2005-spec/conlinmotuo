import type { Art2D } from './art';
import { bridgeDeckY, type BridgeDeck } from './core';
import type { GameSim } from './sim';

type Tint = (color: string) => string;

function stroke(p: Art2D, color: string, width: number, x: number, y: number, endX: number, endY: number): void {
    p.setStroke(color, width);
    p.beginPath(); p.moveTo(x, y); p.lineTo(endX, endY); p.stroke();
}

function bridgeColors(tint: Tint) {
    return {
        shadow: tint('#454634'), bamboo: tint('#89784b'), light: tint('#c6aa6b'),
        joint: tint('#675739'), split: tint('#f2d399'), cord: tint('#a68c61'),
        far: tint('#797957'), top: tint('#bea775'), honey: tint('#ceb47f'),
    };
}
type BridgeColors = ReturnType<typeof bridgeColors>;

/** The culm tapers toward its free end. Broken ends expose the pale wall of the tube. */
function pole(p: Art2D, colors: BridgeColors, x: number, y: number, endX: number, endY: number, width: number): void {
    const dx = endX - x, dy = endY - y;
    const length = Math.hypot(dx, dy);
    if (length < 1) return;
    p.save(); p.translate(x, y); p.rotate(Math.atan2(dy, dx));
    const r = width / 2;
    p.setFill(colors.bamboo); p.beginPath(); p.moveTo(0, -r); p.lineTo(length, -r*.78);
    p.lineTo(length, r*.78); p.lineTo(0, r); p.closePath(); p.fill();
    stroke(p, colors.shadow, 1.1, 0, r-.7, length, r*.78-.6);
    stroke(p, colors.light, .85, 1, -r+.8, length-1, -r*.78+.7);
    p.setStroke(colors.joint, 1.5); p.beginPath();
    for (let at = 14; at < length - 2; at += 26) {
        const radius = r*(1-.22*at/length);
        p.moveTo(at-.6,-radius); p.quadraticCurveTo(at+1,0,at,radius);
    }
    p.stroke(); p.restore();
}

function lashing(p: Art2D, colors: BridgeColors, x: number, y: number, width: number): void {
    p.setStroke(colors.joint, 4.7); p.beginPath(); p.moveTo(x-width, y+1); p.lineTo(x+width, y-1); p.stroke();
    p.setStroke(colors.cord, 1.1); p.beginPath();
    for (const offset of [-1.65,.35,2.25]) {
        p.moveTo(x-width,y+offset+1); p.quadraticCurveTo(x-1.4,y+offset+.3,x+width,y+offset-1.25);
    }
    p.stroke();
}

function trestle(p: Art2D, colors: BridgeColors, sim: GameSim, deck: BridgeDeck, x: number): void {
    const surface = bridgeDeckY(deck,x), foot = sim.groundY(x-6);
    // Only the far bank has trestles. The rider on the lower road passes in front of them.
    stroke(p, colors.far, 4.5, x+8, surface+5, x+17, sim.groundY(x+17)-5);
    pole(p, colors, x-6, foot+1, x, surface+4, 6.3);
    pole(p, colors, x-1.2, surface+37, x-25, bridgeDeckY(deck,x-25)+7, 4.5);
    pole(p, colors, x-1.2, surface+37, x+27, bridgeDeckY(deck,x+27)+7, 4.5);
    lashing(p,colors,x-1.2,surface+35,3.6);
}

function deckArt(p: Art2D, sim: GameSim, deck: BridgeDeck, colors: BridgeColors, brokenLeft: boolean): void {
    const length = deck.endX-deck.x, slope = (deck.endY-deck.y)/length;
    // Keep a small cantilever at broken board ends and large open bays below the road.
    const pierInset = Math.min(44, length*.22);
    const span = length-2*pierInset, bays = Math.max(1,Math.ceil(span/174));
    // Offset the inner trestles to keep the leafy curtain visible against the open bay.
    const pierAt = (i: number) => pierInset + span*i/bays + Math.sin(Math.PI*i/bays)*Math.min(38,span*.11);
    for (let i=0;i<=bays;i++) trestle(p,colors,sim,deck,deck.x+pierAt(i));
    p.save(); p.translate(deck.x, deck.y); p.rotate(Math.atan(slope));
    const end = Math.hypot(length,deck.endY-deck.y);
    // A low handline on the far edge stops before the broken end so the gap reads at speed.
    const left = brokenLeft ? 24 : 12, right = end - (brokenLeft ? 12 : 24);
    const railBays = Math.max(1, Math.ceil((right-left)/122));
    p.setStroke(colors.far,2.7); p.beginPath();
    for (let i=0;i<=railBays;i++) {
        const x=left+(right-left)*i/railBays;
        p.moveTo(x,-3.4); p.lineTo(x-1,-20);
    }
    p.stroke();
    p.setStroke(colors.cord,1.55); p.beginPath(); p.moveTo(left-1,-18.2);
    for (let i=0;i<railBays;i++) {
        const x=left+(right-left)*i/railBays, next=left+(right-left)*(i+1)/railBays;
        p.quadraticCurveTo((x+next)/2,-10.6,next-1,-18.2);
    }
    p.stroke();

    // Parallel bamboo sills carry split slats. Wheel contact is exactly the luminous near rim.
    const bite = brokenLeft ? 5 : 0, cut = brokenLeft ? end : end-5;
    pole(p,colors,bite,6.8,cut,6.8,7);
    p.setFill(colors.top); p.beginPath();
    p.moveTo(0,0); p.lineTo(6,-4.5); p.lineTo(end-1,-4.5); p.lineTo(end,0);
    p.lineTo(end-.5,3.9); p.lineTo(0,3.9); p.closePath(); p.fill();
    p.setStroke(colors.joint,.9); p.beginPath();
    for (let x=9; x<end-2; x+=11) {
        p.moveTo(x+3.5,-3.7); p.lineTo(x,.3); p.lineTo(x,3.3);
    }
    p.stroke();
    stroke(p,colors.honey,.85,6,-3.8,end-2,-3.8);
    stroke(p,colors.split,1.25,1,.35,end-.9,.35);
    for (let i=0;i<=bays;i++) lashing(p,colors,pierAt(i)*end/length,6.4,4);

    // The peeled strips point down into the break; none can be mistaken for more roadway.
    p.save(); p.translate(brokenLeft ? 0 : end,0); p.scale(brokenLeft ? -1 : 1,1);
    p.setFill(colors.bamboo); p.beginPath(); p.moveTo(-17,6); p.lineTo(-10,7.2);
    p.lineTo(-1,18); p.lineTo(-6,16); p.lineTo(-9,13); p.lineTo(-7,22);
    p.lineTo(-13,15); p.closePath(); p.fill();
    p.setFill(colors.split); p.beginPath(); p.moveTo(-12.6,7); p.lineTo(-9.7,8.5);
    p.lineTo(-2.4,17.1); p.lineTo(-7.3,14); p.closePath();
    p.moveTo(-12.8,10.1); p.lineTo(-10.1,12); p.lineTo(-7.7,19.8); p.closePath(); p.fill();
    p.setFill(colors.light); p.beginPath(); p.moveTo(-11.5,3.4); p.lineTo(2.7,4.6);
    p.lineTo(-2.2,5.8); p.lineTo(1.4,9.2); p.lineTo(-9.4,7.4); p.closePath(); p.fill();
    p.setFill(colors.split); p.beginPath(); p.ellipse(-2.7,6.9,2.2,3.4,0); p.fill();
    p.setFill(colors.joint); p.beginPath(); p.ellipse(-2.7,7.1,1.2,2.1,0); p.fill();
    // A loose end curls from the final binding. Its irregular silhouette marks the torn side.
    for (const [color,width] of [[colors.shadow,2.8],[colors.cord,1.55]] as const) {
        p.setStroke(color,width); p.beginPath(); p.moveTo(-23,-18);
        p.quadraticCurveTo(-18,-12,-17,-3); p.quadraticCurveTo(-19,5,-16.5,9);
        p.quadraticCurveTo(-10,14,-14.3,21); p.quadraticCurveTo(-16.8,26,-12,28.4); p.stroke();
    }
    stroke(p,colors.light,.9,-12.3,27.4,-10.7,31.1);
    stroke(p,colors.light,.8,-12.3,27.4,-14,30.7);
    p.restore(); p.restore();
}

/** A strip of worn bamboo matting follows the existing rise up to the takeoff. */
function approachMat(p: Art2D, sim: GameSim, lip: number, colors: BridgeColors): void {
    const start=lip-59;
    p.setFill(colors.joint); p.beginPath(); p.moveTo(start,sim.groundY(start));
    for (let x=start+3; x<=lip; x+=3) p.lineTo(x,sim.groundY(x));
    p.lineTo(lip,sim.groundY(lip)); p.lineTo(lip-2,sim.groundY(lip-2)+5);
    for (let x=lip-5; x>start; x-=3) p.lineTo(x,sim.groundY(x)+4);
    p.closePath(); p.fill();
    p.setStroke(colors.honey,2.2); p.beginPath();
    for (let x=start+3; x<lip-1; x+=6.4) {
        const y=sim.groundY(x);
        p.moveTo(x,y+2.9); p.lineTo(x+2.7,sim.groundY(x+2.7)+.6);
    }
    p.stroke();
    stroke(p,colors.light,1.1,lip-5,sim.groundY(lip-5),lip,sim.groundY(lip));
}

/** Both displays paint the same one-way board positions as the simulation. */
export function drawBambooBridges(p: Art2D, sim: GameSim, left: number, right: number, tint: Tint): void {
    for (const bridge of sim.map.bridges ?? []) {
        if (bridge.decks[1].endX+16 < left || bridge.approachX-59 > right) continue;
        const colors=bridgeColors(tint);
        if (bridge.approachX >= left && bridge.approachX-59 <= right) approachMat(p,sim,bridge.approachX,colors);
        for (let i=0;i<bridge.decks.length;i++) {
            const deck=bridge.decks[i];
            if (deck.endX+16 >= left && deck.x-16 <= right) deckArt(p,sim,deck,colors,i===1);
        }
    }
}

/** Leaves and tendrils hang from the near sill at the height that actually catches a jump. */
export function drawBridgeVines(p: Art2D, x: number, top: number, bottom: number, time: number, tint: Tint): void {
    const length = bottom-top;
    if (length <= 0) return;
    const shadow=tint('#374c31'), green=tint('#749245'), sunlight=tint('#bcbd6c');
    function leaf(baseX: number, baseY: number, reach: number, drop: number): void {
        p.setFill(green); p.setStroke(shadow,.9); p.beginPath(); p.moveTo(baseX,baseY);
        p.quadraticCurveTo(baseX+reach*.63,baseY-2,baseX+reach,baseY+drop);
        p.quadraticCurveTo(baseX+reach*.29,baseY+drop+2,baseX,baseY);
        p.closePath(); p.fill(); p.stroke();
        stroke(p,sunlight,.8,baseX+.5,baseY+.6,baseX+reach*.73,baseY+drop*.65);
    }
    for (let i=-2;i<=2;i++) {
        const root=x+i*8, end=top+length*(1-.14*Math.abs(i));
        const sway=Math.sin(time*1.65+i*.7)*Math.min(3.2,length*.075);
        const bend=i%2===0 ? -5 : 5, mid=(top+end)*.5;
        p.setStroke(shadow,2.1); p.beginPath(); p.moveTo(root,top);
        p.quadraticCurveTo(root+bend,mid-5,root+1,mid+2);
        p.quadraticCurveTo(root-bend*.5+sway,end-5,root+sway,end); p.stroke();
        leaf(root+bend*.37,top+(end-top)*.27,bend*1.9,-2+i*.5);
        leaf(root+1,mid+1,-bend*2,5.6);
        if (i%2===0) leaf(root-bend*.21+sway*.6,end-9,bend*1.25,4.6);
    }
}
