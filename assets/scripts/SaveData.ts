// SaveData.ts — 存档(金币/摩托/换装/登录日), 存在本地, 不上传服务器。
import { sys } from 'cc';
import { claimDailyLogin, todayString, type Wallet } from './core';
import { WalletPersistence } from './walletPersistence';
import { DAILY_LOGIN_BONUS } from './config';

export class SaveData {
    static readonly persistence = new WalletPersistence(sys.localStorage);

    static load(): Wallet { return this.persistence.load(); }
    static save(wallet: Wallet): void { this.persistence.save(wallet); }

    /** 进游戏时调用: 每天登录送 DAILY_LOGIN_BONUS 金币, 同一天只领一次。 */
    static claimDaily(wallet: Wallet): number {
        const got = claimDailyLogin(wallet, todayString(), DAILY_LOGIN_BONUS);
        if (got > 0) SaveData.save(wallet);
        return got;
    }
}
