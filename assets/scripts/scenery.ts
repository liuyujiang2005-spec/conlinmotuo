// Decorative layers shared by the browser and Cocos. Layout samples world position
// without consuming the random generator used to build the course.
import type { Art2D } from './art';
import type { PartPainter } from './rig';
import type { GameSim } from './sim';
import { VINE_CLEARANCE, zoneAt, type ZoneId } from './core';
import { GAP_WIDTH_PX, PX_PER_METER } from './config';
import { START_X } from './sim';

function noise(slot: number): number {
    const n = Math.sin(slot * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
}

/** Wind skims the edges of the view. Its position follows the road distance,
 * so braking, pausing, and resuming never shuffle the strokes across the rider. */
const winds = Array.from({ length: 12 }, (_, i) => ({
    lane: i % 2 === 0 ? .07 + noise(i + 12) * .15 : .88 + noise(i + 12) * .1,
    phase: noise(i + 82), rate: 1.6 + noise(i + 23) * 1.12, size: .7 + noise(i) * .52,
}));
export function drawTrailWind(a: Art2D, width: number, height: number, scroll: number, speed: number, boostT: number): void {
    const steady = Math.max(0, Math.min(1, (speed - 560) / 300));
    const burst = Math.min(1, Math.max(0, boostT / .9));
    const amount = Math.max(steady, burst);
    if (amount <= 0) return;
    const period = width + 160;
    a.setFill(`rgba(242,241,219,${(.04 + steady * .08 + burst * .09).toFixed(3)})`);
    a.beginPath();
    for (let i = 0; i < winds.length; i++) {
        const stroke = winds[i], appear = Math.min(1, (3 + steady * 5 + burst * 4 - i) * amount);
        if (appear <= 0) break;
        const travel = scroll * stroke.rate + stroke.phase * period;
        const x = width + 60 - ((travel % period + period) % period), y = height * stroke.lane;
        const len = (15 + steady * 24 + burst * 23) * stroke.size * appear;
        a.moveTo(x, y); a.lineTo(x + len, y + .11 * len);
        a.lineTo(x + len * .79, y + .087 * len + 1.2 * appear); a.closePath();
    }
    a.fill();
}

/** Small pools of fireflies hover above the bank. Drawing them behind the
 * road and the actors lets a passing tyre or a tall ledge occlude the glow. */
export function drawTrailFireflies(a: Art2D, left: number, right: number, scroll: number, cameraY: number,
    groundY: (x: number) => number, isGap: (x: number) => boolean, time: number, night: number, still: boolean): void {
    if (night < .03) return;
    const spacing = 184;
    for (let cell = Math.floor((left - 70) / spacing); cell <= Math.floor((right + 70) / spacing); cell++) {
        const base = cell * spacing + noise(cell + 47) * 86;
        const zone = zoneAt((base - START_X) / PX_PER_METER).zone.id;
        const wet = zone === 'river' || zone === 'terraces';
        if (noise(cell + 87) > (wet ? .86 : .50)) continue;
        const phase = noise(cell + 23) * Math.PI * 2;
        for (let j = 0; j < (wet ? 3 : 2); j++) {
            const seed = cell * 7 + j, drift = still ? 0 : time;
            const wx = base + noise(seed + 17) * 46 + Math.sin(drift * .67 + phase + j) * 9;
            if (wx < left || wx > right || isGap(wx)) continue;
            const x = wx - scroll, y = groundY(wx) - cameraY - 15 - noise(seed + 11) * 61
                + Math.sin(drift * .94 + phase + j * 2) * 4;
            const pulse = .5 + .5 * Math.sin(drift * (1.21 + .24 * noise(seed)) + phase + j * 1.83);
            const glow = night * (.12 + .68 * pulse * pulse);
            a.setFill(`rgba(224,214,107,${(glow * .15).toFixed(3)})`);
            a.beginPath(); a.ellipse(x, y, 4, 3.7, 0); a.fill();
            a.setFill(`rgba(233,229,144,${glow.toFixed(3)})`);
            a.beginPath(); a.ellipse(x, y, 1.4, 1.2, 0); a.fill();
        }
    }
}

/** The warning stands on the far verge, so the rider can pass in front of it. */
export function drawCliffWarning(p: PartPainter, x: number, roadY: number): void {
    p.save(); p.translate(x,roadY-3);
    if (p.has('prop-cliff-warning')) p.part('prop-cliff-warning');
    else {
        const a = p.vec;
        a.setStroke('#796644',3); a.beginPath(); a.moveTo(0,0); a.lineTo(-1,-35); a.stroke();
        a.setFill('#f1c56a'); a.setStroke('#554b35',1.5); a.beginPath();
        a.moveTo(-2,-45); a.lineTo(12,-23); a.lineTo(-13,-21); a.closePath(); a.fill(); a.stroke();
        a.setStroke('#423d2f',2.4); a.beginPath(); a.moveTo(-2,-37); a.lineTo(-1,-31); a.stroke();
        a.setFill('#423d2f'); a.beginPath(); a.ellipse(-1,-27.7,1.2,1.2,0); a.fill();
    }
    p.restore();
}

/** Footprints are narrower than a ravine. Keep the portion on its bank. */
export function bankFootprint(gaps: readonly number[], center: number, half: number): { x: number; half: number } {
    let left = center-half, right = center+half;
    for (const lip of gaps) {
        const bank = lip+GAP_WIDTH_PX;
        if (bank <= left || lip >= right) continue;
        if (left < lip) right = lip;
        else left = Math.max(left,bank);
        if (left >= right) return {x:center,half:0};
    }
    return {x:(left+right)*.5,half:(right-left)*.5};
}

export function drawContactShade(p: PartPainter, x: number, y: number, grade: number, width: number, height: number, opacity: number): void {
    if (opacity < .015 || width < 1) return;
    p.save(); p.translate(x,y); p.rotate(grade);
    p.scale(width/Math.cos(grade)/32,height/5); p.fade?.(opacity);
    if (p.has('fx-contact')) p.part('fx-contact');
    else {
        const a = p.vec; a.setFill('rgba(47,40,30,.45)'); a.beginPath(); a.ellipse(0,0,29,4,0); a.fill();
    }
    p.restore();
}

export function drawWaysideShade(p: PartPainter, s: GameSim, wx: number, scroll: number, cameraY: number,
    half: number, depth: number, opacity: number): void {
    const support = bankFootprint(s.map.gaps,wx,half);
    if (support.half < 1) return;
    const x = support.x;
    drawContactShade(p,x-scroll,s.groundY(x)-cameraY+1.2,Math.atan(s.groundSlope(x)),support.half,depth,opacity*support.half/half);
}

/** Find enough solid ground for all of a sign's feet. Labels continue to
 * refer to the same distance when a post has to stand on one of the banks. */
export function waysideFoot(gaps: readonly number[], x: number, halfWidth: number): number {
    for (const lip of gaps) {
        const left = lip - halfWidth, right = lip + GAP_WIDTH_PX + halfWidth;
        if (x > left && x < right) return x-left <= right-x ? left : right;
    }
    return x;
}

export function drawZoneGate(p: PartPainter, x: number, y: number, leftFoot: number, rightFoot: number): void {
    if (!p.has('prop-zone-crosspiece') && p.has('prop-zone-sign')) {
        p.save(); p.translate(x,y); p.part('prop-zone-sign'); p.restore(); return;
    }
    const a = p.vec, top = y-85;
    function post(cx: number, floor: number): void {
        a.beginPath(); a.moveTo(cx-2.6,top); a.lineTo(cx+2.7,top); a.lineTo(cx+2.4,floor+.6);
        a.quadraticCurveTo(cx,floor+1.3,cx-3,floor-.25); a.closePath();
        a.setFill('#906d45'); a.fill(); a.setStroke('#4e4936',1.25); a.stroke();
        line(a,'#c3a16b',.95,[[cx-1.3,top+9],[cx-1.55,floor-2]]);
        line(a,'#6e6243',.8,[[cx-2.7,floor-15],[cx+2.25,floor-15.7]]);
    }
    post(x-36,leftFoot); post(x+36,rightFoot);
    if (p.has('prop-zone-crosspiece')) {
        p.save(); p.translate(x,y); p.part('prop-zone-crosspiece'); p.restore();
    } else {
        a.beginPath(); a.moveTo(x-44,y-89); a.lineTo(x+44,y-89); a.lineTo(x+44,y-64);
        a.lineTo(x-44,y-64); a.closePath(); a.setFill('#dbb27e'); a.fill(); a.setStroke('#694e36',1.5); a.stroke();
    }
}

/** The mast can lean over a cliff while its pennant still marks the record's
 * exact distance. The wind moves the free end and leaves the lashings fixed. */
export function drawRecordPennant(a: Art2D, footX: number, footY: number, x: number, ground: number, time: number): void {
    const top = ground-91, bow = (x-footX)*.08;
    function mast(dx: number, color: string, width: number): void {
        a.beginPath(); a.moveTo(footX+dx,footY+.5);
        a.quadraticCurveTo((footX+x)*.5+bow+dx,(footY+top)*.5,x+dx,top-3);
        a.setStroke(color,width); a.stroke();
    }
    mast(0,'#564b35',4.6); mast(-.5,'#bb9f65',2);
    const lift = Math.sin(time*4.2)*2.1, tip = Math.sin(time*4.2-.78)*3;
    a.beginPath(); a.moveTo(x+1,top+2); a.quadraticCurveTo(x+17,top+1,x+30,top+3+lift*.42);
    a.quadraticCurveTo(x+39,top+5+lift,x+53,top+2+tip);
    a.lineTo(x+45,top+13+tip*.72); a.lineTo(x+51,top+22+tip);
    a.quadraticCurveTo(x+35,top+25+lift,x+24,top+22); a.quadraticCurveTo(x+10,top+20,x+1,top+23);
    a.closePath(); a.setFill('#edc478'); a.fill(); a.setStroke('#7c5d39',1.2); a.stroke();
    line(a,'#ac733f',1.3,[[x+38,top+6+lift],[x+36,top+12+lift],[x+38,top+19+lift]]);
    line(a,'#f8e1a4',1,[[x+3,top+4],[x+16,top+3.6],[x+28,top+5+lift*.3]]);
    for (const offset of [3.5,21]) line(a,'#dfd1a7',1.1,[[x-2,top+offset],[x+2.1,top+offset-1.0]]);
}

function vistaLayout(scroll: number, height: number): { h: number; w: number; offset: number } {
    const h = height + 72, w = 3 * h;
    return { h, w, offset: scroll * .047 + w * .18 };
}

/** Pan the distant layers more slowly than roadside vegetation. Mirrored tiles
 * meet at the same pixels; adjacent biomes dissolve over the last 12% of a zone. */
type PanoramaStamp = (part: string, x: number, y: number, sx: number, sy: number, alpha: number) => void;

interface ValleySite {
    part: string;
    /** Foot of the painting in the 920 × 307 panorama reference. */
    x: number; y: number; size: number; opacity: number;
}
const valleySites: Record<string, ValleySite> = {
    'vista-jungle': { part: 'forest-fig', x: 493, y: 250, size: 1.30, opacity: .88 },
    'vista-bamboo': { part: 'bamboo-walk', x: 716, y: 262, size: 1.30, opacity: .86 },
    'vista-terraces': { part: 'field-granary', x: 333, y: 226, size: .91, opacity: .89 },
    'vista-river': { part: 'river-skiff', x: 735, y: 252, size: 1.08, opacity: .85 },
};

type ValleyTile = (part: string, x: number, y: number, sx: number, sy: number,
    opacity: number, cover: number) => void;

function visitValleyTiles(scroll: number, width: number, height: number,
    has: (part: string) => boolean, paint: ValleyTile, overlay?: ValleyTile): boolean {
    const current = zoneAt((scroll + width / 2 - START_X) / PX_PER_METER);
    const part = 'vista-' + current.zone.id;
    if (!has(part)) return false;
    const { h, w, offset } = vistaLayout(scroll, height);
    const first = Math.floor((offset - 30) / w);
    let next = '', blend = 0;
    if (current.t > .88) {
        next = 'vista-' + zoneAt(current.startM+current.zone.lengthM+1).zone.id;
        const t = (current.t-.88)/.12;
        if (has(next)) blend = t*t*(3-2*t);
    }
    for (let i = first; i*w-offset < width+30; i++) {
        const mirror = Math.abs(i%2) === 1, bleed = .95;
        const x = i*w-offset+(mirror ? w+bleed : -bleed);
        const sx = (mirror ? -1 : 1)*(w+2*bleed)/1728;
        paint(part,x,-56,sx,h/576,1,1-blend);
        if (blend > 0) paint(next,x,-56,sx,h/576,blend,blend);
        if (overlay) {
            overlay(part,x,-56,sx,h/576,1,1-blend);
            if (blend > 0) overlay(next,x,-56,sx,h/576,blend,blend);
        }
    }
    return true;
}

/** Anchor the near bank to its own hillside and apply a little extra parallax.
 * Using the same transform for the painting and its highlights keeps the lamps
 * in the windows, even where a mirrored tile enters a narrow viewport. */
function visitValleySite(site: ValleySite, x: number, y: number, sx: number, sy: number,
    opacity: number, width: number, stamp: PanoramaStamp): void {
    const center = valleySiteCenter(site,x,sx,width), half = Math.abs(sx)*120*site.size;
    if (center+half < -2 || center-half > width+2) return;
    stamp(site.part,center,y+sy*(576/307)*site.y,sx*site.size,sy*site.size,opacity);
}

function valleySiteCenter(site: ValleySite, x: number, sx: number, width: number): number {
    const bank = x + sx*(1728/920)*site.x;
    return bank + Math.max(-.6, Math.min(.6, (bank-width*.5)/width)) * 74;
}

export function paintValleyPanorama(
    scroll: number, width: number, height: number, has: (part: string) => boolean,
    stamp: PanoramaStamp, water?: PanoramaStamp,
): boolean {
    return visitValleyTiles(scroll,width,height,has,(name,x,y,sx,sy,opacity) => {
        stamp(name,x,y,sx,sy,opacity);
        const site = valleySites[name];
        if (site && has(site.part)) {
            visitValleySite(site,x,y,sx,sy,site.opacity*opacity,width,stamp);
        }
    },water && ((name,x,y,sx,sy,_opacity,cover) => {
        if (cover > .015 && (name === 'vista-river' || name === 'vista-terraces'))
            water(name,x,y,sx,sy,cover);
    }));
}

// The shrine steps and windows correspond to the 920 × 307 reference paintings.
const valleyWindows: Record<string, number[][]> = {
    'vista-temple': [[661,176,1.4],[698,175,1.25],[779,176,2.0]],
    'vista-river': [[235,153,.9],[245,151,1],[261,153,.85]],
    'vista-terraces': [[146,162,1.0]],
};

function valleyLamp(a: Art2D, x: number, y: number, r: number, light: number): void {
    if (light < .03) return;
    a.setFill('rgba(255,178,78,'+(.14*light).toFixed(3)+')');
    a.beginPath(); a.ellipse(x,y,r*2.5,r*2.2,0); a.fill();
    a.setFill('rgba(255,212,135,'+(.85*light).toFixed(3)+')');
    a.beginPath(); a.ellipse(x,y,r*.77,r,0); a.fill();
}

export function drawValleyDetails(a: Art2D, scroll: number, width: number, height: number,
    has: (part: string) => boolean, night: number, time: number, reducedMotion: boolean): void {
    if (night < .1 && reducedMotion) return;
    const lamp = Math.max(0,(night-.10)/.90);
    visitValleyTiles(scroll,width,height,has,(name,x,y,sx,sy,_opacity,cover) => {
        if (cover < .015) return;
        if (lamp > 0) {
            if (name === 'vista-river' || name === 'vista-terraces')
                drawMoonOnWater(a,name,x,y,sx,sy,width,lamp*cover,reducedMotion ? 0 : time);
            for (const [cx,cy,r] of valleyWindows[name] || []) {
                const px = x+sx*1728/920*cx;
                if (px < -9 || px > width+9) continue;
                valleyLamp(a,px,y+sy*576/307*cy,r*sy*576/307,lamp*cover);
            }
        }
        const site = valleySites[name];
        if (!site || !has(site.part) || (site.part !== 'forest-fig' && site.part !== 'field-granary')) return;
        if ((site.part === 'forest-fig' && reducedMotion) || (site.part === 'field-granary' && lamp === 0)) return;
        visitValleySite(site,x,y,sx,sy,cover,width,(part,cx,cy,scaleX,scaleY,alpha) => {
            a.save(); a.translate(cx,cy); a.scale(scaleX,scaleY);
            if (part === 'field-granary') {
                valleyLamp(a,-43,-49,1.5,lamp*alpha);
            } else {
                // White brushstrokes descend inside the two existing waterfall veils.
                a.setStroke('rgba(225,237,221,'+(.59*alpha*(1-night*.75)).toFixed(3)+')',.7);
                a.beginPath();
                for (let j=0; j<8; j++) {
                    const phase = (time*(.75+j%3*.08)+j*.357)%1;
                    const low = j>=5, start = low ? -54 : -63, drop = low ? 21 : 31;
                    const px = (low ? 32+(j-5)*2 : 3+j*2.05)+phase*(low ? 4.5 : 6.8);
                    const py = start+phase*drop, h = Math.sin(Math.PI*phase)*4;
                    a.moveTo(px,py); a.quadraticCurveTo(px+.48,py+h*.47,px+.6,py+h);
                }
                a.stroke();
            }
            a.restore();
        });
    });
}

// Positions follow the whitewater and flooded plots in the 920 × 307 reference crops.
const cascades = [[315,248,13,9], [381,243,53,12], [503,215,71,8], [746,258,22,6]];
const riverRipples = [[400,262,28], [552,226,23], [631,244,26], [726,274,33], [626,290,38]];
const paddyRipples = [[91,281,16], [185,270,12], [317,257,14], [453,233,8], [650,271,12], [709,260,10], [825,291,16]];

// A small patch of reflected moonlight stays inside each flooded plot. As
// the shoreline pans, the reflection grows on the side facing the moon.
function drawMoonOnWater(a: Art2D, part: string, x: number, y: number, sx: number, sy: number,
    width: number, light: number, time: number): void {
    const river = part === 'vista-river', water = river ? riverRipples : paddyRipples;
    const scaleX = sx*1728/920, scaleY = sy*576/307;
    for (const [cx,cy,length] of water) {
        const px = x+cx*scaleX, distance = Math.abs(px-width*.23)/(width*.48);
        if (distance >= 1 || px < -12) continue;
        const strength = light*(1-distance)*(1-distance);
        const wave = .72+.28*Math.sin(time*(river ? 1.52 : 1.08)+cx*.37);
        const half = length*Math.abs(scaleX)*wave*(river ? .49 : .57);
        const py = y+cy*scaleY;
        a.setFill('rgba(197,213,210,'+(.65*strength).toFixed(3)+')');
        a.beginPath(); a.moveTo(px-half,py);
        a.quadraticCurveTo(px-half*.17,py-scaleY*.63,px+half,py+scaleY*.1);
        a.quadraticCurveTo(px+half*.16,py+scaleY*.7,px-half,py); a.fill();
        a.beginPath(); a.moveTo(px-half*.4,py+scaleY*2.7);
        a.quadraticCurveTo(px+half*.2,py+scaleY*2.95,px+half*.48,py+scaleY*2.48);
        a.quadraticCurveTo(px,py+scaleY*3.67,px-half*.4,py+scaleY*2.7); a.fill();
    }
}

/** Water moves inside its painted banks, including when the vista is mirrored. */
export function drawValleyWater(a: Art2D, part: string, x: number, y: number, sx: number, sy: number,
    opacity: number, time: number, width: number): void {
    const river = part === 'vista-river', scaleX = sx*1728/920, scaleY = sy*576/307;
    const visible = (left: number, right: number): boolean => {
        const x0 = x+left*scaleX, x1 = x+right*scaleX;
        return Math.max(x0,x1) >= -4 && Math.min(x0,x1) <= width+4;
    };
    a.save(); a.translate(x,y); a.scale(scaleX,scaleY);
    if (river) {
        a.beginPath(); a.setStroke('rgba(243,249,230,'+(.62*opacity).toFixed(3)+')',.76);
        for (const [left,top,span,drop] of cascades) {
            if (!visible(left-2,left+span+4)) continue;
            for (let j=0; j<5; j++) {
                const cx = left+(j+.35)*span/5, phase = (time*.83 + left*.037 + j*.36)%1;
                const pulse = Math.sin(Math.PI*phase), cy = top+phase*(drop-2);
                const lean = phase*2.4, h = pulse*pulse*(1.5+drop*.23);
                a.moveTo(cx+lean,cy); a.quadraticCurveTo(cx+lean+1.2,cy+h*.45,cx+lean+1.45,cy+h);
            }
        }
        a.stroke();
    }
    const eddies = river ? riverRipples : paddyRipples;
    a.beginPath(); a.setStroke(river ? 'rgba(239,244,218,'+(.49*opacity).toFixed(3)+')'
        : 'rgba(244,232,185,'+(.57*opacity).toFixed(3)+')',river ? .76 : .67);
    for (const [cx,cy,span] of eddies) {
        if (!visible(cx-span,cx+span)) continue;
        const phase = (time*(river ? .42 : .26) + cx*.071)%1;
        const radius = span*(.17+.65*phase), softness = Math.sin(Math.PI*phase);
        const wx = cx+(river ? phase*5 : 0), wy = cy+phase*1.45;
        // Taper the reflected brushstroke to a point as each wave arrives and recedes.
        const chord = radius*softness;
        a.moveTo(wx-chord,wy);
        a.quadraticCurveTo(wx-.08*chord,wy+1.25*softness,wx+chord*.87,wy+.23);
        const echo = chord*Math.max(0,softness-.22)*.56;
        if (echo>.1) {
            a.moveTo(wx-echo,wy+1.55); a.quadraticCurveTo(wx,wy+1.55+.43*softness,wx+echo*.9,wy+1.55);
        }
    }
    a.stroke(); a.restore();
}

/** A transparent wash preserves the brushwork across the day/night cycle. */
export function lightValley(p: Art2D, width: number, height: number, dusk: number, night: number, time: number): void {
    const wash = (color: string) => {
        p.setFill(color); p.beginPath(); p.moveTo(-30, -30); p.lineTo(width + 30, -30);
        p.lineTo(width + 30, height + 30); p.lineTo(-30, height + 30); p.closePath(); p.fill();
    };
    if (dusk > 0) wash(`rgba(245,146,91,${0.30 * dusk})`);
    if (night <= 0) return;
    wash(`rgba(16,30,66,${0.78 * night})`);
    for (let i = 0; i < 26; i++) {
        const x = noise(i + 83) * width, y = 6 + noise(i + 5) * height * 0.14;
        const twinkle = 0.46 + 0.25 * Math.sin(time * 1.4 + i);
        p.setFill(`rgba(245,244,221,${night * twinkle})`);
        p.beginPath(); p.ellipse(x, y, 1, 1, 0); p.fill();
    }
    const x = width * 0.23, y = height * 0.103;
    p.setFill(`rgba(248,239,201,${night * 0.9})`); p.beginPath(); p.moveTo(x + 5, y - 11);
    p.quadraticCurveTo(x - 5, y - 1, x + 8, y + 9); p.quadraticCurveTo(x - 4, y + 15, x - 9, y + 4);
    p.quadraticCurveTo(x - 13, y - 7, x + 5, y - 11); p.closePath(); p.fill();
}

/** A long bill, retracted neck and trailing legs keep the egret legible even
 * when its wings are edge-on. The pose opens continuously from a wading bird. */
function paintEgret(p: Art2D, x: number, y: number, size: number, flight: number, wing: number, opacity: number): void {
    p.save(); p.translate(x, y); p.scale(-size, size);
    const ink = (color: string) => 'rgba(' + color + ',' + opacity + ')';
    const legX = -2.5 - flight * 10, legY = 7.4 - flight * 5.8;
    p.setStroke(ink('100,105,87'), .72); p.beginPath();
    p.moveTo(-1.5, 1); p.lineTo(legX + 1.3, legY * .55); p.lineTo(legX, legY);
    p.moveTo(-.2, 1.2); p.lineTo(legX + 3.5, legY * .52); p.lineTo(legX + 2, legY + .7); p.stroke();
    const tip = -1.65 - flight * (1.6 + wing * 12.1);
    if (flight > .025) {
        p.setFill(ink('143,163,157')); p.beginPath(); p.moveTo(.2, -.5);
        p.quadraticCurveTo(1.8, tip * .58 - 1.2, -.5, tip * .76 - .8);
        p.quadraticCurveTo(-3.6, tip * .92 - 1.5, -6.3, tip * .86 - 1.3);
        p.quadraticCurveTo(-3.4, tip * .53 + .5, -2.8, tip * .42 + 1.7);
        p.quadraticCurveTo(-2.3, .7, .2, -.5); p.closePath(); p.fill();
    }
    const headY = -7.9 + 4.6 * flight, headX = 4.6 + 2.3 * flight;
    p.setFill(ink('234,232,211')); p.beginPath(); p.moveTo(-7.4, 1.1);
    p.quadraticCurveTo(-4.5, -1.7, -.9, -2.0);
    p.quadraticCurveTo(2.7, -2.1, 3.4, headY + 4);
    p.quadraticCurveTo(4.9, headY + 1.8, headX - .8, headY + .7);
    p.quadraticCurveTo(headX - .4, headY - 1.5, headX + 1.6, headY - .9);
    p.lineTo(headX + 2.5, headY + .2); p.lineTo(headX + .7, headY + 1.1);
    p.quadraticCurveTo(headX + 1.4, headY + 3.4, 4.0, headY + 4.7);
    p.quadraticCurveTo(4.3, 2.4, -.6, 2.6); p.quadraticCurveTo(-4.1, 2.6, -7.4, 1.1); p.closePath(); p.fill();
    p.setFill(ink('130,116,76')); p.beginPath(); p.moveTo(headX + 1.8, headY - .4);
    p.lineTo(headX + 7.1, headY + .2); p.lineTo(headX + 1.8, headY + .6); p.closePath(); p.fill();
    p.setFill(ink('211,218,205')); p.beginPath(); p.moveTo(1.2, -.7);
    p.quadraticCurveTo(-1.4, tip * .43 - 1.5, -4.4, tip * .86);
    const end = -7.8 - flight * (3.6 + 1.4 * wing);
    p.quadraticCurveTo(-7, tip - 1.4, end, tip - .65);
    p.lineTo(end + 2.8, tip + .7); p.lineTo(end + 1.7, tip + .95);
    p.quadraticCurveTo(-6.0, tip + 2.8, -4.1, tip + 3);
    p.quadraticCurveTo(-1.2, 1.7, 1.2, -.7); p.closePath(); p.fill(); p.restore();
}

// A swift seen obliquely from the valley floor: a short bill, long swept
// primaries and a fork in the tail survive even at eight pixels across.
function swiftOutline(p: Art2D, x: number, y: number, size: number, wing: number, bank: number): void {
    const tip = -2.8 + 4.8*wing;
    const far = tip*.8-1.0-bank*1.7, near = tip+2.1+bank*2.5;
    p.moveTo(x-5.9*size,y+.4*size);
    p.quadraticCurveTo(x-4.5*size,y-1.2*size,x-2.3*size,y-.9*size);
    p.quadraticCurveTo(x-.3*size,y+far*.55*size,x+4.4*size,y+far*size);
    p.quadraticCurveTo(x+2.3*size,y+(far*.45+.5)*size,x+1.1*size,y-.4*size);
    p.lineTo(x+6.7*size,y-1.05*size); p.lineTo(x+4.8*size,y+.5*size); p.lineTo(x+6.6*size,y+1.7*size);
    p.lineTo(x+.6*size,y+1.2*size);
    p.quadraticCurveTo(x+1.6*size,y+(near*.60+1.1)*size,x+3.6*size,y+(near+1.2)*size);
    p.quadraticCurveTo(x-.6*size,y+(near*.72+1.6)*size,x-2.9*size,y+.8*size);
    p.quadraticCurveTo(x-4.4*size,y+1.2*size,x-5.9*size,y+.4*size); p.closePath();
}

/** The shallow-water coordinates are sampled from the two vista paintings,
 * so the birds rise from the same paddy or riverbank as the panorama scrolls. */
export function drawValleyBirds(p: Art2D, scroll: number, width: number, height: number,
    time: number, night: number, reducedMotion: boolean, paintedValley = true): void {
    const region = zoneAt((scroll + width / 2 - START_X) / PX_PER_METER);
    const wetland = paintedValley && (region.zone.id === 'terraces' || region.zone.id === 'river');
    let highFlock = wetland ? 0 : 1;
    if (paintedValley && region.t > .88) {
        const next = zoneAt(region.startM + region.zone.lengthM + 1).zone.id;
        const target = next === 'terraces' || next === 'river' ? 0 : 1;
        const u = (region.t - .88) / .12;
        highFlock += (target - highFlock) * u * u * (3 - 2 * u);
    }
    const flocks = highFlock < .01 ? 1 : 2;
    const daylight = Math.max(0,1-night/.68);
    if (daylight > .02) {
        for (let f=0; f<flocks; f++) {
            const opacity = f ? highFlock : 1;
            if (opacity < .02) continue;
            const period = 14+f*5;
            // Reduced motion keeps a gliding pose and ties the flock to the far valley.
            const t = reducedMotion ? scroll*.00065 : time;
            const phase = ((t+f*7)%period+period)%period/period;
            const bx = width+80-phase*(width+260);
            const by = 68+f*48+Math.sin(t*.38+f)*8;
            p.setFill('rgba(62,78,73,'+(.68*daylight*opacity).toFixed(3)+')'); p.beginPath();
            for (let k=0; k<(f ? 3 : 5); k++) {
                const offset = k*23+8*Math.sin(k*3.5+f);
                const x = bx+offset, y = by+Math.abs(k-1.7)*7.4+3.1*Math.sin(t*.62+k*1.9);
                if (x < -12 || x > width+12) continue;
                const beat = t*(7.6+.31*k)+k*1.8;
                const burst = Math.max(0,Math.sin(t*1.6+k*1.1));
                const wing = reducedMotion ? -.19 : -.20+.87*Math.sin(beat)*burst;
                const bank = .39*Math.sin(t*.73+k*1.7);
                swiftOutline(p,x,y,.78+.13*(k%3),wing,bank);
            }
            p.fill();
        }
    }
    if (!wetland || night >= .57 || reducedMotion) return;
    const veil = Math.max(0, 1 - night / .57) * Math.min(1, region.t / .035, (1 - region.t) / .10);
    if (veil <= .03) return;
    const { h, w, offset } = vistaLayout(scroll, height);
    const terraces = region.zone.id === 'terraces';
    const first = Math.floor((offset - 35) / w), last = Math.floor((offset + width + 35) / w);
    for (let i = first; i <= last; i++) {
        const flipped = Math.abs(i % 2) === 1;
        const u = terraces ? .245 : .658;
        const shore = i * w - offset + (flipped ? 1 - u : u) * w;
        if (shore < -25 || shore > width + 35) continue;
        const bank = -56 + (terraces ? .683 : .696) * h;
        for (let k = 0; k < 2; k++) {
            const start = shore + k * 24, drive = Math.max(0, width * .80 - start - k * 14);
            const flight = Math.min(1, drive / 44), climb = (1 - Math.exp(-drive / 174)) * (110 - k * 16);
            const wing = Math.sin(time * (k ? 6.75 : 7.15) + i * 1.6 + k * 2.4);
            const x = start - drive * (.43 + .04 * k), size = k ? .88 : 1.08;
            if (x < -24 || x > width + 24) continue;
            const y = bank - k * 7 - 7.4 * size - climb + flight * wing * 1.15;
            paintEgret(p, x, y, size, flight, wing, veil * (k ? .81 : .92));
        }
    }
}

const wayside: Record<ZoneId, string[]> = {
    jungle: ['bg-tree-a', 'bg-banyan', 'bg-bush', 'bg-palm', 'bg-tree-b'],
    bamboo: ['bg-bamboo', 'bg-tree-b', 'bg-bush', 'bg-bamboo'],
    terraces: ['bg-rice', 'bg-bush', 'bg-rice', 'bg-reeds', 'bg-tree-b'],
    temple: ['bg-bush', 'bg-tree-b', 'bg-banyan', 'bg-bush'],
    river: ['bg-reeds', 'bg-bush', 'bg-palm', 'bg-reeds'],
};

/** Groves occupy some stretches of the verge; clearings expose the valley beyond. */
export function waysidePlant(zone: ZoneId, slot: number, mapSeed: number): string | null {
    slot += mapSeed % 251;
    // The panorama carries the distant waterfall and valley. Only landmarks
    // with a physical footing at the verge belong in this near layer.
    if (slot % 29 === 8) {
        const near: Record<ZoneId, string> = { jungle: 'bg-banyan', bamboo: 'bg-bamboo',
            terraces: 'bg-hut', temple: 'bg-ruin-wall', river: 'bg-reeds' };
        return near[zone];
    }
    if (zone === 'temple' && slot%17 === 3+Math.floor(noise(Math.floor(slot/17)+31)*7)) return 'bg-ruin-pillar';
    const canopy = 0.5 + 0.5 * Math.cos(slot * 0.32 + 1.2 * Math.sin(slot * 0.075));
    if (noise(slot + 11) < 0.27 + 0.53 * canopy) return null;
    const plants = wayside[zone];
    const name = plants[Math.floor(noise(slot + 3) * plants.length)];
    if (zone === 'jungle' && name === 'bg-palm' && slot % 3 !== 0) return 'bg-tree-a';
    return name;
}

// Dark wood and carved red brick need more reflected skylight than pale granite.
const shadeByMaterial: Record<string, number> = {
    'ob-vine': .15, 'ob-log': .39, 'ob-block': .27, 'ob-rock-big': .65,
};
export function obstacleNightShade(part: string): number { return shadeByMaterial[part] ?? 1; }

const foundation: Record<string, number> = { 'bg-hut': 28, 'bg-ruin-wall': 36, 'bg-ruin-pillar': 17 };

/** Buildings stand on the lower of their two feet. On a hillside the near cut
 * naturally masks the uphill side. A masonry base cannot hang over a ravine. */
export function waysideBase(s: GameSim, name: string, x: number, scale: number): number | null {
    const half = (foundation[name] ?? 0) * scale;
    if (!half) return s.groundY(x) + 10;
    if (s.isGapAt(x-half) || s.isGapAt(x+half)) return null;
    return Math.max(s.groundY(x-half),s.groundY(x+half)) + 4;
}

export function waysideSway(name: string, slot: number, time: number, reducedMotion: boolean): number {
    if (reducedMotion || foundation[name]) return 0;
    const flexible = name === 'bg-reeds' || name === 'bg-rice';
    const bend = flexible ? .044 : name === 'bg-bamboo' ? .026 : .010;
    const gust = .57+.43*Math.sin(time*.72-slot*.27);
    return bend*gust*(.76*Math.sin(time*1.55-slot*.48)+.24*Math.sin(time*2.49+slot*.73));
}

/** Tile the seamless soil painting in world coordinates.
 * The caller clips the painting to the bank silhouette, including the gaps. */
export function visitEarthTiles(left: number, right: number, top: number, bottom: number,
    paint: (x: number, y: number, sx: number, sy: number) => void): void {
    const width = 924, height = 462;
    for (let row = Math.floor(top / height); row < Math.ceil(bottom / height); row++) {
        for (let col = Math.floor(left / width); col < Math.ceil(right / width); col++) {
            paint(col * width, row * height, (width + .32) / 1056, (height + .32) / 528);
        }
    }
}

type EarthStamp = (x: number, y: number, rotation: number, sx: number, sy: number, alpha: number) => void;

/** Exposed sediment follows a bedding plane. Sample its full width before
 * placing it so the painting stays below the trail even across a sharp ledge. */
export function visitSediment(a: number, b: number, bottomY: number,
    ground: (x: number) => number, paint: EarthStamp): void {
    const spacing = 390;
    for (let slot = Math.floor((a - 280) / spacing); slot <= Math.ceil((b + 280) / spacing); slot++) {
        const x = (slot + .24 + noise(slot + 121) * .52) * spacing;
        if (noise(slot + 147) < .25) continue;
        const width = 257 + noise(slot + 139) * 347;
        const height = 46 + noise(slot + 118) * 62;
        const slope = (ground(x + width * .40) - ground(x - width * .40)) / (width * .80);
        const angle = Math.max(-.43, Math.min(.49, Math.atan(slope) * .66 + (noise(slot + 149) - .75) * .26));
        const tilt = Math.tan(angle);
        const rx = .5 * (width * Math.cos(angle) + height * Math.abs(Math.sin(angle)));
        const ry = .5 * (width * Math.abs(Math.sin(angle)) + height * Math.cos(angle));
        const lo = x - rx, hi = x + rx;
        if (hi < a || lo > b) continue;
        let crest = ground(lo) + tilt * rx;
        for (let sx = lo + 16; sx < hi; sx += 16) crest = Math.max(crest, ground(sx) - tilt * (sx - x));
        crest = Math.max(crest, ground(hi) - tilt * rx);
        const y = crest + height / (2 * Math.cos(angle)) + 20 + noise(slot + 161) ** 1.4 * 98;
        if (y - ry > bottomY) continue;
        paint(x, y, angle, width / 760 * (noise(slot + 163) < .5 ? 1 : -1),
            height / 177, .35 + noise(slot + 157) * .24);
    }
}

/** Clay is burnished in the wheel line. Loose soil, litter and short grass
 * break up its downhill edge without changing the height a wheel touches. */
export function drawTrailEdge(p: Art2D, a: number, b: number, ground: (x: number) => number,
    shadow: string, moss: string, clay: string, time: number): void {
    const profile: { x: number; y: number; depth: number }[] = [];
    const at = (x: number) => {
        const breadth = .5 + .5 * Math.sin(x * .012 + .64 * Math.sin(x * .025));
        profile.push({ x, y: ground(x), depth: 2.2 + breadth * 3.8 + noise(Math.floor(x / 9) + 7) * 1.8 });
    };
    at(a);
    for (let x = (Math.floor(a / 9) + 1) * 9; x < b; x += 9) at(x);
    at(b);
    function band(color: string, extra: number): void {
        p.setFill(color); p.beginPath(); p.moveTo(a, profile[0].y - .8);
        for (const v of profile) p.lineTo(v.x, v.y - .8);
        for (let i = profile.length - 1; i >= 0; i--) {
            const v = profile[i];
            p.lineTo(v.x, v.y + v.depth + extra);
        }
        p.closePath(); p.fill();
    }
    band(shadow, 1.7); band(clay, 0);

    // Unequal dashes catch the light on the actual tread, darker flicks
    // below it read as small detached crumbs, even when zoomed out.
    const first = Math.floor((a - 38) / 28), last = Math.ceil(b / 28);
    for (let pass = 0; pass < 2; pass++) {
        p.setFill(pass ? 'rgba(48,38,28,.28)' : 'rgba(237,215,173,.39)'); p.beginPath();
        for (let i = first; i <= last; i++) {
            const x0 = i * 28 + noise(i + 123 + pass * 13) * 18;
            const len = (pass ? 3 : 7) + noise(i + 47) ** 2 * (pass ? 14 : 30);
            const x = Math.max(a, x0), end = Math.min(b, x0 + len);
            if (x >= end || noise(i + pass * 4) < .35) continue;
            const mx = (x + end) * .5, v = pass ? 1.7 + noise(i + 4) * 2.4 : .35;
            p.moveTo(x, ground(x) + v); p.lineTo(mx, ground(mx) + v - .65);
            p.lineTo(end, ground(end) + v); p.lineTo(mx, ground(mx) + v + .85); p.closePath();
        }
        p.fill();
    }

    // A little shade beneath each leaf group gives a soft contact with the
    // trail. The largest blades are short enough to stay below the axle.
    p.setFill(moss); p.beginPath();
    for (let i = Math.floor((a - 55) / 66); i * 66 < b; i++) {
        const x = i * 66 + 5 + noise(i + 28) * 31;
        const length = 9 + noise(i + 19) * 19;
        if (x < a || x + length > b || noise(i + 7) < .38) continue;
        const mid = x + length * .43;
        p.moveTo(x, ground(x)); p.quadraticCurveTo(mid, ground(mid) - 2.5, x + length, ground(x + length));
        p.quadraticCurveTo(mid, ground(mid) + 2, x, ground(x)); p.closePath();
        const blades = 2 + Math.floor(noise(i + 50) * 3);
        for (let j = 0; j < blades; j++) {
            const bx = x + 2 + j * 2.8, by = ground(bx) + .45;
            const bend = (j - blades * .46) * 3.1 + Math.sin(time * 1.6 + i) * 1.6;
            const h = 2.8 + noise(i * 7 + j + 32) * 5.7;
            p.moveTo(bx - 1, by); p.quadraticCurveTo(bx + bend * .35 - 1.6, by - h * .78, bx + bend, by - h);
            p.quadraticCurveTo(bx + bend * .58 + 1.1, by - h * .46, bx + 1.3, by); p.closePath();
        }
    }
    p.fill();
}

/** Leaf litter, straw, brick and shingle sit inside the cut edge of each trail.
 * Measure the bank under the entire cluster so a steep ridge cannot lift the far
 * end into the air. Gaps and launch ramps keep their clean silhouettes. */
export function visitTrailMaterial(sim: GameSim, left: number, right: number,
    stamp: (name: string, x: number, y: number, angle: number, sx: number, sy: number) => void): void {
    const step = 145, salt = sim.seed % 65521;
    for (let slot = Math.floor((left-40)/step); slot*step < right+40; slot++) {
        const key = slot + salt;
        if (noise(key+37) < .26) continue;
        const x = slot*step + 32 + noise(key+83)*72;
        const size = .63 + .42*noise(key+12), reach = 36*size;
        if (x+reach < left || x-reach > right) continue;
        if (sim.map.gaps.some(gap => x+reach >= gap && x-reach <= gap+GAP_WIDTH_PX)) continue;
        if (sim.map.ramps.some(ramp => x+reach >= ramp.x && x-reach <= ramp.x+ramp.len)) continue;
        const ground = sim.groundY(x), slope = (sim.groundY(x+9)-sim.groundY(x-9))/18;
        let depth = 0;
        for (let j = -2; j <= 2; j++) {
            const dx = j * reach / 2;
            depth = Math.max(depth,sim.groundY(x+dx)-ground-dx*slope);
        }
        if (depth > 6) continue;
        const zone = zoneAt((x-START_X)/PX_PER_METER).zone.id;
        const burial = 3.7 + depth + noise(key+91)*4.2;
        stamp('bg-tread-'+zone,x,ground+burial,Math.atan(slope),noise(key+57) > .5 ? size : -size,size);
    }
}

/** Glazes come from the local soil: leaf mould in bamboo, yellow paddy clay,
 * iron-red laterite around the ruins and blue-grey waterlogged alluvium. */
export function earthGlaze(worldX: number, night: number): string {
    const pigments: Record<ZoneId, [number, number, number, number]> = {
        jungle: [144,79,49,.21], bamboo: [100,112,69,.40], terraces: [179,151,93,.30],
        temple: [154,73,51,.32], river: [84,118,119,.34],
    };
    const z = zoneAt((worldX - START_X) / PX_PER_METER);
    const next = zoneAt(z.startM + z.zone.lengthM + 1);
    const u = Math.max(0, (z.t - .88) / .12), t = u * u * (3 - 2 * u);
    const a = pigments[z.zone.id], b = pigments[next.zone.id];
    const value = (i: number) => a[i] + (b[i] - a[i]) * t;
    const nightInk = [41,49,63];
    const channel = (i: number) => Math.round(value(i) * (1 - night * .78) + nightInk[i] * night * .78);
    return `rgba(${channel(0)},${channel(1)},${channel(2)},${value(3)})`;
}

function line(p: Art2D, color: string, weight: number, points: number[][]): void {
    p.setStroke(color, weight); p.beginPath(); p.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) p.lineTo(points[i][0], points[i][1]);
    p.stroke();
}

