// MapGenerator.ts — 随机地图: 预制段 + 随机拼接。
// 每段都可跳过, 段尾必有安全落脚地, 断崖宽度全程固定 GAP_WIDTH_PX。
import { _decorator, Component, Node } from 'cc';
import { pickSegment, SAFE_LANDING_PX, type MapSegment } from './core';
import { GAP_WIDTH_PX } from './config';

const { ccclass } = _decorator;

export interface ActiveSegment {
    def: MapSegment;
    startX: number; // 世界 x
}

@ccclass('MapGenerator')
export class MapGenerator extends Component {
    /** 已生成的段(按世界 x 排序)。 */
    public segments: ActiveSegment[] = [];
    public nextX = 0;
    /** 段与段之间至少留的安全地(px) — 与段内结尾安全地叠加, 绝不死局。 */
    public gapBetweenSegments = SAFE_LANDING_PX;

    get gapWidthPx(): number {
        return GAP_WIDTH_PX;
    }

    /** 生成到 worldX 之前都有地图。 */
    ensureAhead(worldX: number, distanceM: number): void {
        while (this.nextX < worldX) {
            const def = pickSegment(distanceM);
            this.segments.push({ def, startX: this.nextX });
            this.nextX += def.length + this.gapBetweenSegments;
        }
    }

    /** 回收已经跑过的段(在 worldX 之后很远)。 */
    recycle(behindX: number): void {
        this.segments = this.segments.filter((s) => s.startX + s.def.length > behindX - 400);
    }

    /** 当前世界 x 位置是不是断崖(掉下去 = 死, 除非老鹰在飞)。 */
    isGapAt(worldX: number): boolean {
        for (const s of this.segments) {
            if (!s.def.gap) continue;
            const gx0 = s.startX + s.def.gapX;
            if (worldX >= gx0 && worldX < gx0 + GAP_WIDTH_PX) return true;
        }
        return false;
    }

    /** 前方 aheadPx 内有没有断崖(大象到断崖前要自动下马)。 */
    isGapWithin(worldX: number, aheadPx: number): boolean {
        for (const s of this.segments) {
            if (!s.def.gap) continue;
            const gx0 = s.startX + s.def.gapX;
            if (gx0 > worldX && gx0 - worldX < aheadPx) return true;
        }
        return false;
    }

    reset(): void {
        this.segments = [];
        this.nextX = 0;
    }
}
