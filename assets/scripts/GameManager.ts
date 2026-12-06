// GameManager.ts — Cocos 版入口。只要把这个组件挂到场景的 Canvas 上就能玩:
// 它会在代码里搭好全部节点(画面 / HUD / 菜单 / 结算 / 暂停), 不需要在编辑器里手搭。
//
// 规则全在 sim.ts(GameSim, 跟浏览器原型同一份); 画面在 GameView.ts; 这里只管:
// 流程(菜单 → 跑 → 碾过 → 结算 → 复活/翻倍/再来)、输入、HUD、存档、TikTok 广告。
import { DailyChallenges, type DailyCard } from './dailyChallenges';
import { BikeTrials } from './bikeTrials';
import { RideInputClock, rideClockMs } from './rideInput';
import { _decorator, Color, Component, Game, game, Graphics, input, Input, KeyCode, Label, Mask, Node, resources, Sprite, SpriteFrame, sys, UITransform, view, type EventKeyboard, type EventTouch } from 'cc';
import { GameSim, type SimEvent } from './sim';
import { RideAudio, RideHaptics } from './rideAudio';
import { CocosRideAudio } from './cocosRideAudio';
import { GameView, PLAYER_SCREEN_X, makeNode } from './GameView';
import { CatJumpHints, companionStatus, controlTip, learnRideControl, nearestTrailHint, rideEventNotice, type TrailHint } from './rideHud';
import { resetStone } from './rollingStone';
import { resetRideCamera } from './rideCamera';
import { Pen, PenArt } from './Pen';
import { SpritePainter } from './SpritePainter';
import { bikeName, cosmeticFullName, cosmeticName, getLang, readLanguage, saveLanguage, setLang, t, tierName, tPlain, zoneName, type Lang } from './i18n';
import { ART_PARTS } from './artParts';
import { garageAnimal, garageMotor, garageSurface, garageTrack, garageValley } from './garageArt';
import { rigBike, rigCat, rigDog, rigEagle, rigElephant, rigRider } from './rig';
import { drawBike as artBike, drawCat, drawCoinArt, drawDog, drawEagle, drawElephant, drawRider as artRider } from './art';
import { SaveData } from './SaveData';
import { TikTokMinis } from './TikTokMinis';
import { BIKES, COSMETICS, type AnimalId, type BikeId } from './config';
import { OBSTACLES, ZONES, buyBike, buyCosmetic, tierIndexForDistance, todayString, type Wallet } from './core';

const { ccclass, property } = _decorator;

type ShopTab = 'bike' | 'rider' | 'pet';
type State = 'menu' | 'running' | 'paused' | 'dying' | 'over';

/** 逻辑屏幕高度: 画面按这个高度缩放, 宽度跟设备走(宽屏看得更远)。 */
const LOGICAL_H = 540;


@ccclass('GameManager')
export class GameManager extends Component {
    /** 激励视频广告位 ID: 上线前在 TikTok 开发者后台建好后填这里(复活 / 金币翻倍共用)。 */
    @property
    public rewardedAdUnitId = '';

    /** 固定地图种子(调试用, 0 = 每局随机)。跟浏览器原型 ?seed= 同一张图。 */
    @property
    public fixedSeed = 0;
    /** A selected route, including route zero, takes priority over the editor's random default. */
    public selectedSeed?: number;
    public languageOverride?: string;
    public onLanguageSelected?: () => void;

    private readonly rideInput = new RideInputClock();
    private lastRunX = 0;
    private readonly onWindowBlur = (): void => this.setPaused(true);
    private ridePointer: number | null = null;
    private downKeys = new Set<KeyCode>();
    private state: State = 'menu';
    private sim!: GameSim;
    private sounds!: RideAudio;
    private readonly haptics = new RideHaptics(() => this.sounds.enabled);
    get soundMuted(): boolean { return this.sounds.muted; }
    setSoundMuted(muted: boolean): void { this.sounds.setMuted(muted); }
    private view!: GameView;
    /** 存档在 onLoad 里读(字段初始化在编辑器里也会跑, 不在这读 localStorage)。 */
    private wallet!: Wallet;
    private trials!: BikeTrials;
    private daily!: DailyChallenges;
    private dailyHome!: Node;
    private dailyShop!: Node;
    private dailyResult!: Node;
    private dailyMessage!: Label;
    private dailyNotices: DailyCard[] = [];
    private dailyNoticeTime = 0;
    private dailyVersion = '';
    private resultsDay = '';
    private menuFlights: { x: number; y: number; dx: number; dy: number; time: number }[] = [];
    private rewardLayer!: Node;
    private trialBike?: BikeId;
    private pendingTrial?: BikeId;
    private trialRequest = 0;
    private shopTrialState = '';
    private shopDateCheck = 0;
    private best = 0;
    private credited = 0;
    private startBest = 0;
    private voluntarilyEnded = false;
    private rewardFor: GameSim | null = null;
    private disabledButtons = new WeakSet<Node>();
    private doubled = false;
    private lastTier = 0;
    private dieT = 0;
    private W = 960;
    private H = LOGICAL_H;

    private root!: Node;
    private controls!: Node;
    private jumpSurface!: Node;
    private pauseButton!: Label;
    private controlGuard!: Node;
    private fullPanelWidth = 960;
    private fullPanelHeight = LOGICAL_H;
    private uiLeft = 0;
    private uiTop = 0;
    private uiScale = 1;
    private hudPen!: Pen;
    private hudArt!: PenArt;
    private measuredLabels = new WeakMap<Label, { text: string; width: number }>();
    private hudCoinBump = 0;
    private bannerT = 99;
    private countT = 99;
    private countTarget = 0;
    private bestPassed = false;
    private confettiPen!: Pen;
    private confettiArt!: PenArt;
    private menuCoinIcon: Node | null = null;
    private flyCoins: { x0: number; y0: number; t: number }[] = [];
    private confettiBits: { x: number; y: number; vx: number; vy: number; r: number; vr: number; c: string; life: number }[] = [];
    private catHints = new CatJumpHints();
    private tutorial = { jumped: false, flipped: false, catJumped: false, catHintShown: false };
    private keyboardHints = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
    private hudLayer!: Node;
    private soundButton!: Label;
    private tutLabel!: Label;
    private bannerLabel!: Label;
    private hud: Record<string, Label> = {};
    private toastLabel!: Label;
    private toastPen!: Pen;
    private toastT = 0;
    private menuPanel!: Node;
    private trailhead!: Node;
    private cover!: Sprite;
    private trailRecord!: Label;
    private overPanel!: Node;
    private pausePanel!: Node;
    private overText!: Label;
    private overBig!: Label;
    private overTitle!: Label;
    private overGoal!: Label;
    private seedButton!: Label;
    private overPen!: Pen;
    private overArt: Node | null = null;
    private confirmPanel!: Node;
    private confirmTitle!: Label;
    private confirmQ!: Label;
    private confirmAfter!: Label;
    private confirmButton!: Label;
    private resultGarage!: Label;
    private confirmYes: (() => void) | null = null;
    private pauseStats!: Label;
    private previewNode: Node | null = null;
    private previewPen!: Pen;
    private previewSprites!: SpritePainter;
    private previewBackdropPen!: Pen;
    private previewBackdropSprites!: SpritePainter;
    private petPreview: AnimalId = 'cat';
    private menuT = 0;
    private tryT = 0;
    private tryBike: BikeId | null = null;
    private tryOutfit: string | null = null;
    private tryPet: string | null = null;
    private reviveBtn!: Label;
    private doubleBtn!: Label;
    private menuCoins!: Label;
    private shopRow!: Node;
    private shopTab: ShopTab = 'bike';

    private hintSeen: Record<string, number> = {};
    private artFrames: SpriteFrame[] = [];
    private hintShown = new Set<object | number>();

    // ------------------------------------------------------------ 生命周期
    onLoad(): void {
        setLang(readLanguage(sys.localStorage, this.languageOverride));
        this.wallet = SaveData.load();
        this.trials = new BikeTrials(sys.localStorage);
        this.daily = new DailyChallenges(this.wallet, wallet => SaveData.save(wallet), undefined, SaveData.persistence);
        this.root = makeNode('Game', this.node);
        this.sounds = new RideAudio(new CocosRideAudio(this.root), sys.localStorage);

        // 画面分层: 后景 → 角色矢量小件 → 角色零件贴图 → 前景 → 文字
        const panoramaLayer = makeNode('PaintedValley', this.root);
        const skyNode = makeNode('Sky', this.root);
        skyNode.addComponent(Graphics);
        const decorLayer = makeNode('Decor', this.root);
        const earthBase = makeNode('Earth', this.root);
        const earthMask = makeNode('EarthMaterial', this.root);
        const worldNode = makeNode('World', this.root);
        worldNode.addComponent(Graphics);
        const boards = { art: makeNode('TrailSigns',this.root), labels: makeNode('TrailLettering',this.root) };
        const midNode = makeNode('WorldMid', this.root);
        midNode.addComponent(Graphics);
        const spriteLayer = makeNode('Characters', this.root);
        const frontNode = makeNode('WorldFront', this.root);
        frontNode.addComponent(Graphics);
        const textLayer = makeNode('WorldText', this.root);
        this.view = new GameView(worldNode, textLayer, midNode, spriteLayer, frontNode, skyNode, decorLayer, panoramaLayer, { base: earthBase, mask: earthMask },boards);
        // 角色零件 PNG(assets/resources/art, 由 npm run build:art -- --png 生成)
        resources.loadDir('art', SpriteFrame, (err: Error | null, frames: SpriteFrame[]) => {
            if (!err && frames) {
                this.view.sprites.setFrames(frames); this.view.decor.setFrames(frames); this.view.signs.setFrames(frames);
                this.view.panorama.setFrames(frames); this.view.earth?.setFrames(frames);
                this.artFrames = frames;
                this.updateCover();
                if (this.menuPanel?.active && this.menuCoins) this.refreshShop();
            }
        });
        const touchPad = this.jumpSurface = makeNode('JumpSurface', this.root);
        this.controls = makeNode('Interface', this.root);
        this.resizeViewport();
        touchPad.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        touchPad.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        touchPad.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);