/** A background bank remains visible through the opening. At river crossings
 * the far shore and its reflection frame a strip of shallower, moving water. */
export function drawRavineDepth(p: Art2D, left: number, yl: number, right: number, yr: number,
    bottom: number, river: boolean, night: number, seed: number, time: number,
    stamp?: (x: number, y: number, sx: number, sy: number) => void): void {
    const floor = Math.max(yl, yr) + (river ? 88 : 112), span = right - left;
    if (floor - 64 > bottom) return;
    const x = (t: number) => left + span * t;
    if (stamp) {
        // The far bank recedes below both lips. Its shape stays fixed in world space when the camera dives.
        const top = floor - 83 + noise(seed + 67)*9, h = 132 + noise(seed + 19)*25;
        const reversed = noise(seed + 13) > .5;
        const sx = (span + 1) / 150;
        stamp(reversed ? right + .5 : left - .5, top, reversed ? -sx : sx, h / 100);
        if (!river) {
            // Mist and soil progressively obscure the foot of the wall.
            const start = top + h - 30;
            const color = [42 - 15*night, 49 - 16*night, 44 - 4*night].map(Math.round).join(',');
            for (let i = 0; i < 10 && start + 3*i < bottom; i++) {
                const y = start + 3*i, alpha = (i + .5) / 10;
                p.setFill('rgba('+color+','+alpha+')');
                p.beginPath(); p.moveTo(left,y); p.lineTo(right,y); p.lineTo(right,y+3.2); p.lineTo(left,y+3.2); p.closePath(); p.fill();
            }
            if (bottom > top+h-.6) {
                p.setFill('rgb('+color+')'); p.beginPath(); p.moveTo(left,top+h-.6); p.lineTo(right,top+h-.6);
                p.lineTo(right,bottom+1); p.lineTo(left,bottom+1); p.closePath(); p.fill();
            }
            return;
        }
    } else {
        const crest = (t: number) => floor - 43 + (t - .45) * 18
            + 10 * Math.sin(5.6 * t + seed * .013) + 4 * Math.sin(20 * t + seed * .021);
        const bank = (color: string, offset: number, lift: number) => {
            p.setFill(color); p.beginPath(); p.moveTo(left, crest(0) + offset);
            for (let i = 1; i <= 16; i++) {
                const t = i / 16;
                p.lineTo(x(t), crest(t) + offset + Math.sin(t * 9 + seed * .021) * lift);
            }
            p.lineTo(right, bottom + 1); p.lineTo(left, bottom + 1); p.closePath(); p.fill();
        };
        bank('rgba(89,99,89,.36)', 0, 3);
        bank(river ? 'rgba(64,81,75,.69)' : 'rgba(58,65,59,.73)', 11, 4);
        bank(river ? 'rgba(48,66,64,.78)' : 'rgba(46,51,49,.86)', 25, 7);
        for (let i = 0; i < 9; i++) {
            const t = .06 + noise(seed + i * 9) * .78, y = crest(t) + 16 + noise(seed + i * 7) * 15;
            const dx = 3 + noise(seed + i * 12) * 13;
            line(p, 'rgba(185,178,139,.25)', 1.1, [[x(t),y], [x(t) + dx * .45,y - 1.2], [x(t) + dx,y - .8]]);
        }
    }
    if (!river) {
        for (let i = 0; i < 3; i++) {
            const y = floor + i * 19 + 3 * Math.sin(time * .37 + i);
            p.setFill('rgba(177,174,151,.09)'); p.beginPath(); p.moveTo(left + 4, y + 4);
            p.quadraticCurveTo(x(.34), y - 4, x(.57), y + 1);
            p.quadraticCurveTo(x(.75), y + 4, right - 5, y);
            p.quadraticCurveTo(x(.75), y + 11, x(.45), y + 7);
            p.quadraticCurveTo(x(.24), y + 5, left + 4, y + 4); p.closePath(); p.fill();
        }
        return;
    }
    const surface = (t: number) => floor + 1.2 * Math.sin(t * 18 - time * 1.8)
        + .8 * Math.sin(t * 29 + time) + (t - .4) * 2;
    const light = (day: number[], dark: number[]) => 'rgb(' +
        day.map((v, i) => Math.round(v + (dark[i] - v) * night)).join(',') + ')';
    const water = (offset: number, color: string) => {
        p.setFill(color); p.beginPath(); p.moveTo(left, surface(0) + offset);
        for (let i = 1; i <= 19; i++) {
            const t = i / 19;
            p.lineTo(x(t), surface(t) + offset + Math.sin(t * 5 + .48) * offset * .15);
        }
        p.lineTo(right, bottom + 1); p.lineTo(left, bottom + 1); p.closePath(); p.fill();
    };
    water(0, light([107,145,143],[52,70,81]));
    for (let i = 1; i <= 6; i++) water(i * 8, 'rgba(41,72,83,.12)');
    // Water splits around a pair of small stones and rejoins in their wakes.
    for (const t of [.08, .87]) {
        const cx = x(t), y = surface(t) + 8, radius = 4 + noise(t * 80 + seed) * 3;
        p.setFill('rgba(57,72,64,.84)'); p.beginPath(); p.moveTo(cx - radius, y);
        p.quadraticCurveTo(cx - radius * .78, y - 3, cx + radius * .12, y - 3.6);
        p.quadraticCurveTo(cx + radius * .77, y - 4.1, cx + radius, y + .5);
        p.quadraticCurveTo(cx - .5, y + 1, cx - radius, y); p.closePath(); p.fill();
        line(p, 'rgba(207,217,194,.62)', 1, [[cx - radius - 1,y + .6], [cx - radius *.4,y + 1.9],
            [cx + radius,y + 1.5], [cx + radius + 5,y + .75]]);
    }
    p.setFill(`rgba(222,222,183,${.66 - .45 * night})`); p.beginPath();
    for (let i = 0; i < 16; i++) {
        const t = .04 + noise(seed + i * 43) * .80;
        const dx = 2 + noise(seed + i * 31) * 11;
        const q = (1 + Math.sin(time * 1.28 + i * 1.87)) * .5;
        const y = surface(t) + 1 + noise(seed + 431 + i) ** 1.7 * 45;
        p.moveTo(x(t), y); p.quadraticCurveTo(x(t) + dx * .4, y - 1.35, x(t) + dx * (.60 + q * .6), y - .45);
        p.quadraticCurveTo(x(t) + dx * .6, y + 1.1, x(t), y); p.closePath();
    }
    p.fill();
}

