// TikTokMinis.ts — TikTok 小游戏 SDK 封装。
// 新项目用 Mini Games SDK (JavaScript): TTMinis.game, 不加载 minis.js。
// 在 TikTok App 外(编辑器/浏览器原型)运行时所有接口安全降级, 不报错。
// 注意: 这里不写任何真实凭证, 登录/广告要接开发者自己的 TikTok 开发者账号。

type TTGame = {
    login?: (opts: { success?: (res: unknown) => void; fail?: (err: unknown) => void }) => void;
    showRewardedVideoAd?: (opts: { adUnitId: string; success?: () => void; fail?: () => void }) => void;
    showInterstitialAd?: (opts: { adUnitId: string }) => void;
};

function ttGame(): TTGame | null {
    const g = globalThis as unknown as { TTMinis?: { game?: TTGame }; tt?: TTGame };
    return g.TTMinis?.game ?? g.tt ?? null;
}

export const TikTokMinis = {
    /** 是否在 TikTok 小游戏运行环境里。 */
    get isInTikTok(): boolean {
        return ttGame() !== null;
    },

    /** 必须接 TikTok Login 才能过审。失败时返回 null, 游戏照常玩(游客模式)。 */
    login(): Promise<unknown | null> {
        const tt = ttGame();
        if (!tt?.login) return Promise.resolve(null);
        return new Promise((resolve) => {
            tt.login!({
                success: (res) => resolve(res),
                fail: () => resolve(null),
            });
        });
    },

    /**
     * 激励视频广告: 复活 / 金币翻倍用。
     * 正式上线前要在 TikTok 开发者后台建广告位, 把 adUnitId 填进来。
     * 非 TikTok 环境下直接按“看完”处理(原型测试用)。
     */
    showRewardedVideoAd(adUnitId: string): Promise<boolean> {
        const tt = ttGame();
        if (!tt?.showRewardedVideoAd) return Promise.resolve(true);
        return new Promise((resolve) => {
            tt.showRewardedVideoAd!({
                adUnitId,
                success: () => resolve(true),
                fail: () => resolve(false),
            });
        });
    },

    /** 插屏广告: 每局最多 1 次, 别刷屏。 */
    showInterstitialAd(adUnitId: string): void {
        ttGame()?.showInterstitialAd?.({ adUnitId });
    },
};