        const hudNode = this.hudLayer = makeNode('HUD', this.controls);
        this.hudPen = new Pen(hudNode.addComponent(Graphics));
        this.hudPen.W = this.W; this.hudPen.H = this.H;
        this.hudArt = new PenArt(this.hudPen);
        this.tutLabel = this.label(hudNode, '', 16, 30, this.H - 95, '#fff0cc', 'left');
        this.hud.dist = this.label(hudNode, '', 27, 26, 36, '#fff0cc', 'left');
        this.hud.place = this.label(hudNode, '', 13, 26, 60, '#e4dfc8', 'left');
        this.hud.coins = this.label(hudNode, '', 18, this.W - 141, 33, '#ffcf69', 'right');
        this.hud.best = this.label(hudNode, '', 14, 0, 29, '#e5dac0', 'left');
        this.hud.chaser = this.label(hudNode, '', 14, 18, this.H - 31, '#fff3d6', 'left');
        this.hud.companion = this.label(hudNode, '', 14, 201, this.H - 21, '#ffefd0', 'left');
        this.dailyMessage = this.label(hudNode, '', 13, this.W / 2, this.H - 64, '#d8edbc');
        this.bannerLabel = this.label(hudNode, '', 18, this.W / 2, 28, '#ffe6ae');
        // Swallow touches in the small gutter between the two HUD controls.
        this.controlGuard = makeNode('ControlGutter', hudNode, 130, 66);
        this.controlGuard.setPosition(this.W / 2 - 65, this.H / 2 - 33, 0);
        this.controlGuard.on(Node.EventType.TOUCH_START, () => undefined, this);
        this.soundButton = this.button(hudNode, this.soundMuted ? '♪ ×' : '♪', this.W - 94, 33, 43, 43, '#254238', '#fff0cc', () => {
            this.setSoundMuted(!this.soundMuted);
            this.soundButton.string = this.soundMuted ? '♪ ×' : '♪';
        });
        this.pauseButton = this.button(hudNode, 'Ⅱ', this.W - 32, 33, 43, 43, '#254238', '#fff0cc', () => this.setPaused(true));
        for (const button of [this.soundButton, this.pauseButton]) {
            button.node.parent!.getComponent(UITransform)!.setContentSize(57, 58);
        }

        this.buildMenu();
        this.buildTrailhead();
        this.buildOver();
        this.buildPause();
        this.buildConfirm();
        this.rewardLayer = makeNode('RewardCoins', this.controls);
        this.confettiPen = new Pen(this.rewardLayer.addComponent(Graphics));
        this.confettiArt = new PenArt(this.confettiPen);
        // 提示条放在最上层(菜单 / 结算面板也盖不住, 比如车库里的“金币不够”)
        const toastNode = makeNode('Toast', this.controls);
        this.toastPen = new Pen(toastNode.addComponent(Graphics)); this.toastPen.W = this.W; this.toastPen.H = this.H;
        this.toastLabel = this.label(toastNode, '', 15, this.W / 2, 70, '#ffffff');