/** Separate from the hanging leaves so the roots can meet the actual slope.
 * The painted branch ends 130 units above the front of the crossing. */
// The central leaf tips show the actual ride-under clearance. Outer vines
// end higher and hang from different points on the same painted branch.
const lianas = [
    [-28,149,12,.98],[-15,150,3,-1.18],[0,152,0,1.24],[12,155,2,-.92],[28,160,12,1.04],
];
export function visitHangingVines(worldX: number, time: number, reducedMotion: boolean,
    stamp: (x: number, y: number, rotation: number, sx: number, sy: number) => void): void {
    const phase = worldX*.0031, breeze = Math.sin(time*1.28+phase);
    for (let i=0; i<lianas.length; i++) {
        const [x,top,shorter,width] = lianas[i];
        const drift = reducedMotion ? 0 : breeze*.045+Math.sin(time*2.09+phase*.63+i*.84)*.031;
        const rest = Math.sin(phase+i*2.2)*.024;
        stamp(x,-top,rest+drift,width,(top-VINE_CLEARANCE-shorter)/66);
    }
}

export function drawVineTrunk(p: Art2D, x: number, top: number, foot: number, tint: (hex: string) => string): void {
    const h = foot - top, bend = Math.min(8, h * .052);
    p.save(); p.translate(x, top);
    p.setFill('rgba(48,40,28,.24)'); p.beginPath(); p.ellipse(4, h - 1.2, 21, 2.8, 0); p.fill();
    p.setFill(tint('#654c37')); p.beginPath(); p.moveTo(-8.7, 0); p.lineTo(8.3, 0);
    p.quadraticCurveTo(5.5, h * .26, 7.1 + bend, h * .56);
    p.quadraticCurveTo(9 + bend, h * .85, 9.8 + bend, h - 10);
    p.quadraticCurveTo(13 + bend, h - 3.4, 24 + bend, h + .5);
    p.quadraticCurveTo(16 + bend, h + .6, 12 + bend, h - .9);
    p.lineTo(7 + bend, h + 1); p.lineTo(2.4, h - 1);
    p.quadraticCurveTo(-7.5, h + 1.4, -19, h + .3);
    p.quadraticCurveTo(-8, h - 3.5, -6.3, h - 14);
    p.quadraticCurveTo(-3.5, h * .78, -5.5 + bend, h * .58);
    p.quadraticCurveTo(-11, h * .25, -8.7, 0); p.closePath(); p.fill();
    p.setFill(tint('#947452')); p.beginPath(); p.moveTo(-6.8, 0); p.lineTo(-1.9, 0);
    p.quadraticCurveTo(-6.3, h * .19, .4, h * .47); p.lineTo(bend - 1.7, h * .58);
    p.quadraticCurveTo(2.1, h * .51, .6, h * .49);
    p.quadraticCurveTo(3.9, h * .73, bend - 1.9, h * .83);
    p.quadraticCurveTo(0, h - 2.6, -14.4, h - .5);
    p.quadraticCurveTo(-4.3, h - 6, -2.4, h - 16);
    p.quadraticCurveTo(1.4, h * .71, -1, h * .55);
    p.quadraticCurveTo(-9, h * .27, -6.8, 0); p.closePath(); p.fill();
    p.setFill(tint('#514337')); p.beginPath(); p.moveTo(4.6, 0); p.lineTo(7.8, 0);
    p.quadraticCurveTo(4.8, h * .32, 8 + bend, h * .64);
    p.lineTo(9.8 + bend, h - 12); p.lineTo(15.7 + bend, h - 2.4);
    p.quadraticCurveTo(8 + bend, h - 6, 6.5 + bend, h - 15);
    p.lineTo(5.4 + bend, h * .70); p.quadraticCurveTo(4.7, h * .34, 3.8, h * .17); p.closePath(); p.fill();
    line(p, tint('#ab8863'), 1, [[-5.9,3],[-6.3,h*.13],[-5.1,h*.24]]);
    line(p, tint('#514435'), 1.1, [[-2,h*.25],[-.9,h*.32],[-1.8,h*.38],[0,h*.48]]);
    line(p, tint('#a48c64'), 1.5, [[.1,h*.69],[-.2,h*.79],[-2.4,h-13],[-7.6,h-4.9]]);
    line(p, tint('#827957'), 1.4, [[6.1+bend,h*.71],[6.4+bend,h*.82],[8.9+bend,h-10]]);
    p.restore();
}

