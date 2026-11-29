// Player.ts — 主角(骑摩托的小伙子)。
// 点一下跳, 按住空中翻跟头。判定框比画面小(HITBOX_SCALE), 跳跃立即响应。
import { _decorator, Component, Node, Vec3 } from 'cc';
import { canDoubleJump, emptyMount, factorsForMount, isFlying, mountAnimal, onHitObstacle, type MountState } from './Animals';
import { FLIP_CLEAN_BONUS_COINS, GRAVITY, HITBOX_SCALE, JUMP_VELOCITY } from './config';
import type { ObstacleKind } from './core';

const { ccclass, property } = _decorator;

@ccclass('Player')
export class Player extends Component {
    @property(Node)
    public visual: Node | null = null; // 画面节点(美术), 判定框 = 画面 * HITBOX_SCALE

    public groundY = 0;
    public vy = 0;
    public grounded = true;
    public flipping = false;
    public flipDoneThisJump = false;
    public mount: MountState = emptyMount();
    public jumpBonus = 0; // 摩托加成(比例)
    public shield = false; // 摩托开局护盾 / 狗护盾由 mount 处理

    private flipAngle = 0;

    /** 判定框半宽/半高(比画面小, 容错)。 */
    get hitboxHalfWidth(): number {
        return (this.visual?.getComponent('cc.UITransform')?.width ?? 60) * HITBOX_SCALE * 0.5;
    }

    get hitboxHalfHeight(): number {
        return (this.visual?.getComponent('cc.UITransform')?.height ?? 80) * HITBOX_SCALE * 0.5;
    }

    /** 点一下: 跳。猫在空中可再跳一次(二段跳)。 */
    jump(): void {
        const factors = factorsForMount(this.mount);
        if (this.grounded) {
            this.vy = JUMP_VELOCITY * factors.jump * (1 + this.jumpBonus);
            this.grounded = false;
            this.flipDoneThisJump = false;
        } else if (canDoubleJump(this.mount)) {
            this.mount.doubleJumpUsed = true;
            this.vy = JUMP_VELOCITY * factors.jump * (1 + this.jumpBonus);
        }
    }

    /** 按住不放: 空中翻跟头。翻完干净落地 +1 金币, 不加速度。 */
    startFlip(): void {
        if (!this.grounded && !this.flipping) {
            this.flipping = true;
            this.flipAngle = 0;
        }
    }

    mountPicked(id: Parameters<typeof mountAnimal>[1]): void {
        this.mount = mountAnimal(this.mount, id);
    }

    /** 下马(时间到 / 大象到断崖前自动下来 / 撞一下大的)。 */
    dismount(): void {
        this.mount = emptyMount();
    }

    /** 撞到障碍。返回 'blocked' | 'dismount' | 'dead'。 */
    hitObstacle(kind: ObstacleKind): 'blocked' | 'dismount' | 'dead' {
        if (this.shield) {
            this.shield = false;
            return 'blocked';
        }
        const res = onHitObstacle(this.mount, kind);
        this.mount = res.state;
        return res.result;
    }

    update(dt: number): void {
        const factors = factorsForMount(this.mount);
        // 骑乘计时: 到时间就下来(老鹰 5 秒, 其他动物 12 秒)。
        if (this.mount.animal) {
            this.mount.timeLeftSec -= dt;
            if (this.mount.timeLeftSec <= 0) this.mount = emptyMount();
        }
        if (isFlying(this.mount)) {
            // 老鹰飞: 悬空, 不受重力。
            return;
        }
        if (!this.grounded) {
            this.vy -= GRAVITY * dt;
            const pos = this.node.position;
            const nextY = pos.y + this.vy * dt;
            if (nextY <= this.groundY) {
                // 落地
                this.node.setPosition(pos.x, this.groundY, pos.z);
                this.grounded = true;
                this.vy = 0;
                if (this.flipping) {
                    this.flipping = false;
                    this.flipDoneThisJump = true;
                    this.node.emit('flip-landed', FLIP_CLEAN_BONUS_COINS);
                }
            } else {
                this.node.setPosition(pos.x, nextY, pos.z);
            }
            if (this.flipping) {
                this.flipAngle += 540 * dt;
                this.node.setRotationFromEuler(0, 0, -this.flipAngle);
                if (this.flipAngle >= 360) {
                    this.flipping = false;
                    this.node.setRotationFromEuler(0, 0, 0);
                }
            }
        }
    }

    reset(groundY: number): void {
        this.groundY = groundY;
        this.node.setPosition(this.node.position.x, groundY, 0);
        this.node.setRotationFromEuler(0, 0, 0);
        this.vy = 0;
        this.grounded = true;
        this.flipping = false;
        this.mount = emptyMount();
    }

    get position(): Vec3 {
        return this.node.position;
    }
}