        try { this.best = parseInt(sys.localStorage.getItem('jungle-moto-best') || '0', 10) || 0; } catch { this.best = 0; }
        try {
            const value = JSON.parse(sys.localStorage.getItem('jungle-moto-hints-v1') || '{}');
            if (value && typeof value === 'object' && !Array.isArray(value)) this.hintSeen = value;
        } catch { /* session-only */ }
        try { this.tutorial = { ...this.tutorial, ...JSON.parse(sys.localStorage.getItem('jungle-moto-tutorial-v1') || '{}') }; } catch { /* 用默认 */ }
        const got = SaveData.claimDaily(this.wallet);
        if (got > 0) this.toast(t('daily', { n: got }));
        void TikTokMinis.login(); // 必须接 TikTok Login 才能过审; 失败也不拦着玩

        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
        game.on(Game.EVENT_HIDE, this.onHide, this);
        globalThis.addEventListener?.('blur', this.onWindowBlur);
        game.on(Game.EVENT_SHOW, this.onShow, this);
        view.on('canvas-resize', this.resizeViewport, this);
        view.on('design-resolution-changed', this.resizeViewport, this);
        this.showMenu();
    }

    /** The valley fills the whole window. Text and touch controls occupy the usable rectangle. */
    private resizeViewport(): void {
        const visible = view.getVisibleSize();
        if (visible.width <= 0 || visible.height <= 0) return;
        const origin = view.getVisibleOrigin(), safe = sys.getSafeAreaRect();
        const left = Math.max(0, safe.x - origin.x), bottom = Math.max(0, safe.y - origin.y);
        const right = Math.min(visible.width, safe.x + safe.width - origin.x);
        const top = Math.min(visible.height, safe.y + safe.height - origin.y);
        const usable = right > left && top > bottom;
        const worldScale = visible.height / LOGICAL_H, worldW = visible.width / worldScale;
        const safeW = usable ? right - left : visible.width, safeH = usable ? top - bottom : visible.height;
        const oldW = this.W, oldWorldW = this.view.W;
        this.uiScale = safeH / visible.height;
        this.W = safeW * LOGICAL_H / safeH;
        this.uiLeft = usable ? left / worldScale : 0;
        this.uiTop = usable ? (visible.height - top) / worldScale : 0;
        const dx = this.uiLeft + (safeW - visible.width) / (2 * worldScale);
        const dy = (visible.height - safeH) / (2 * worldScale) - this.uiTop;
        this.root.setScale(worldScale, worldScale, 1);
        this.controls.setScale(this.uiScale, this.uiScale, 1);
        this.controls.setPosition(dx, dy, 0);
        this.view.setSize(worldW, LOGICAL_H);
        this.jumpSurface.setPosition(dx, dy, 0);
        this.jumpSurface.getComponent(UITransform)!.setContentSize(safeW / worldScale, safeH / worldScale);
        // Centered modal backdrops cover both unsafe edges, including an asymmetric notch.
        this.fullPanelWidth = (worldW + 2 * Math.abs(dx)) / this.uiScale;
        this.fullPanelHeight = (LOGICAL_H + 2 * Math.abs(dy)) / this.uiScale;
        if (!this.trailhead) return;
        for (const pane of [this.menuPanel, this.trailhead, this.overPanel, this.pausePanel, this.confirmPanel]) this.sizePanel(pane);
        if (Math.abs(this.W - oldW) > 0.05) {
            const shift = (this.W - oldW) / 2;
            const move = (node: Node, x: number): void => node.setPosition(node.position.x + x, node.position.y, 0);
            for (const label of [this.tutLabel, this.hud.dist, this.hud.place, this.hud.chaser, this.hud.companion]) move(label.node, -shift);
            move(this.hud.coins.node, shift); move(this.soundButton.node.parent!, shift);
            move(this.pauseButton.node.parent!, shift); move(this.controlGuard, shift);
            this.hudPen.W = this.toastPen.W = this.overPen.W = this.W;
            this.rebuildMenus();
            if (this.toastLabel.string) this.drawToast();
        } else this.updateCover();
        if (Math.abs(worldW - oldWorldW) > 0.05 && (this.state === 'paused' || this.state === 'over')) this.view.draw(this.sim, []);
    }

    onDestroy(): void {
        this.daily.flush();
        this.trialRequest++;
        this.rewardFor = null;
        this.sounds.dispose();
        view.off('canvas-resize', this.resizeViewport, this);
        view.off('design-resolution-changed', this.resizeViewport, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
        game.off(Game.EVENT_HIDE, this.onHide, this);
        globalThis.removeEventListener?.('blur', this.onWindowBlur);
        game.off(Game.EVENT_SHOW, this.onShow, this);
    }

    update(rawDt: number): void {
        const frameMs = rideClockMs();
        const dt = Math.max(0, Math.min(0.1, rawDt));
        if (this.state === 'menu') {
            this.shopDateCheck -= dt;
            if (this.shopDateCheck <= 0) {
                this.shopDateCheck = 1;
                this.refreshDailyBoard();
                if (this.menuPanel.active) this.refreshTrialAvailability();
            }
            if (this.menuPanel.active) {
                this.menuT += dt;
                this.tryT -= dt;
                if (this.tryT <= 0) { this.tryBike = null; this.tryOutfit = null; this.tryPet = null; }
                this.drawMenuPreview(this.menuT);
            }
            this.drawConfetti(dt);
            this.stepToast(dt);
            return;
        }
        if (this.state === 'paused') return;
        if (this.state === 'over') {
            this.shopDateCheck -= dt;
            if (this.shopDateCheck <= 0) {
                this.shopDateCheck = 1;
                if (this.resultsDay !== todayString()) this.drawDailyResults();
            }
            if (this.countT < .9) {
                this.countT = Math.min(.9, this.countT + dt);
                const k = this.countT / .9;
                this.overBig.string = Math.round(this.countTarget * (1 - Math.pow(1 - k, 3))) + ' ' + t('hud.unit');
            }
            this.stepToast(dt);
            return;
        }
        const s = this.sim;
        if (this.state === 'running') this.stepRunning(dt, frameMs);
        else if (this.state === 'dying') this.stepDying(dt);
        this.view.running = this.state === 'running';
        this.view.dying = this.state === 'dying';
        this.view.update(dt, s);
        const canTeach = this.state === 'running' && this.toastT <= 0 && this.bannerT >= 2.4;
        const hints = canTeach ? this.hints(s) : [];
        this.view.draw(s, hints);
        if (this.hudLayer.active) this.drawHud(s, dt, canTeach && !hints.length);
        this.stepToast(dt);
    }

    private stepToast(dt: number): void {
        if (this.toastT <= 0) return;
        this.toastT -= dt;
        if (this.toastT <= 0) this.toastLabel.string = '';
        this.drawToast();
    }

    // ------------------------------------------------------------ 输入
    private onTouchStart(e?: EventTouch): void {
        if (this.state !== 'running' || this.ridePointer !== null) return;
        this.keyboardHints = false;
        this.ridePointer = e?.getID() ?? 0;
        this.rideInput.setHeld(this.sim, true);
    }

    private onTouchEnd(e?: EventTouch): void {
        if (this.ridePointer !== (e?.getID() ?? 0)) return;
        this.ridePointer = null;
        if (!this.downKeys.has(KeyCode.SPACE) && !this.downKeys.has(KeyCode.ARROW_UP)) this.rideInput.setHeld(this.sim, false);
    }

    private onKeyDown(e: EventKeyboard): void {
        const k = e.keyCode;
        if (this.downKeys.has(k)) return;
        this.downKeys.add(k);
        if (k === KeyCode.SPACE || k === KeyCode.ARROW_UP) {
            this.keyboardHints = true;
            if (this.state === 'paused') this.setPaused(false);
            else if (this.state === 'running') this.rideInput.setHeld(this.sim, true);
        } else if (k === KeyCode.KEY_P || k === KeyCode.ESCAPE) this.setPaused(this.state === 'running');
    }

    private onKeyUp(e: EventKeyboard): void {
        this.downKeys.delete(e.keyCode);
        if (this.state === 'running' && this.ridePointer === null && !this.downKeys.has(KeyCode.SPACE) && !this.downKeys.has(KeyCode.ARROW_UP)) this.rideInput.setHeld(this.sim, false);
    }

    private onHide(): void {
        this.daily.flush();
        this.ridePointer = null; this.downKeys.clear();
        this.sounds.setHidden(true);
        this.setPaused(true); // App 退到后台: 自动暂停
    }
    private onShow(): void {
        this.sounds.setHidden(false);
        if (this.state === 'menu') this.refreshDailyBoard();
        if (this.state === 'over' && this.resultsDay !== todayString()) this.drawDailyResults();
        if (this.menuPanel.active) this.refreshTrialAvailability();
    }

    // ------------------------------------------------------------ 流程
    private resetRidePresentation(): void {
        this.rideInput.reset();
        this.lastRunX = this.sim.x;
        const v = this.view;
        resetRideCamera(v, this.sim); resetStone(v, this.sim, PLAYER_SCREEN_X);
        v.scrollX = this.sim.x - PLAYER_SCREEN_X;
        v.shake = v.flash = v.dazeT = v.crashT = v.landT = v.fallT = 0;
        v.tuck = v.airPose = v.trumpetT = v.boostT = v.elephantWalk = 0;
        v.eaglePerchedAt = v.eagleBoardAt = v.elephantBoardAt = -Infinity;
        v.squashed = false; v.wreck = null; v.hopIn = null;
        v.rideRotation = {}; v.pickup = v.seatSample = v.eagleLanding = v.elephantPilot = undefined;
        v.particles = []; v.floaters = []; v.rings = []; v.trail = []; v.runaways = [];
        this.dailyNotices = []; this.dailyNoticeTime = 0; this.dailyMessage.string = '';
        this.flyCoins = []; this.bannerT = 99; this.bannerLabel.string = '';
        this.toastT = 0; this.toastLabel.string = ''; this.drawToast();
    }

    private startRun(replaySeed?: number, trialBike?: BikeId): void {
        this.trialRequest++;
        this.pendingTrial = undefined;
        this.trialBike = trialBike;
        this.daily.startRun();
        this.rewardLayer.active = false;
        this.confettiBits = []; this.menuFlights = [];
        const bikeId = trialBike ?? (this.wallet.ownedBikes.includes(this.wallet.equippedBike) ? this.wallet.equippedBike : 'starter');
        const seed = replaySeed ?? this.selectedSeed ?? (this.fixedSeed || ((Math.random() * 1e9) >>> 0));
        this.ridePointer = null; this.downKeys.clear();
        this.sim = new GameSim({ seed, bikeId });
        this.catHints = new CatJumpHints(!!this.tutorial.catHintShown);
        this.resetRidePresentation();
        if (trialBike) {
            this.bannerT = 0;
            this.bannerLabel.string = t('trial.start') + '\n' + t('trial.bike', { name: bikeName(trialBike) });
        }
        this.view.best = this.best;
        this.view.wear = { ...this.wallet.equippedCosmetics };
        this.startBest = this.best; this.voluntarilyEnded = false; this.rewardFor = null;
        this.credited = 0; this.doubled = false; this.lastTier = 0;
        this.hintShown.clear();
        this.trailhead.active = false; this.menuPanel.active = false; this.overPanel.active = false; this.pausePanel.active = false;
        this.state = 'running';
        this.sounds.setActive(true);
        this.hudLayer.active = true;
        this.bestPassed = false;
    }

    private stepRunning(dt: number, frameMs: number): void {
        const px0 = this.lastRunX;
        const events = this.rideInput.frame(this.sim, dt, frameMs);
        this.lastRunX = this.sim.x;
        this.sounds.updateEngine(this.sim);
        this.sounds.events(events, this.sim.time);
        this.dailyNotices.push(...this.daily.advance(events, this.sim.distanceM));
        this.haptics.events(events);
        for (const e of events) this.onSimEvent(e);
        // 车轮贴着障碍越过时只留下火花。
        const s = this.sim;
        if (!s.grounded && s.canFlip && !s.hasAnimal('cat') && !s.hasAnimal('dog')) {
            for (const o of s.map.obstacles) {
                if (o.hit || o.k === 'mud' || o.k === 'vine' || !(o.x > px0 && o.x <= s.x)) continue;
                const clear = s.groundY(o.x) - OBSTACLES[o.k].h - s.y;
                if (clear >= 0 && clear < 70) this.view.spark(s.x, s.y - 10, 8, '#9be8ff');
            }
        }
        // 越过自己的最佳纪录时: 弹“新纪录！”缎带 + 撒金光, 每局一次
        if (!this.bestPassed && this.best >= 30 && s.distanceM > this.best) {
            this.bestPassed = true;
            if (this.toastT <= 0) { this.bannerT = 0; this.bannerLabel.string = t('banner.newBest'); }
            this.view.spark(s.x, s.y - 40, 26, '#ffe066');
        }
        const tier = tierIndexForDistance(this.sim.distanceM);
        if (tier > this.lastTier) { this.lastTier = tier; this.view.boostT = 1.4; this.view.shake = Math.max(this.view.shake, 3); }
    }

    private onSimEvent(e: SimEvent): void {
        this.view.onEvent(e, this.sim);
        this.catHints.observe(this.sim,e);
        if (learnRideControl(this.tutorial, e)) this.saveTutorial();
        const notice = rideEventNotice(e);
        if (notice) {
            this.bannerT = 99;
            this.toast(notice, 1.3);
        }
        switch (e.type) {
            case 'coin': { const [x, y] = this.view.worldToScreen(this.sim, e.x, e.y); this.flyCoins.push({ x0: (x - this.uiLeft) / this.uiScale, y0: (y - this.uiTop) / this.uiScale, t: 0 }); break; }
            case 'die': this.startDying(); break;
            default: break;
        }
    }

    private startDying(): void {
        this.state = 'dying';
        this.sounds.setDying();
        this.dieT = 0;
        this.view.squashed = false;
        this.view.shake = this.sim.dieCause === 'gap' ? 6 : 10;
        if (this.sim.dieCause === 'obstacle') { this.view.crashT = 0.8; this.view.dust(this.sim.x + 10, this.sim.y, 16, '#bda57c'); }
    }

    /** 结束动画: 掉崖继续往下掉; 否则巨石从后面加速滚上来碾过去 + 尘土 + 震屏 + 闪白。 */
    private stepDying(dt: number): void {
        this.dieT += dt;
        this.sim.step(dt);
        if (this.sim.dieCause === 'gap') {
            if (!this.view.wreck) { this.view.startWreck(this.sim, true); this.view.squashed = true; }
            this.view.stepWreck(dt);
            if (this.dieT > 1.0) this.showOver();
            return;
        }
        this.view.stepWreck(dt);
        const v = 650 + this.dieT * 1400;
        this.view.boulderVisX += v * dt;
        this.view.boulderRoll += (v * dt) / 56;
        if (!this.view.squashed && this.view.boulderVisX >= PLAYER_SCREEN_X - 20) {
            this.sounds.crush();
            this.haptics.crush();
            this.view.squashed = true;
            this.view.shake = 22; this.view.flash = 0.18;
            this.view.dust(this.sim.x, this.sim.y - 10, 40, '#c9b18a');
            this.view.debris(this.sim.x, this.sim.y, 10, [this.sim.bike.color, '#333333'], 20, 40);
            this.view.startWreck(this.sim, false); // 人和车被撞飞
        }
        if (this.dieT > 1.8) this.showOver();
    }

    private showOver(): void {
        this.daily.flush();
        const entering = this.state !== 'over';
        this.state = 'over'; this.sounds.setActive(false); this.hudLayer.active = false;
        if (entering) { this.toastT = 0; this.toastLabel.string = ''; this.drawToast(); }
        // 本局金币先进钱包; 复活时扣回来, 最后结算再加(不会重复加)。
        this.wallet.coins += this.sim.runCoins - this.credited;
        this.credited = this.sim.runCoins;
        const d = Math.floor(this.sim.distanceM);
        const newBest = d > this.startBest;
        if (d > this.best) { this.best = d; try { sys.localStorage.setItem('jungle-moto-best', String(d)); } catch { /* session-only */ } }
        SaveData.save(this.wallet);
        const why = t('over.why.' + (this.voluntarilyEnded ? 'quit' : this.sim.dieCause === 'gap' ? 'gap' : this.sim.dieCause === 'obstacle' ? 'obstacle' : 'chaser'));
        const next = this.trialBike ? this.sim.bike : BIKES.find((b) => !this.wallet.ownedBikes.includes(b.id));
        this.overTitle.string = newBest ? t('over.newBest') : why;
        if (entering) { this.overBig.string = '0 ' + t('hud.unit'); this.countTarget = d; this.countT = 0; } // 距离从 0 滚到最终值
        this.overText.string = (newBest ? why + ' · ' : '') + t('over.summary', { coins: this.sim.runCoins, wallet: this.wallet.coins, best: this.best });
        this.overGoal.string = !next ? t('over.allBikes') : this.wallet.coins >= next.price ? tPlain('over.goalReady', { name: bikeName(next.id) }) : tPlain('over.goalNeed', { name: bikeName(next.id), n: next.price - this.wallet.coins });
        if (this.trialBike && next) this.overGoal.string = t(this.wallet.coins >= next.price ? 'trial.ready' : 'trial.goal', { name: bikeName(next.id), n: Math.max(0, next.price - this.wallet.coins) });
        this.resultGarage.string = t(this.trialBike ? 'trial.garage' : 'over.garage');
        this.drawDailyResults();
        this.drawOverCard(next ? Math.min(1, this.wallet.coins / next.price) : 1);
        if (entering) this.drawArrivalPostcard();
        this.refreshRewardButtons();
        this.seedButton.string = t('over.sameTrail', { seed: this.sim.seed });
        this.overPanel.active = true;
    }

    private refreshRewardButtons(loading?: 'revive' | 'double'): void {
        const revive = !this.voluntarilyEnded && this.sim.canRevive;
        const double = !this.doubled && this.sim.runCoins > 0;
        this.reviveBtn.string = loading === 'revive' ? t('ad.playing') : t(revive ? 'over.revive' : this.voluntarilyEnded ? 'over.quitNoRevive' : 'over.revived');
        this.doubleBtn.string = loading === 'double' ? t('ad.playing') : this.doubled ? t('over.doubled') : t('over.double', { n: this.sim.runCoins });
        for (const [label, enabled, bg, ink] of [
            [this.reviveBtn, revive && !loading, '#f5bf65', '#302919'],
            [this.doubleBtn, double && !loading, '#355448', '#fff0d0'],
        ] as const) {
            const button = label.node.parent!;
            if (enabled) this.disabledButtons.delete(button); else this.disabledButtons.add(button);
            label.color = new Color().fromHEX(enabled ? ink : '#b2bfaf');
            const p = new Pen(button.getComponent(Graphics)!); p.W = p.H = 0;
            p.clear(); p.fill = enabled ? bg : '#2e463c';
            p.roundRect(-110, -25, 220, 50, 18); p.doFill();
        }
    }

    private async watchReward(kind: 'revive' | 'double'): Promise<void> {
        if (this.state !== 'over' || this.rewardFor) return;
        if (kind === 'revive' ? this.voluntarilyEnded || !this.sim.canRevive : this.doubled || !this.sim.runCoins) return;
        const run = this.sim;
        this.rewardFor = run;
        this.refreshRewardButtons(kind);
        const watched = await TikTokMinis.showRewardedVideoAd(this.rewardedAdUnitId).catch(() => false);
        if (this.rewardFor !== run || this.sim !== run || this.state !== 'over') return;
        this.rewardFor = null;
        this.refreshRewardButtons();
        if (!watched) { this.toast(t(kind === 'revive' ? 'ad.notFinishedRevive' : 'ad.notFinishedDouble')); return; }
        if (kind === 'double') {
            this.doubled = true;
            this.wallet.coins += run.runCoins;
            SaveData.save(this.wallet);
            this.showOver();
            return;
        }
        if (!run.revive()) return;
        this.wallet.coins -= this.credited; this.credited = 0; SaveData.save(this.wallet);
        this.resetRidePresentation();
        this.rideInput.resume();
        this.overPanel.active = false; this.hudLayer.active = true;
        this.state = 'running';
        this.sounds.setActive(true);
    }

    private showMenu(garage = false): void {
        this.trialRequest++;
        this.pendingTrial = undefined;
        this.rewardFor = null;
        this.sounds.setActive(false);
        this.state = 'menu'; this.hudLayer.active = false;
        this.overPanel.active = false; this.pausePanel.active = false;
        this.menuPanel.active = garage; this.trailhead.active = !garage;
        this.rewardLayer.active = true;
        this.dailyVersion = ''; this.refreshDailyBoard();
        this.trailRecord.string = this.best ? t('menu.record', { n: this.best }) : '';
        this.view.squashed = false;
        if (garage) this.refreshShop();
    }

    private setPaused(p: boolean): void {
        if (p && this.state === 'running') {
            this.daily.flush();
            this.rideInput.pause(this.sim);
            this.ridePointer = null;
            this.downKeys.clear();
            this.state = 'paused';
            this.hudLayer.active = false;
            this.sounds.setActive(false);
            this.pausePanel.active = true;
            this.pauseStats.string = t('pause.stats', { m: Math.floor(this.sim.distanceM), coins: this.sim.runCoins, zone: zoneName(ZONES[this.sim.zoneIndex].id) });
        } else if (!p && this.state === 'paused') {
            this.rideInput.resume();
            this.state = 'running';
            this.sounds.setActive(true);
            this.hudLayer.active = true;
            this.pausePanel.active = false;
        }
    }

    // ------------------------------------------------------------ 新手提示
    private saveTutorial(): void {
        try { sys.localStorage.setItem('jungle-moto-tutorial-v1', JSON.stringify(this.tutorial)); } catch { /* session-only */ }
    }

    private hints(s: GameSim): TrailHint[] {
        const hint = nearestTrailHint(s, this.hintSeen, this.hintShown, () => {
            try { sys.localStorage.setItem('jungle-moto-hints-v1', JSON.stringify(this.hintSeen)); } catch { /* session-only */ }
        });
        return hint ? [hint] : [];
    }

    private labelWidth(label: Label): number {
        const cached = this.measuredLabels.get(label);
        if (cached?.text === label.string) return cached.width;
        label.updateRenderData(true);
        const width = label.node.getComponent(UITransform)!.width;
        this.measuredLabels.set(label, { text: label.string, width });
        return width;
    }

    private drawHud(s: GameSim, dt: number, canTeach: boolean): void {
        const p = this.hudPen;
        p.clear();
        const plate = (x: number, y: number, width: number, height: number): void => {
            p.fill = 'rgba(20,43,36,.88)'; p.roundRect(x, y, width, height, 6); p.doFill();
        };
        this.hud.dist.string = Math.floor(s.distanceM) + ' ' + t('hud.unit');
        this.hud.place.string = t('hud.areaTier', { zone: zoneName(ZONES[s.zoneIndex].id), tier: tierName(tierIndexForDistance(s.distanceM)) });
        const meterWidth = Math.max(this.labelWidth(this.hud.dist), this.labelWidth(this.hud.place)) + 21;
        plate(16, 14, meterWidth, 59);
        this.hud.best.string = this.best > 0 ? t('hud.best', { m: this.best }) : '';
        let leftEdge = 16 + meterWidth;
        if (this.hud.best.string) {
            const bestWidth = this.labelWidth(this.hud.best) + 18;
            plate(25 + meterWidth, 14, bestWidth, 29);
            leftEdge = 25 + meterWidth + bestWidth;
            this.hud.best.node.setPosition(34 + meterWidth - this.W / 2, this.H / 2 - 29, 0);
        }

        this.hud.coins.string = String(s.runCoins);
        const coinX = this.W - 169 - this.labelWidth(this.hud.coins);
        plate(coinX - 14, 14, this.W - 131 - coinX + 14, 37);
        for (const c of this.flyCoins) {
            c.t += dt / 0.5;
            const k = Math.min(1, c.t), ease = k * k * (3 - 2 * k);
            const x = c.x0 + (coinX - c.x0) * ease, y = c.y0 + (32 - c.y0) * ease - Math.sin(k * Math.PI) * 60;
            p.save(); p.translate(x, y); p.scale(0.8 - k * 0.25, 0.8 - k * 0.25); drawCoinArt(this.hudArt, this.view.time, c.x0); p.restore();
        }
        if (this.flyCoins.some(c => c.t >= 1)) this.hudCoinBump = 1;
        this.flyCoins = this.flyCoins.filter(c => c.t < 1);
        this.hudCoinBump = Math.max(0, this.hudCoinBump - dt * 5);
        p.save(); p.translate(coinX, 32); const k = 0.73 + this.hudCoinBump * .22; p.scale(k, k); drawCoinArt(this.hudArt, 0, 0); p.restore();
        this.hud.chaser.string = t(s.chaser.warned ? 'hud.pursuit' : 'hud.safety');
        const bx = 18, by = this.H - 20, bw = 155;
        p.fill = 'rgba(26,30,24,.75)'; p.roundRect(bx, by, bw, 9, 3); p.doFill();
        const pct = Math.max(0, Math.min(1, s.chaser.distance / 320));
        if (pct > 0.01) { p.fill = s.chaser.warned ? '#fb9676' : '#b4d48c'; p.roundRect(bx + 1, by + 1, (bw - 2) * pct, 7, 2.5); p.doFill(); }
        this.hud.companion.string = companionStatus(s);
        if (this.hud.companion.string) {
            const width = this.labelWidth(this.hud.companion);
            const scale = Math.min(1, Math.max(1, this.W - 225) / width);
            this.hud.companion.node.setScale(scale, scale, 1);
            plate(191, this.H - 35, width * scale + 20, 27);
        }

        this.tutLabel.string = canTeach ? controlTip(s, this.tutorial, this.keyboardHints, this.catHints.available) : '';
        if (this.tutLabel.string) {
            if (this.catHints.markShown()) {
                this.tutorial.catHintShown = true;
                this.saveTutorial();
            }
            const width = this.labelWidth(this.tutLabel) + 26;
            plate(17, this.H - 111, width, 32);
        }
        this.dailyNoticeTime -= dt;
        if (this.dailyNoticeTime <= 0) {
            const done = this.dailyNotices.shift();
            this.dailyMessage.string = done ? t('dailyTasks.complete', { name: t(done.key, { n: done.target }) }) : '';
            if (done) this.dailyNoticeTime = 2.2;
        }
        if (this.dailyMessage.string) {
            const w = Math.min(this.W - 48, this.labelWidth(this.dailyMessage) + 24);
            plate((this.W - w) / 2, this.H - 78, w, 28);
        }
        this.bannerT += dt;
        const lab = this.bannerLabel;
        lab.node.active = !!lab.string && this.bannerT < 2.4;
        if (lab.node.active) {
            const width = this.labelWidth(lab) + 30;
            p.alpha = Math.max(0, Math.min(1, this.bannerT / 0.15, (2.4 - this.bannerT) / 0.35));
            const x = (this.W - width) / 2;
            const crowded = x < leftEdge + 8 || x + width > coinX - 22;
            const tall = lab.string.includes('\n');
            const y = crowded ? (tall ? 106 : 94) : (tall ? 38 : 28);
            lab.node.setPosition(0, this.H / 2 - y, 0);
            const height = tall ? 58 : 34;
            plate(x, y - height / 2, width, height);
            lab.color = new Color(255, 230, 174, Math.round(p.alpha * 255)); p.alpha = 1;
        }
    }
    /** 提示条: 游戏里在顶部, 菜单 / 结算里放到底部(不挡车库分页和按钮)。 */
    private drawToast(): void {
        const p = this.toastPen;
        p.clear();
        if (!this.toastLabel.string) return;
        const low = this.state === 'menu' || this.state === 'over';
        const y = this.trailhead.active ? 70 : low ? this.H - 34 : 70;
        const w = this.labelWidth(this.toastLabel) + 32;
        p.fill = low ? 'rgba(30,20,0,.88)' : 'rgba(16,40,26,.8)';
        p.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15); p.doFill();
        if (low) { p.strokeStyle = 'rgba(255,210,63,.6)'; p.lineWidth = 2; p.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15); p.doStroke(); }
        this.toastLabel.node.setPosition(0, this.H / 2 - y, 0);
    }

    /** 买到东西: 卡片上撒一把彩纸(画在菜单面板最上层)。 */
    private drawConfetti(dt: number): void {
        const p = this.confettiPen;
        p.W = this.W; p.H = this.H;
        p.clear();
        for (const coin of this.menuFlights) {
            coin.time += dt;
            if (coin.time < 0) continue;
            const k = Math.min(1, coin.time / .64);
            p.save(); p.translate(coin.x + (coin.dx - coin.x) * k, coin.y + (coin.dy - coin.y) * k - Math.sin(k * Math.PI) * 55);
            p.scale(.62, .62); drawCoinArt(this.confettiArt, k, coin.x); p.restore();
        }
        this.menuFlights = this.menuFlights.filter(c => c.time < .64);
        for (const q of this.confettiBits) {
            q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; q.r += q.vr * dt; q.life -= dt;
            p.alpha = Math.max(0, Math.min(1, q.life / 0.3));
            p.save(); p.translate(q.x, q.y); p.rotate(q.r); p.fillRect(-4, -2.5, 8, 5, q.c); p.restore();
        }
        p.alpha = 1;
        this.confettiBits = this.confettiBits.filter((q) => q.life > 0);
    }
    private confetti(x: number, y: number): void {
        const colors = ['#ffd23f', '#ff5fa2', '#7ddc5a', '#5ab4ff', '#ffffff'];
        for (let i = 0; i < 22; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 220 + Math.random() * 260;
            this.confettiBits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 20, c: colors[i % colors.length], life: 0.9 + Math.random() * 0.4 });
        }
    }

    private toast(msg: string, sec = 1.8): void {
        this.toastLabel.string = msg;
        this.toastT = sec;
    }

    private label(parent: Node, str: string, size: number, x: number, y: number, color: string, align: 'left' | 'center' | 'right' = 'center'): Label {
        const n = makeNode('label', parent);
        const l = n.addComponent(Label);
        l.string = str;
        l.fontSize = size;
        l.lineHeight = size + 6;
        l.isBold = true;
        l.color = new Color().fromHEX(color);
        l.horizontalAlign = align === 'left' ? Label.HorizontalAlign.LEFT : align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
        n.getComponent(UITransform)?.setAnchorPoint(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
        n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
        return l;
    }

    private fitLabel(label: Label, width: number): void {
        // Thai vowel and tone marks share glyph space. Let the font measure the rendered line.
        label.overflow = Label.Overflow.SHRINK; label.enableWrapText = false;
        const height = label.string.split('\n').length * label.lineHeight + 6;
        label.node.getComponent(UITransform)!.setContentSize(width, height);
    }

    /** 圆角按钮(Graphics 背景 + Label), 点一下触发 onTap。x, y 是按钮中心的屏幕坐标。 */
    private button(parent: Node, str: string, x: number, y: number, w: number, h: number, bg: string, fg: string, onTap: () => void): Label {
        const n = makeNode('btn', parent, w, h);
        n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
        const pen = new Pen(n.addComponent(Graphics));
        pen.W = 0; pen.H = 0; // 本地坐标以按钮中心为原点
        pen.fill = bg;
        pen.roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 18)); // 高的卡片用小圆角，矮的按钮是胶囊形
        pen.doFill();
        const ln = makeNode('text', n);
        const l = ln.addComponent(Label);
        const lines = str.split('\n').length;
        l.string = str; l.fontSize = Math.min(18, Math.floor(h * 0.8 / lines) - 2);
        l.lineHeight = l.fontSize + 4; l.isBold = true;
        this.fitLabel(l, w - 16);
        l.color = new Color().fromHEX(fg);
        n.on(Node.EventType.TOUCH_END, () => {
            if (this.pendingTrial || this.disabledButtons.has(n)) return;
            onTap();
        }, this);
        return l;
    }

    private panel(name: string): Node {
        const n = makeNode(name, this.controls);
        n.addComponent(Graphics);
        this.sizePanel(n);
        // 吞掉点击, 不让点穿到游戏
        n.on(Node.EventType.TOUCH_START, () => undefined, this);
        n.active = false;
        return n;
    }

    private sizePanel(n: Node): void {
        const w = this.fullPanelWidth, h = this.fullPanelHeight;
        n.getComponent(UITransform)!.setContentSize(w, h);
        const pen = new Pen(n.getComponent(Graphics)!); pen.W = pen.H = 0;
        pen.clear(); pen.fillRect(-w / 2, -h / 2, w, h, n.name === 'Menu' ? '#142c25' : 'rgba(10,25,23,.62)');
    }

    private buildMenu(m = this.panel('Menu')): void {
        this.menuPanel = m;
        const cx = this.W / 2;
        const left = cx - Math.min(this.W*.19,170);
        this.button(m, '‹ ' + t('menu.trailhead'), Math.max(73,this.W*.094), 40, 132, 39, '#345246', '#f7e5bc', () => this.showMenu());
        this.label(m, t('menu.garage'), 32, left, 66, '#fff3ce');
        this.button(m, t('menu.start'), left, 157, 178, 49, '#f6bf60', '#302919', () => this.startRun());
        this.menuCoins = this.label(m, '', 16, left, 209, '#ffedc7');
        this.shopRow = makeNode('Shop', m);
        this.dailyShop = makeNode('GarageTasks', m);
    }

    private refreshDailyBoard(): void {
        const garage = this.menuPanel.active, cards = this.daily.cards();
        const version = [garage, this.W, this.wallet.coins, ...cards.map(c => [c.id, c.target, c.value, c.claimed].join('/'))].join('|');
        if (version === this.dailyVersion) return;
        this.dailyVersion = version;
        const parent = garage ? this.dailyShop : this.dailyHome;
        parent.destroyAllChildren();
        const x = garage ? this.W * .7 : Math.max(16, this.W * .035);
        const y = garage ? 14 : 428;
        const width = garage ? this.W * .285 : this.W - x * 2;
        const panel = new Pen(makeNode('TaskPanel', parent).addComponent(Graphics));
        panel.W = this.W; panel.H = this.H;
        panel.fill = garage ? '#203e33' : 'rgba(19,44,36,.94)';
        panel.roundRect(x, y, width, garage ? 210 : 102, 8); panel.doFill();
        this.label(parent, t('dailyTasks.title'), garage ? 16 : 14, x + 12, y + 16, '#f7d99b', 'left');
        if (!garage) this.label(parent, t('menu.myCoins', { n: this.wallet.coins }), 13, x + width - 12, y + 16, '#ffe3a0', 'right');
        const column = garage ? width : width / 3;
        cards.forEach((card, i) => {
            const left = x + (garage ? 0 : i * column) + 12;
            const top = y + 32 + (garage ? i * 57 : 0);
            const name = this.label(parent, t(card.key, { n: card.target }), 15, left, top + 11, '#f3ebcf', 'left');
            this.fitLabel(name, column - 24);
            const progress = this.label(parent, card.value + '/' + card.target + '  ·  ' + t('shop.price', { n: card.reward }), 13, left, top + 33, '#d3d9ad', 'left');
            const complete = card.value >= card.target;
            this.fitLabel(progress, column - (complete ? 98 : 24));
            if (complete) {
                const cx = left + column - 58, cy = top + 33;
                if (card.claimed) {
                    this.fitLabel(this.label(parent, t('dailyTasks.claimed'), 13, cx, cy, '#b1c5a7'), 72);
                } else {
                    const button = this.button(parent, t('dailyTasks.claim'), cx, cy, 74, 29, '#e7bb72', '#302919', async () => {
                        const reward = await this.daily.claimOnce(card.id);
                        if (this.state !== 'menu' || !this.rewardLayer.activeInHierarchy) return;
                        this.refreshDailyBoard();
                        if (this.menuPanel.active) this.refreshShop();
                        if (!reward || parent !== (this.menuPanel.active ? this.dailyShop : this.dailyHome)) return;
                        this.confetti(cx, cy);
                        const dx = garage ? this.W/2 + this.menuCoinIcon!.position.x : x + width - 28;
                        const dy = garage ? 209 : y + 16;
                        for (let j = 0; j < 5; j++) this.menuFlights.push({ x: cx, y: cy, dx, dy, time: -j * .055 });
                    });
                    button.fontSize = 13;
                }
            }
            if (i < 2) {
                if (garage) panel.line(left, top + 53, x + width - 12, top + 53, '#3c5748', 1);
                else panel.line(left + column - 12, top + 2, left + column - 12, top + 48, '#3c5748', 1);
            }
        });
    }

    private drawDailyResults(): void {
        this.resultsDay = todayString();
        const changes = this.daily.changes(), cx = this.W / 2;
        this.dailyResult.destroyAllChildren();
        if (!changes.length) return;
        this.label(this.dailyResult, t('dailyTasks.runTitle'), 12, cx, 239, '#d8d3a7');
        const width = 462 / changes.length;
        changes.forEach(({ card, delta }, i) => {
            const text = t(card.key, { n: card.target }) + '  +' + delta;
            const label = this.label(this.dailyResult, text, 13, cx - 231 + (i + .5) * width, 260, '#dcf1be');
            this.fitLabel(label, width - 8);
        });
    }

    private rebuildMenus(): void {
        this.menuPanel.destroyAllChildren(); this.trailhead.destroyAllChildren();
        this.previewNode = null; this.menuCoinIcon = null; this.dailyVersion = '';
        this.buildMenu(this.menuPanel); this.buildTrailhead(this.trailhead);
        this.trailRecord.string = this.best ? t('menu.record', { n: this.best }) : '';
        if (this.menuPanel.active) this.refreshShop();
        if (this.state === 'menu') this.refreshDailyBoard();
    }

    private chooseLanguage(lang: Lang): void {
        const changed = getLang() !== lang;
        saveLanguage(sys.localStorage, lang);
        this.languageOverride = undefined;
        if (changed) {
            setLang(lang);
            this.rebuildMenus();
            this.overPanel.destroyAllChildren(); this.overArt = null; this.buildOver(this.overPanel);
            this.confirmPanel.destroyAllChildren(); this.buildConfirm(this.confirmPanel);
            this.pausePanel.destroyAllChildren(); this.buildPause(this.pausePanel);
            this.toastLabel.string = ''; this.toastT = 0; this.drawToast();
        }
        this.onLanguageSelected?.();
    }

    private buildTrailhead(panel = this.panel('Trailhead')): void {
        this.trailhead = panel;
        const pic = makeNode('TrailheadArt', panel);
        this.cover = pic.addComponent(Sprite);
        this.cover.sizeMode = Sprite.SizeMode.CUSTOM;
        this.updateCover();
        const x = Math.max(30, this.W * 0.069);
        this.label(panel, t('menu.location'), 16, x, 134, '#f7daa2', 'left');
        const title = this.label(panel, t('game.title'), Math.min(72, this.W * 0.077), x - 3, 198, '#fff2ce', 'left');
        this.fitLabel(title, Math.min(this.W - x * 2, 550));
        const right = this.W - 20;
        const picker = new Pen(makeNode('LanguageBackground', panel).addComponent(Graphics));
        picker.W = this.W; picker.H = this.H; picker.fill = 'rgba(21,47,38,.94)';
        picker.roundRect(right - 285, 13, 289, 52, 20); picker.doFill();
        this.fitLabel(this.label(panel, t('language.label'), 15, right - 205, 39, '#fff2ce', 'right'), 70);
        for (const [i, lang] of (['th', 'en'] as const).entries()) {
            const active = getLang() === lang;
            this.button(panel, t('language.' + lang), right - 147 + i * 100, 39, 94, 44,
                active ? '#f6bf60' : '#254238', active ? '#302919' : '#fff2d4', () => this.chooseLanguage(lang));
        }
        this.button(panel, '▶  ' + t('menu.ride'), x + 75, 343, 150, 54, '#f6bf60', '#302919', () => this.startRun());
        this.button(panel, t('menu.garage'), x + 215, 343, 104, 54, '#345246', '#fff2d4', () => this.showMenu(true));
        this.label(panel, t(this.keyboardHints ? 'menu.keys' : 'menu.controls'), 15, x, 396, '#f0e8d1', 'left');
        this.trailRecord = this.label(panel, '', 14, x, 102, '#efd298', 'left');
        this.dailyHome = makeNode('TrailheadTasks', panel);
    }

    private updateCover(): void {
        if (!this.cover) return;
        const frame = this.artFrames.find(f => f.name === 'trailhead');
        if (!frame) return;
        this.cover.spriteFrame = frame;
        const scale = Math.max(this.fullPanelWidth / 1600, this.fullPanelHeight / 900);
        this.cover.node.getComponent(UITransform)!.setContentSize(1600 * scale, 900 * scale);
    }

    /** 车库: 三个分页(摩托 / 骑手衣服 / 动物装扮), 每张卡上半是画好的缩略图, 下半是名字和价格。 */
    private async watchTrial(id: BikeId): Promise<void> {
        if (this.pendingTrial || !this.menuPanel.active || !this.trials.available(this.wallet, id)) return;
        const request = ++this.trialRequest;
        this.pendingTrial = id;
        this.refreshShop();
        const current = (): boolean => request === this.trialRequest && this.state === 'menu' && this.menuPanel.active;
        const granted = await this.trials.watch(this.wallet, id, () => TikTokMinis.showRewardedVideoAd(this.rewardedAdUnitId), current);
        if (!current()) return;
        this.pendingTrial = undefined;
        if (granted) this.startRun(undefined, id);
        else {
            this.refreshShop();
            this.toast(t('trial.notFinished'));
        }
    }

    private trialAvailability(): string {
        return BIKES.filter(b => this.trials.available(this.wallet, b.id)).map(b => b.id).join(',');
    }

    private refreshTrialAvailability(): void {
        if (this.trialAvailability() !== this.shopTrialState) this.refreshShop();
    }

    private refreshShop(): void {
        this.shopTrialState = this.trialAvailability();
        this.menuCoins.string = t('menu.myCoins', { n: this.wallet.coins });
        // 金币图标(和游戏里同一枚金币, 不用表情符号: 🪙 在苹果手机上是银色的)
        if (!this.menuCoinIcon) {
            const n = makeNode('coinIcon', this.menuPanel);
            const pen = new Pen(n.addComponent(Graphics)); pen.W = 0; pen.H = 0;
            pen.scale(0.9, 0.9); drawCoinArt(new PenArt(pen), 0, 0);
            this.menuCoinIcon = n;
        }
        const balanceWidth = this.labelWidth(this.menuCoins);
        this.menuCoinIcon.setPosition(this.menuCoins.node.position.x - balanceWidth / 2 - 14, this.menuCoins.node.position.y, 0);
        this.shopRow.destroyAllChildren();
        const w = this.wallet;
        // 分页按钮
        const tabs: [ShopTab, string][] = [['bike', t('tab.bike')], ['rider', t('tab.rider')], ['pet', t('tab.pet')]];
        tabs.forEach(([id, name], i) => {
            const on = this.shopTab === id;
            const tab = this.button(this.shopRow, name, this.W / 2 + (i - 1) * 150, 258, 140, 32, on ? '#ffe9a8' : '#2a3a2e', on ? '#4a2c00' : '#d8f3dc', () => { this.shopTab = id; this.tryT = 0; this.tryBike = null; this.tryOutfit = null; this.tryPet = null; this.refreshShop(); });
            tab.node.parent!.getComponent(UITransform)!.setContentSize(140, 46);
        });
        const bg = (on: boolean, owned: boolean, price: number): string => (on ? '#e8c384' : owned ? '#3b5b49' : w.coins >= price ? '#375545' : '#293c33');
        const status = (on: boolean, owned: boolean, price: number, onText: string): string => (owned ? (on ? onText : t('shop.owned')) : t('shop.price', { n: price }));
        const notEnough = (price: number): void => this.toast(t('shop.notEnough', { n: price - w.coins }));
        const cardW = Math.min(150, (this.W - 60) / 5 - 8);
        const colX = (i: number, n: number): number => this.W / 2 + (i - (n - 1) / 2) * (cardW + 8);
        if (this.shopTab === 'bike') {
            BIKES.forEach((b, i) => {
                const owned = w.ownedBikes.includes(b.id), on = w.equippedBike === b.id, x = colX(i, BIKES.length);
                const lab = this.button(this.shopRow, `${bikeName(b.id)}\n${status(on, owned, b.price, t('shop.equipped'))}`, x, 365, cardW, 158, bg(on, owned, b.price), on ? '#3a2500' : '#ffffff', () => {
                    const equip = (): void => { w.equippedBike = b.id; SaveData.save(w); this.refreshShop(); };
                    if (owned) { equip(); return; }
                    this.tryBike = b.id; this.tryT = 99; // 没买的先在展台上试驾
                    if (w.coins < b.price) {
                        const shortage = t('shop.notEnoughTry', { n: b.price - w.coins });
                        if (this.trials.available(w, b.id)) {
                            this.confirmTitle.string = bikeName(b.id);
                            this.confirmQ.string = t('shop.notEnough', { n: b.price - w.coins });
                            this.confirmAfter.string = '';
                            this.confirmButton.string = t('trial.watch');
                            this.confirmYes = () => void this.watchTrial(b.id);
                            this.confirmPanel.active = true;
                        } else { this.tryT = 3; this.toast(shortage); }
                        return;
                    }
                    this.askBuy(bikeName(b.id), b.price, () => {
                        if (!buyBike(w, b.id)) { notEnough(b.price); return; }
                        this.toast(t('shop.bought', { name: bikeName(b.id) })); this.confetti(x, 330); equip();
                    });
                });
                lab.node.setPosition(0, -12, 0);
                if (!owned) {
                    const available = this.trials.available(w, b.id);
                    const text = this.pendingTrial === b.id ? 'trial.adPlaying' : available ? 'trial.watch' : 'trial.used';
                    const action = this.button(this.shopRow, t(text), x, 422, cardW - 10, 36, available ? '#476c53' : '#344a3a', available ? '#fff1ce' : '#b8c4b4', () => void this.watchTrial(b.id));
                    action.fontSize = 14;
                    if (!available) this.disabledButtons.add(action.node.parent!);
                }
                const [, top, width] = ART_PARTS['bike-' + b.id].vb;
                this.thumb(this.shopRow, x, 353, Math.min((cardW - 12) / width, 63 / -top), (pp, art) => {
                    if (!rigBike(pp, { id: b.id, wheelA: 0.4, bob: 0, compress: 0 })) artBike(art, { color: b.color, id: b.id, wheelA: 0.4, bob: 0 });
                });
            });
            this.label(this.shopRow, t('tabNote.bike'), 12, this.W / 2, 466, '#bfe6c8');
        } else if (this.shopTab === 'rider') {
            // 第一张是默认的橙色 T 恤; 缩略图推近到骑手上半身, 衣服花纹看得清
            const outfits: { id: string | null; price: number }[] = [{ id: null, price: 0 }, ...COSMETICS.filter((c) => c.target === 'rider')];
            outfits.forEach((c, i) => {
                const owned = c.id === null || w.ownedCosmetics.includes(c.id);
                const on = (w.equippedCosmetics['rider'] ?? null) === c.id, x = colX(i, outfits.length);
                const lab = this.button(this.shopRow, `${cosmeticName(c.id)}\n${status(on, owned, c.price, t('shop.wearing'))}`, x, 345, cardW, 118, bg(on, owned, c.price), on ? '#3a2500' : '#ffffff', () => {
                    const done = (): void => { SaveData.save(w); this.refreshShop(); };
                    if (c.id === null || (owned && on)) { delete w.equippedCosmetics['rider']; done(); return; }
                    const id = c.id;
                    if (owned) { w.equippedCosmetics['rider'] = id; done(); return; }
                    this.tryOutfit = id; this.tryT = 99;
                    if (w.coins < c.price) { this.tryT = 3; this.toast(t('shop.notEnoughTry', { n: c.price - w.coins })); return; }
                    this.askBuy(cosmeticName(id), c.price, () => {
                        if (!buyCosmetic(w, id, c.price)) { notEnough(c.price); return; }
                        this.toast(t('shop.bought', { name: cosmeticName(id) })); this.confetti(x, 330);
                        w.equippedCosmetics['rider'] = id; done();
                    });
                });
                lab.node.setPosition(0, -32, 0);
                this.thumb(this.shopRow, x + 3, 351, 1.02, (pp, art) => {
                    const pose = { outfit: c.id, t: 0.3, lean: 0.35, tuck: 0, absorb: 0, flail: 0, mode: 'bike' as const };
                    if (!rigRider(pp, -10, -24, pose)) artRider(art, -10, -24, pose);
                });
            });
            this.label(this.shopRow, t('tabNote.rider'), 12, this.W / 2, 420, '#bfe6c8');
        } else {
            // 动物装扮: 两排, 每张卡画穿着这件装扮的动物
            const pets = COSMETICS.filter((c) => c.target !== 'rider');
            const per = 5, ch = 96;
            pets.forEach((c, i) => {
                const owned = w.ownedCosmetics.includes(c.id), on = w.equippedCosmetics[c.target] === c.id;
                const x = colX(i % per, per), y = 338 + Math.floor(i / per) * (ch + 8);
                const lab = this.button(this.shopRow, `${cosmeticName(c.id)}\n${status(on, owned, c.price, t('shop.wearingPet'))}`, x, y, cardW, ch, bg(on, owned, c.price), on ? '#3a2500' : '#ffffff', () => {
                    this.petPreview = c.target as AnimalId;
                    const done = (): void => { SaveData.save(w); this.refreshShop(); };
                    if (owned) { if (on) delete w.equippedCosmetics[c.target]; else w.equippedCosmetics[c.target] = c.id; done(); return; }
                    this.tryPet = c.id; this.tryT = 99;
                    if (w.coins < c.price) { this.tryT = 3; this.toast(t('shop.notEnoughTry', { n: c.price - w.coins })); return; }
                    const full = cosmeticFullName(c.id, c.target);
                    this.askBuy(full, c.price, () => {
                        if (!buyCosmetic(w, c.id, c.price)) { notEnough(c.price); return; }
                        this.toast(t('shop.bought', { name: full })); this.confetti(x, y);
                        w.equippedCosmetics[c.target] = c.id; done();
                    });
                });
                lab.fontSize = 13; lab.lineHeight = 17;
                lab.node.setPosition(0, -28, 0);
                this.thumb(this.shopRow, x, y + 6, 1, (pp, art) => {
                    if (c.target === 'cat') { pp.scale(1.25, 1.25); if (!rigCat(pp, 1, 'sit', c.id)) drawCat(art, 1, 'sit', c.id); }
                    else if (c.target === 'dog') { pp.scale(1.12, 1.12); if (!rigDog(pp, 1, 'sit', c.id)) drawDog(art, 1, 'sit', c.id); }
                    else if (c.target === 'eagle') { pp.translate(5, -3); pp.scale(.9, .9); if (!rigEagle(pp, 1.2, c.id)) drawEagle(art, 1, 1.2, c.id); }
                    else { pp.scale(0.62, 0.62); if (!rigElephant(pp, 1, 0.3, c.id)) drawElephant(art, 1, 0.3, c.id); }
                });
            });
        }
        this.drawMenuPreview(0);
    }

    /** The garage has its own clipped view onto the valley. Terrain graphics
     * sit over the panorama, with the actor sprites in front of both. */
    private drawMenuPreview(time: number): void {
        if (!this.previewNode) {
            const width = Math.min(306, this.W * .247);
            this.previewNode = makeNode('GarageOverlook',this.menuPanel);
            this.previewNode.setPosition(-this.W * .062, this.H/2-56, 0);
            this.previewNode.setScale(width/260,width/260,1);
            const clip = makeNode('GarageWindow',this.previewNode,260,150);
            const mask = clip.addComponent(Mask); mask.type = Mask.Type.GRAPHICS_STENCIL;
            const frame = new Pen(clip.getComponent(Graphics)!);
            frame.W = frame.H = 0; frame.fill = '#ffffff'; frame.roundRect(0,0,260,150,4); frame.doFill();
            const vista = makeNode('Valley',clip), actors = makeNode('Track',clip);
            this.previewBackdropPen = new Pen(vista.addComponent(Graphics));
            this.previewPen = new Pen(actors.addComponent(Graphics));
            this.previewBackdropPen.W = this.previewBackdropPen.H = 0;
            this.previewPen.W = this.previewPen.H = 0;
            this.previewBackdropSprites = new SpritePainter(this.previewBackdropPen,vista);
            this.previewSprites = new SpritePainter(this.previewPen,actors);
        }
        const bg = this.previewBackdropSprites, pp = this.previewSprites;
        if (this.artFrames.length && !pp.has('bike-starter')) {
            pp.setFrames(this.artFrames); bg.setFrames(this.artFrames);
        }
        this.previewBackdropPen.clear(); this.previewPen.clear();
        bg.begin(); garageValley(bg,time); bg.end();
        pp.begin(); garageTrack(pp.vec,time,this.shopTab !== 'pet');
        garageSurface(pp,time,this.shopTab !== 'pet');
        const trying = this.tryT > 0, w = this.wallet;
        if (this.shopTab === 'pet') {
            const trial = trying && this.tryPet ? COSMETICS.find(c=>c.id===this.tryPet) : undefined;
            const pet = trial?.target && trial.target !== 'rider' ? trial.target : this.petPreview;
            garageAnimal(pp,time,pet,trial?.id ?? w.equippedCosmetics[pet] ?? null);
        } else {
            const id = trying && this.shopTab==='bike' && this.tryBike ? this.tryBike : w.equippedBike;
            const bike = BIKES.find(b=>b.id===id) ?? BIKES[0];
            const outfit = trying && this.shopTab==='rider' && this.tryOutfit ? this.tryOutfit : w.equippedCosmetics.rider ?? null;
            garageMotor(pp,time,bike,outfit,this.shopTab==='rider');
        }
        pp.end();
    }

    /** 车库缩略图: 用跟游戏里同一套零件拼装画法, 画在 (x, y)(屏幕坐标, 角色脚下)。 */
    private thumb(parent: Node, x: number, y: number, scale: number, draw: (pp: SpritePainter, art: PenArt) => void): Node {
        const n = makeNode('thumb', parent);
        n.setPosition(x - this.W / 2, this.H / 2 - y, 0);
        const pen = new Pen(n.addComponent(Graphics));
        pen.W = 0; pen.H = 0;
        pen.scale(scale, scale);
        const pp = new SpritePainter(pen, n);
        pp.setFrames(this.artFrames);
        pp.begin();
        draw(pp, new PenArt(pen));
        pp.end();
        return n;
    }

    private drawArrivalPostcard(): void {
        this.overArt?.destroy();
        const clip = this.overArt = makeNode('RidePostcard', this.overPanel, 122, 84);
        clip.setPosition(-170, this.H / 2 - 108, 0);
        clip.setRotationFromEuler(0, 0, 4);
        clip.addComponent(Mask).type = Mask.Type.GRAPHICS_STENCIL;
        const frame = new Pen(clip.getComponent(Graphics)!);
        frame.W = frame.H = 0; frame.fill = '#ffffff';
        frame.roundRect(-61, -42, 122, 84, 5); frame.doFill();
        const bg = makeNode('Valley', clip, 252, 84);
        const landscape = this.artFrames.find(frame => frame.name === 'vista-' + ZONES[this.sim.zoneIndex].id);
        if (landscape) {
            const image = bg.addComponent(Sprite); image.sizeMode = Sprite.SizeMode.CUSTOM;
            image.spriteFrame = landscape; bg.getComponent(UITransform)!.setContentSize(252, 84);
        }
        const base = makeNode('Rider', clip);
        const pen = new Pen(base.addComponent(Graphics));
        pen.W = 0; pen.H = 0;
        pen.fill = '#977454'; pen.beginPath(); pen.moveTo(-65, 22); pen.lineTo(65, 36);
        pen.lineTo(65, 49); pen.lineTo(-65, 49); pen.closePath(); pen.doFill();
        pen.translate(-8, 28); pen.rotate(.10);
        const size = this.sim.ridingElephant || this.sim.flying ? .44 : .62;
        pen.scale(size, size);
        const actors = new SpritePainter(pen, base); actors.setFrames(this.artFrames);
        actors.begin(); this.view.drawPostcardRider(actors, this.sim); actors.end();
    }

    private buildOver(o = this.panel('Over')): void {
        this.overPanel = o;
        const cx = this.W / 2;
        // 实际区域与骑手插画、大号里程及下一辆车的金币进度。
        const cardNode = makeNode('card', o);
        this.overPen = new Pen(cardNode.addComponent(Graphics));
        this.overPen.W = this.W; this.overPen.H = this.H;
        this.overTitle = this.label(o, '', 18, cx, 68, '#efd19b');
        this.overBig = this.label(o, '', 53, cx + 15, 123, '#fff1d2');
        this.overText = this.label(o, '', 14, cx, 173, '#f3dfb8');
        this.overGoal = this.label(o, '', 13, cx, 202, '#f0d4a1');
        // Keep long mileage clear of the tilted postcard and totals inside the card.
        this.fitLabel(this.overBig, 222);
        for (const label of [this.overText, this.overGoal]) this.fitLabel(label, 470);
        this.reviveBtn = this.button(o, t('over.revive'), cx - 120, 312, 220, 50, '#f5bf65', '#302919', () => void this.watchReward('revive'));
        this.doubleBtn = this.button(o, t('over.double', { n: 0 }), cx + 120, 312, 220, 50, '#355448', '#fff0d0', () => void this.watchReward('double'));
        this.button(o, t('over.again'), cx - 120, 376, 220, 50, '#f5bf65', '#302919', () => this.startRun());
        this.resultGarage = this.button(o, t('over.garage'), cx + 120, 376, 220, 50, '#355448', '#fff0d0', () => {
            if (this.trialBike) this.shopTab = 'bike';
            this.showMenu(true);
        });
        this.dailyResult = makeNode('RunTasks', o);
        this.seedButton = this.button(o, t('over.sameTrail', { seed: 0 }), cx, 444, 306, 40, '#254238', '#f3dfad', () => this.startRun(this.sim.seed));
    }

    /** 结算卡背景(每次结算重画: 进度条长度跟着钱包变)。 */
    private drawOverCard(progress: number): void {
        const p = this.overPen, cx = this.W / 2, w = 508;
        p.clear();
        p.fill = 'rgba(10,23,18,.35)'; p.roundRect(cx - w / 2 + 3, 44, w, 437, 14); p.doFill();
        p.fill = '#213d34'; p.roundRect(cx - w / 2, 40, w, 437, 14); p.doFill();
        p.strokeStyle = '#9aab8a'; p.lineWidth = 1.5; p.roundRect(cx - w / 2, 40, w, 437, 14); p.doStroke();
        p.line(cx - 215, 158, cx + 215, 158, '#526b58', 1);
        const bx = cx - 145, by = 220, bw = 290;
        p.fill = '#142e28'; p.roundRect(bx, by, bw, 6, 3); p.doFill();
        if (progress > 0) { p.fill = '#dfb772'; p.roundRect(bx, by, Math.max(6, bw * progress), 6, 3); p.doFill(); }
    }

    /** 购买确认框: 点没买的东西先弹这个, 点“购买”才真的扣金币。 */
    private buildConfirm(p = this.panel('Confirm')): void {
        this.confirmPanel = p;
        const cx = this.W / 2, top = 150, w = 380, h = 230;
        const card = new Pen(makeNode('card', p).addComponent(Graphics)); card.W = this.W; card.H = this.H;
        card.fill = 'rgba(0,0,0,.25)'; card.roundRect(cx - w / 2 + 4, top + 6, w, h, 12); card.doFill();
        card.fill = '#213d34'; card.roundRect(cx - w / 2, top, w, h, 12); card.doFill();
        card.strokeStyle = '#9aab8a'; card.lineWidth = 1.5; card.roundRect(cx - w / 2, top, w, h, 12); card.doStroke();
        this.confirmTitle = this.label(p, t('buy.title'), 22, cx, top + 34, '#fff1ce');
        this.fitLabel(this.confirmTitle, w - 32);
        this.confirmQ = this.label(p, '', 17, cx, top + 84, '#fff1ce');
        this.confirmAfter = this.label(p, '', 13, cx, top + 118, '#d6dfc9');
        this.fitLabel(this.confirmQ, w - 32);
        this.fitLabel(this.confirmAfter, w - 32);
        this.confirmButton = this.button(p, t('buy.ok'), cx - 84, top + 178, 150, 50, '#f5bf65', '#302919', () => {
            this.confirmPanel.active = false;
            const f = this.confirmYes; this.confirmYes = null; this.tryT = 0;
            if (f) f();
        });
        this.button(p, t('buy.cancel'), cx + 84, top + 178, 150, 50, '#355448', '#fff0d0', () => {
            this.confirmPanel.active = false; this.confirmYes = null; this.tryT = 1.5; // 取消后展台上的试穿再留一会儿
        });
    }
    private askBuy(name: string, price: number, onYes: () => void): void {
        this.confirmTitle.string = t('buy.title');
        this.confirmButton.string = t('buy.ok');
        this.confirmQ.string = t('buy.question', { price, name });
        this.confirmAfter.string = t('buy.after', { left: this.wallet.coins - price });
        this.confirmYes = onYes;
        this.confirmPanel.active = true;
    }

    private buildPause(p = this.panel('Pause')): void {
        this.pausePanel = p;
        const cx = this.W / 2;
        // 暂停时保留这一局的区域、里程和金币。
        const card = new Pen(makeNode('card', p).addComponent(Graphics)); card.W = this.W; card.H = this.H;
        card.fill = 'rgba(0,0,0,.25)'; card.roundRect(cx - 160 + 4, 118, 320, 236, 12); card.doFill();
        card.fill = '#213d34'; card.roundRect(cx - 160, 112, 320, 236, 12); card.doFill();
        card.strokeStyle = '#9aab8a'; card.lineWidth = 1.5; card.roundRect(cx - 160, 112, 320, 236, 12); card.doStroke();
        card.fill = '#17342c'; card.roundRect(cx - 120, 180, 240, 28, 14); card.doFill();
        this.label(p, t('pause.title'), 28, cx, 148, '#fff1ce');
        this.pauseStats = this.label(p, '', 14, cx, 194, '#ead4a7');
        this.fitLabel(this.pauseStats, 224);
        this.button(p, t('pause.resume'), cx, 240, 200, 54, '#f5bf65', '#302919', () => this.setPaused(false));
        this.button(p, t('pause.quit'), cx, 306, 200, 44, '#355448', '#fff0d0', () => {
            this.pausePanel.active = false;
            this.sim.state = 'dead';
            this.sim.dieCause = 'chaser'; this.voluntarilyEnded = true;
            this.showOver();
        });
    }

    // 给调试 / 测试用的只读口径
    get currentState(): State { return this.state; }
    get currentSim(): GameSim { return this.sim; }
}