/** Warm sediment on the rim gives way to a cooler fractured face below the
 * lip. The oldest roots hang into the opening, clear of the takeoff line. */
export function drawRavineLips(p: Art2D, left: number, yl: number, right: number, yr: number,
    bottom: number, river: boolean, seed: number, time: number, night = 0): void {
    for (let side = 0; side < 2; side++) {
        const ex = side ? right : left, ey = side ? yr : yl, inside = side ? 1 : -1;
        const maxDepth = Math.min(260, bottom - ey + 2);
        if (maxDepth < 2) continue;
        const salt = seed + 78 * side, distance = (v: number) => ex + inside * v;
        // Exposed beds project into the void below the riding surface. The outer
        // corner at wheel height stays exactly at the physical takeoff or landing.
        const broad = river ? 10 : 14;
        const shade = (r: number, g: number, b: number) => 'rgb('+
            [r*(1-.43*night), g*(1-.39*night), b*(1-.22*night)+6*night].map(Math.round).join(',')+')';
        const spine = shade(side ? 112 : 91,side ? 91 : 77,side ? 67 : 60);
        let depth = 7, shoulder = .35;
        for (let bed=0; depth < maxDepth; bed++) {
            const fullHeight = 17 + noise(salt+bed*17+9)*22;
            const h = Math.min(fullHeight,maxDepth-depth);
            const toe = Math.min(depth*.25, 3 + broad*noise(salt+bed*11+4));
            const next = 1.5 + noise(salt+bed*19+7)*5;
            const y = ey+depth, joint = y+h*.68, x = (out: number) => distance(-out);
            p.setFill(spine); p.beginPath(); p.moveTo(distance(2),y-.4); p.lineTo(x(shoulder),y-.4);
            p.lineTo(x(toe*.76),y+h*.29); p.lineTo(x(toe),joint); p.lineTo(x(toe*.91),joint+h*.09);
            p.lineTo(x(next),y+h); p.lineTo(distance(2),y+h); p.closePath(); p.fill();
            p.setFill('rgba(39,37,35,.35)'); p.beginPath(); p.moveTo(distance(2),joint-h*.12);
            p.lineTo(x(toe),joint); p.lineTo(x(next),y+h); p.lineTo(distance(2),y+h); p.closePath(); p.fill();
            if (toe > 5) line(p,'rgba(231,204,145,'+(.27-.17*night)+')', .9,
                [[distance(2),y+h*.25],[x(toe*.47),y+h*.33],[x(toe*.75),y+h*.39]]);
            depth += h; shoulder = next;
        }
        const width = (z: number) => 4 + 4 * Math.sin(z * .052 + salt * .07) + noise(Math.floor(z / 17) + salt) * 9;
        p.setFill('rgba(54,47,41,.47)'); p.beginPath(); p.moveTo(ex, ey + 1);
        for (let depth = 4; depth < maxDepth; depth += 9) p.lineTo(distance(width(depth)), ey + depth);
        p.lineTo(distance(width(maxDepth)), ey + maxDepth); p.lineTo(ex, ey + maxDepth); p.closePath(); p.fill();
        for (let i = 0; i < 7; i++) {
            const z = 11 + i * 23 + noise(salt + i * 9) * 11;
            if (z >= maxDepth) break;
            const w = width(z) + 2;
            p.setFill(i % 3 === 1 ? 'rgba(221,176,123,.30)' : 'rgba(54,45,39,.34)');
            p.beginPath(); p.moveTo(ex, ey + z); p.lineTo(distance(w * .48), ey + z + 1.3);
            p.lineTo(distance(w + 11), ey + z - 3); p.lineTo(distance(w), ey + z + 1);
            p.lineTo(distance(w * .22), ey + z + 4); p.lineTo(ex, ey + z + 3); p.closePath(); p.fill();
        }
        // A small overhang and its underside finish at the physical edge.
        line(p, 'rgba(61,51,39,.74)', 2, [[distance(23),ey + 6], [distance(12),ey + 7], [ex,ey + 5]]);
        line(p, 'rgba(227,197,142,.79)', 1.3, [[distance(8),ey + .7], [distance(3),ey + 1.2], [ex,ey]]);
        if (river) {
            const end = ex - inside * (12 + noise(salt + 41) * 8);
            line(p, '#76604a', 3.4, [[distance(6),ey + 4], [ex,ey + 7], [end,ey + 30]]);
            line(p, 'rgba(205,175,126,.72)', 1.1, [[ex,ey + 6], [end,ey + 28]]);
        }
        for (let j = 0; j < 4; j++) {
            const z = 6 + noise(salt + j * 5) * 21, len = 12 + noise(salt + j * 6) * 35;
            const ox = 1.3 + j * 2.4, bend = Math.sin(time * 1.3 + salt + j) * (1 + j * .27);
            const tail = ex - inside * (ox + 3 + bend), by = ey + z;
            p.setStroke(j === 2 ? '#646744' : '#6c5842', j === 0 ? 1.9 : 1.15);
            p.beginPath(); p.moveTo(distance(2.5), by - 3); p.quadraticCurveTo(ex - inside * ox, by + 2, ex - inside * ox, by + len * .38);
            p.quadraticCurveTo(tail + inside * 2, by + len * .78, tail, by + len); p.stroke();
            if (j === 2) {
                p.setFill('#778353'); p.beginPath();
                p.moveTo(tail,by + len * .58); p.quadraticCurveTo(tail - 3.6,by + len * .57, tail - 4.7,by + len * .69);
                p.quadraticCurveTo(tail - 1.5,by + len * .69,tail,by + len * .58); p.closePath(); p.fill();
            }
        }
    }
}

