// TikTokMinis.ts — TikTok 小游戏 SDK 封装。
// 新项目用 Mini Games SDK (JavaScript): TTMinis.game, 不加载 minis.js。
// 在 TikTok App 外(编辑器/浏览器原型)运行时所有接口安全降级, 不报错。
// 注意: 这里不写任何真实凭证, 登录/广告要接开发者自己的 TikTok 开发者账号。

// 激励视频实例(官方 Mini Games SDK: TTMinis.game.createRewardedVideoAd)。
// show() 返回 Promise; 关闭时 onClose({ isEnded }) 告诉你是否看完; 播放失败走 onError。
// 官方文档说明: 展示后实例会释放, 每次都要重新创建。
// 参考 https://developers.tiktok.com/docs/en/mini-games-sdk-iaa (上线前再对一遍最新签名)
type RewardedVideoAd = {
    show: () => Promise<unknown>;
    onClose: (cb: (res: { isEnded?: boolean }) => void) => void;
    offClose?: (cb: (res: { isEnded?: boolean }) => void) => void;
    onError: (cb: (err: { errMsg?: string; errorCode?: number }) => void) => void;
    offError?: (cb: (err: { errMsg?: string; errorCode?: number }) => void) => void;
};

type TTGame = {
    login?: (opts: { success?: (res: unknown) => void; fail?: (err: unknown) => void }) => void;
    createRewardedVideoAd?: (opts: { adUnitId: string }) => RewardedVideoAd;
    createInterstitialAd?: (opts: { adUnitId: string }) => { show: () => Promise<unknown> };
};

const host = globalThis as unknown as { TTMinis?: { game?: TTGame }; tt?: TTGame };

function ttGame(): TTGame | null {
    return host.TTMinis?.game ?? host.tt ?? null;
}

export const TikTokMinis = {
    /** 是否在 TikTok 小游戏运行环境里。 */
    get isInTikTok(): boolean {
        return host.TTMinis != null || host.tt != null;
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
     * 激励视频广告: 复活 / 金币翻倍用。看完返回 true; 中途关掉/失败返回 false。
     * 正式上线前要在 TikTok 开发者后台建广告位, 把 adUnitId 填进来。
     * 非 TikTok 环境(编辑器预览)下直接按"看完"处理, 方便测试复活流程。
     */
    showRewardedVideoAd(adUnitId: string): Promise<boolean> {
        const modern = host.TTMinis?.game;
        const tt = typeof modern?.createRewardedVideoAd === 'function' ? modern : host.tt;
        if (typeof tt?.createRewardedVideoAd !== 'function') return Promise.resolve(!TikTokMinis.isInTikTok);
        if (!adUnitId) {
            console.warn('[TikTokMinis] rewardedAdUnitId is empty, skip ad');
            return Promise.resolve(false);
        }
        return new Promise((resolve) => {
            let ad: RewardedVideoAd | undefined;
            let settled = false;
            const finish = (ok: boolean): void => {
                if (settled) return;
                settled = true;
                resolve(ok);
                try {
                    ad?.offClose?.(onClose);
                    ad?.offError?.(onError);
                } catch { /* Some SDK versions release the instance before the callbacks return. */ }
            };
            const onClose = (res: { isEnded?: boolean }): void => finish(res?.isEnded === true);
            const onError = (): void => finish(false);
            try {
                ad = tt.createRewardedVideoAd!({ adUnitId });
                ad.onClose(onClose);
                ad.onError(onError);
                Promise.resolve(ad.show()).catch(onError);
            } catch { finish(false); }
        });
    },

    /** 插屏广告: 每局最多 1 次, 别刷屏。 */
    showInterstitialAd(adUnitId: string): void {
        const tt = ttGame();
        if (!tt?.createInterstitialAd || !adUnitId) return;
        try {
            void tt.createInterstitialAd({ adUnitId }).show().catch(() => undefined);
        } catch {
            // 忽略: 插屏失败不影响游戏
        }
    },
};
