// GameManager.ts — 主循环: 距离/金币/难度/复活/结算。
// 速度只由距离决定(摩托/动物不加速度)。断崖不加宽。
import { _decorator, Component, Label, Node, input, Input } from 'cc';
import { ChaserView } from './Chaser';
import { MapGenerator } from './MapGenerator';
import { Player } from './Player';
import { SaveData } from './SaveData';
import { TikTokMinis } from './TikTokMinis';
import { Motorcycles } from './Motorcycles';
import { REVIVES_PER_RUN, speedForDistance, speedTierForDistance } from './config';
import { isFlying, mountAnimal } from './Animals';
import { pickSegment, type MapSegment } from './core';
import type { Wallet } from './core';

const { ccclass, property } = _decorator;

type GameState = 'menu' | 'running' | 'gameover';

@ccclass('GameManager')
export class GameManager extends Component {
    @property(Player)
    public player: Player | null = null;

    @property(ChaserView)
    public chaser: ChaserView | null = null;

    @property(MapGenerator)
    public map: MapGenerator | null = null;

    @property(Node)
    public cameraNode: Node | null = null;

    @property(Label)
    public distanceLabel: Label | null = null;

    @property(Label)
    public coinLabel: Label | null = null;

    @property(Label)
    public chaserLabel: Label | null = null;

    /** 广告位 ID: 上线前在 TikTok 开发者后台建好后填这里。 */
    @property
    public rewardedAdUnitId = '';

    private state: GameState = 'menu';
    private wallet: Wallet = SaveData.load();
    private distanceM = 0;
    private runCoins = 0;
    private worldX = 0;
    private revivesUsed = 0;
    private touchStartTime = 0;
    private flipHoldTimer = 0;

    start(): void {
        // 每天登录奖励
        SaveData.claimDaily(this.wallet);
        // TikTok 登录(必须接才能过审)。失败也不拦着玩。
        void TikTokMinis.login();
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        this.showMenu();
    }

    onDestroy(): void {
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    }

    private onTouchStart(): void {
        if (this.state !== 'running') return;
        this.touchStartTime = Date.now();
        this.flipHoldTimer = 0;
        this.player?.jump();
    }

    private onTouchEnd(): void {
        if (this.state !== 'running') return;
        // 按住超过 150ms = 空中翻跟头; 点一下 = 只跳。
        if (Date.now() - this.touchStartTime > 150) {
            this.player?.startFlip();
        }
    }

    startRun(): void {
        const stats = Motorcycles.stats(this.wallet);
        this.distanceM = 0;
        this.runCoins = 0;
        this.worldX = 0;
        this.revivesUsed = 0;
        this.map?.reset();
        this.chaser?.reset(this.player?.position.x ?? 0);
        if (this.player) {
            this.player.reset(0);
            this.player.jumpBonus = stats.jumpBonus;
            this.player.shield = stats.startShield;
        }
        this.state = 'running';
    }

    update(dt: number): void {
        if (this.state !== 'running' || !this.player) return;
        const speed = speedForDistance(this.distanceM);
        const deltaM = (speed * dt) / 50; // 50px = 1 米(原型口径)
        this.distanceM += deltaM;
        this.worldX += speed * dt;

        // 追兵: 跑顺拉远, 绊一下贴近(在碰撞处理里调 stumble)。
        this.chaser?.tick(dt, deltaM);
        this.map?.ensureAhead(this.worldX + 1600, this.distanceM);
        this.map?.recycle(this.worldX);

        // 大象不敢跳断崖: 快到断崖时自动下马, 换回摩托继续跑。
        if (this.player.mount.animal === 'elephant' && this.map?.isGapWithin(this.worldX, 220)) {
            this.player.dismount();
        }
        // 掉断崖: 老鹰在飞就没事, 大象骑着也掉(大象不能过断崖)。
        if (this.map?.isGapAt(this.worldX) && this.player.grounded && !isFlying(this.player.mount)) {
            this.die('gap');
            return;
        }
        if (this.chaser?.caught) {
            this.die('chaser');
            return;
        }
        this.updateHud();
    }

    /** 捡金币(磁铁范围由摩托决定)。 */
    collectCoin(count = 1): void {
        this.runCoins += count;
        this.updateHud();
    }

    /** 捡到动物。 */
    pickAnimal(id: Parameters<typeof mountAnimal>[1]): void {
        this.player?.mountPicked(id);
    }

    /** 撞到障碍: 狗/大象/摩托护盾可能挡住, 否则追兵贴近 + 死/下马。 */
    hitObstacle(kind: 'rock-small' | 'rock-big' | 'tree'): void {
        if (!this.player || this.state !== 'running') return;
        const result = this.player.hitObstacle(kind);
        if (result === 'blocked') {
            this.chaser?.stumble(false);
            return;
        }
        if (result === 'dismount') {
            this.chaser?.stumble(true); // 下马: 追兵大贴近
            return;
        }
        this.die('obstacle');
    }

    private async die(cause: 'gap' | 'obstacle' | 'chaser'): Promise<void> {
        if (this.state !== 'running') return;
        this.state = 'gameover';
        // 看广告复活一次(每局 1 次)。
        if (this.revivesUsed < REVIVES_PER_RUN) {
            const watched = await TikTokMinis.showRewardedVideoAd(this.rewardedAdUnitId);
            if (watched) {
                this.revivesUsed += 1;
                this.state = 'running';
                this.chaser?.reset(this.player?.position.x ?? 0);
                return;
            }
        }
        void cause;
        this.playGameOver();
    }

    private playGameOver(): void {
        // 结算金币进钱包(本局金币翻倍也是看广告, 这里只记基础)。
        this.wallet.coins += this.runCoins;
        SaveData.save(this.wallet);
        if (this.chaser && this.player && this.cameraNode) {
            this.chaser.playGameOver(this.player.node, this.cameraNode, () => {
                this.showResults();
            });
        } else {
            this.showResults();
        }
    }

    private updateHud(): void {
        if (this.distanceLabel) this.distanceLabel.string = `${Math.floor(this.distanceM)} m · ${speedTierForDistance(this.distanceM).label}`;
        if (this.coinLabel) this.coinLabel.string = `🪙 ${this.runCoins}`;
        if (this.chaserLabel && this.chaser) {
            this.chaserLabel.string = `🪨 ${Math.max(0, Math.floor(this.chaser.distance))}`;
        }
    }

    private showMenu(): void {
        this.state = 'menu';
    }

    private showResults(): void {
        this.state = 'gameover';
        this.updateHud();
    }

    // 给调试/测试用的只读口径
    get currentDistance(): number {
        return this.distanceM;
    }
    get currentState(): GameState {
        return this.state;
    }
    get walletCoins(): number {
        return this.wallet.coins;
    }
    get testPickSegment(): (d: number) => MapSegment {
        return pickSegment;
    }
}