const landmarks: Record<ZoneId, string[]> = {
    jungle: ['bg-jungle-cascade', 'bg-banyan', 'bg-bamboo-arch'],
    bamboo: ['bg-bamboo-arch', 'bg-jungle-cascade', 'bg-bamboo'],
    terraces: ['bg-rice-terraces', 'bg-hut', 'bg-rice-terraces'],
    temple: ['bg-lanna-court', 'bg-ruin-wall', 'bg-lanna-court'],
    river: ['bg-river-bridge', 'bg-jungle-cascade', 'bg-river-bridge'],
};

type LandmarkPainter = (name: string, x: number, y: number, scale: number) => void;

/** A few wind-bent leaves at the foot of the picture give close parallax. */
export function drawVergeLeaves(p: Art2D, scroll: number, width: number, height: number,
    time: number, shade: string, light: string, surfaceAt: (screenX: number) => number): void {
    const offset = scroll * 1.3, step = 122;
    for (let i = Math.floor((offset - 70) / step); i * step < offset + width + 50; i++) {
        if (noise(i + 73) < .48) continue;
        const x = i * step + 40 * noise(i + 61) - offset;
        const naturalSize = 13 + 16 * noise(i + 91), reach = naturalSize * 1.45 + 12;
        const road = Math.max(surfaceAt(x - reach), surfaceAt(x), surfaceAt(x + reach));
        // Leave the whole trail rim visible as distant features enter at the foot of the screen.
        const size = Math.min(naturalSize, (height - road - 18) / 1.15);
        if (size < 1.4) continue;
        const sway = 2.4 * Math.sin(time * 1.9 + i);
        for (let j = 0; j < 5; j++) {
            const bx = x + j * 2.6, by = height + 3;
            const dx = (j - 2.2) * size * .58 + sway, rise = size * (.58 + .52 * noise(i * 3 + j + 2));
            p.setFill(j % 3 === 0 ? light : shade); p.beginPath(); p.moveTo(bx - 2, by);
            p.quadraticCurveTo(bx + dx * .18 - 3, by - rise * .92, bx + dx, by - rise);
            p.quadraticCurveTo(bx + dx * .53 + 4, by - rise * .67, bx + 2, by); p.closePath(); p.fill();
        }
    }
}

