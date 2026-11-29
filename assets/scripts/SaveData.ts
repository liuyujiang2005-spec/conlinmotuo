// SaveData.ts — 存档(金币/摩托/换装/登录日), 存在本地, 不上传服务器。
import { sys } from 'cc';
import { claimDailyLogin, newWallet, todayString, type Wallet } from './core';
import { DAILY_LOGIN_BONUS } from './config';

const KEY = 'jungle-moto-save-v1';

export class SaveData {
    static load(): Wallet {
        try {
            const raw = sys.localStorage.getItem(KEY);
            if (!raw) return newWallet();
            const parsed = JSON.parse(raw) as Wallet;
            return { ...newWallet(), ...parsed };
        } catch {
            return newWallet();
        }
    }

    static save(wallet: Wallet): void {
        try {
            sys.localStorage.setItem(KEY, JSON.stringify(wallet));
        } catch {
            // 存储不可用时忽略, 不影响本局游戏。
        }
    }

    /** 进游戏时调用: 每天登录送 DAILY_LOGIN_BONUS 金币, 同一天只领一次。 */
    static claimDaily(wallet: Wallet): number {
        const got = claimDailyLogin(wallet, todayString(), DAILY_LOGIN_BONUS);
        if (got > 0) SaveData.save(wallet);
        return got;
    }
}
