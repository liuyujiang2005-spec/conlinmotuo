// Chaser.ts — 身后追兵: 巨石。
// 绊一下贴近, 跑顺一会儿又拉远(可拉回, 不是单向倒计时)。
// 追上才结束: 巨石碾过去 + 尘土 + 屏幕震动。
import { _decorator, Component, Node, tween, Vec3 } from 'cc';
import { Chaser } from './core';

const { ccclass, property } = _decorator;

@ccclass('Chaser')
export class ChaserView extends Component {
    @property(Node)
    public boulder: Node | null = null;

    @property(Node)
    public dust: Node | null = null; // 尘土粒子节点(占位, 美术替换)

    public logic = new Chaser();
    /** 玩家在屏幕上的 x。巨石 x = 玩家 x - distance。 */
    public playerX = 0;

    stumble(big = false): void {
        this.logic.stumble(big);
    }

    /** 每帧更新: 跑顺了就把距离拉回来。distanceMDelta = 这帧跑的米数。 */
    tick(dt: number, distanceMDelta: number): void {
        this.logic.update(distanceMDelta);
        if (this.boulder) {
            const p = this.boulder.position;
            this.boulder.setPosition(this.playerX - this.logic.distance, p.y, p.z);
            // 巨石滚动: 按距离转。
            this.boulder.setRotationFromEuler(0, 0, this.boulder.eulerAngles.z - (distanceMDelta * 2));
        }
    }

    get caught(): boolean {
        return this.logic.caught;
    }

    get distance(): number {
        return this.logic.distance;
    }

    /**
     * 结束动画: 巨石滚上来碾过去, 尘土扬起, 屏幕震动, 然后回调结算。
     * onDone 在动画结束后调用。
     */
    playGameOver(playerNode: Node, cameraNode: Node, onDone: () => void): void {
        const startX = this.boulder ? this.boulder.position.x : this.playerX - 100;
        const targetX = playerNode.position.x + 40;
        if (this.dust) this.dust.active = true;
        if (this.boulder) {
            tween(this.boulder)
                .to(0.6, { position: new Vec3(targetX, this.boulder.position.y, 0) })
                .call(() => {
                    // 碾过去 + 屏幕震动
                    const camPos = cameraNode.position.clone();
                    tween(cameraNode)
                        .to(0.05, { position: new Vec3(camPos.x + 12, camPos.y + 8, camPos.z) })
                        .to(0.05, { position: new Vec3(camPos.x - 12, camPos.y - 8, camPos.z) })
                        .to(0.05, { position: new Vec3(camPos.x + 8, camPos.y - 6, camPos.z) })
                        .to(0.05, { position: camPos })
                        .call(onDone)
                        .start();
                })
                .start();
        } else {
            onDone();
        }
        void startX;
    }

    reset(playerX: number): void {
        this.logic = new Chaser();
        this.playerX = playerX;
        if (this.dust) this.dust.active = false;
    }
}