const valleySpeed = 0.24;

function hillsideY(x: number, offset: number): number {
    const u = x + offset;
    return 210 + x * 0.17 + 16 * Math.sin(u / 147) + 9 * Math.sin(u / 59);
}

/** A continuous slope under the painted landmarks joins the separate vistas. */
export function drawValleySlope(p: Art2D, scroll: number, width: number, color: string, contour: string): void {
    const offset = scroll * valleySpeed;
    p.beginPath(); p.moveTo(-30, hillsideY(-30, offset));
    for (let x = Math.ceil((offset - 30) / 16) * 16 - offset; x < width + 46; x += 16) {
        p.lineTo(x, hillsideY(x, offset));
    }
    p.lineTo(width + 46, 650); p.lineTo(-30, 650); p.closePath(); p.setFill(color); p.fill();
    // Thin swathes follow the valley contours. Their ends taper into the hillside.
    const first = Math.floor((offset - 240) / 207);
    for (let i = first; i * 207 < offset + width + 60; i++) {
        const x = i * 207 - offset + noise(i + 36) * 52;
        const y = hillsideY(x, offset) + 22 + noise(i + 38) * 18;
        const fall = 12 + 20 * noise(i + 41);
        p.beginPath(); p.moveTo(x - 31, y - 2);
        p.quadraticCurveTo(x + 5, y - 8, x + 52, y + 7);
        p.quadraticCurveTo(x + 86, y + fall, x + 148, y + fall);
        p.quadraticCurveTo(x + 99, y + fall + 8, x + 51, y + 12);
        p.quadraticCurveTo(x + 7, y - 4, x - 31, y - 2);
        p.closePath(); p.setFill(contour); p.fill();
    }
}

/** A landmark belongs to a fixed location on the far hillside, including at a zone boundary. */
export function visitLandmarks(scroll: number, width: number, mapSeed: number, paint: LandmarkPainter): void {
    const pattern = mapSeed % 251;
    const spacing = 710, offset = scroll * valleySpeed;
    const first = Math.floor((offset - 750) / spacing);
    const last = Math.ceil((offset + width) / spacing);
    for (let i = first; i <= last; i++) {
        const anchor = i * spacing + 495 + (noise(i + pattern + 13) - 0.5) * 174;
        const x = anchor - offset;
        if (x < -240 || x > width + 240) continue;
        const worldX = (anchor - 480) / valleySpeed + 480;
        const zone = zoneAt((worldX - START_X) / PX_PER_METER).zone.id;
        const choices = landmarks[zone];
        const index = i === 0 ? 0 : i + pattern;
        const name = choices[((index % choices.length) + choices.length) % choices.length];
        const y = hillsideY(x, offset) + 16;
        paint(name, x, y, 0.95 + 0.27 * noise(i + pattern + 71));
    }
}

/** Adjacent mountains meet at the same saddle, including as they enter the viewport. */
export function drawDistantPeaks(p: Art2D, scroll: number, width: number, base: string, shadow: string): void {
    const offset = scroll * 0.043, spacing = 285;
    const first = Math.floor((offset - 30) / spacing);
    const last = Math.ceil((offset + width + 30) / spacing);
    const saddleY = (slot: number) => 205 + noise(slot + 49) * 22 + (slot * spacing - offset) * 0.055;
    for (let i = first; i < last; i++) {
        const left = i * spacing - offset, right = left + spacing;
        const x = left + 95 + 90 * noise(i + 22);
        const y = 99 + noise(i + 17) * 69 + x * 0.055;
        const l = x - left, r = right - x, y0 = saddleY(i), y1 = saddleY(i + 1);
        p.beginPath(); p.moveTo(left, y0);
        p.quadraticCurveTo(left + l * .28, y0 - 3, x - l * .45, y + (y0 - y) * .48);
        p.quadraticCurveTo(x - l * .26, y + 20, x - 8, y + 3);
        p.quadraticCurveTo(x, y - 4, x + 12, y + 5);
        p.quadraticCurveTo(x + r * .45, y + (y1 - y) * .62, x + r * .65, y + (y1 - y) * .66);
        p.quadraticCurveTo(right - 18, y1 - 4, right, y1);
        p.lineTo(right, 650); p.lineTo(left, 650); p.closePath(); p.setFill(base); p.fill();
        p.beginPath(); p.moveTo(x + 5, y + 2);
        p.quadraticCurveTo(x + r * .45, y + (y1 - y) * .62, x + r * .65, y + (y1 - y) * .66);
        p.quadraticCurveTo(x + r * .55, y + (y1 - y) * .66, x + r * .35, y + (y1 - y) * .5);
        p.lineTo(x + r * .15, y + (y1 - y) * .41);
        p.quadraticCurveTo(x + r * .21, y + 23, x + 5, y + 2);
        p.closePath(); p.setFill(shadow); p.fill();
    }
}
