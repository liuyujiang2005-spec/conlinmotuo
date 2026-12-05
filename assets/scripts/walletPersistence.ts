import { DAILY_LOGIN_BONUS } from './config';
import { dailySelection, restoreDaily, restoreWallet, type Wallet, type DailyId, type DailySave } from './core';
import { coordinateTabs } from './storageTurn';

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Receipt = { day: string; claimed: DailyId[]; total: number };
const KEY = 'jungle-moto-save-v1';
// Only a successful claim writes the receipt. An older tab may save riding progress but cannot erase it.
const RECEIPTS = 'jungle-moto-daily-rewards-v1';

function mergeProgress(current: DailySave | undefined, local: DailySave | undefined, base?: DailySave): DailySave | undefined {
    if (!current || (local && local.day > current.day)) return local;
    if (!local || current.day > local.day) return current;
    const merged = restoreDaily(current.day, current);
    for (const {id, target} of dailySelection(current.day)) {
        const previous = base?.day === current.day ? base.progress[id] || 0 : 0;
        const fromRide = local.progress[id] || 0, saved = merged.progress[id] || 0;
        const value = id === 'distance' || id === 'flips' ? Math.max(saved, fromRide) :
            Math.min(target, saved + Math.max(0, fromRide - previous));
        if (value) merged.progress[id] = value;
        if (local.claimed.includes(id) && !merged.claimed.includes(id)) merged.claimed.push(id);
    }
    return merged;
}

function applyReceipt(wallet: Wallet, receipt: Receipt | undefined): void {
    if (!receipt) return;
    const paid = wallet.dailyRewardTotal || 0;
    if (receipt.total > paid) {
        wallet.coins += receipt.total - paid;
        wallet.dailyRewardTotal = receipt.total;
    }
    if (!wallet.dailyChallenges || receipt.day > wallet.dailyChallenges.day) {
        wallet.dailyChallenges = restoreDaily(receipt.day, undefined);
    }
    const daily = wallet.dailyChallenges;
    if (daily.day === receipt.day) {
        daily.claimed = [...new Set([...daily.claimed, ...receipt.claimed])];
        wallet.dailyChallenges = restoreDaily(daily.day, daily);
    }
}

/** Rebase the changes made since this particular wallet was loaded, keeping purchases and rewards from other tabs. */
export class WalletPersistence {
    private base = new WeakMap<Wallet, Wallet>();
    constructor(private store?: Storage) {}

    private read<T>(key: string): T | undefined {
        try { return JSON.parse(this.store?.getItem(key) || 'null') || undefined; } catch { return undefined; }
    }

    private write(key: string, value: unknown): void {
        try { this.store?.setItem(key, JSON.stringify(value)); } catch { /* Play remains available without storage. */ }
    }

    private receipt(recent?: Receipt): Receipt | undefined {
        const raw = this.read<Receipt>(RECEIPTS);
        const saved = raw && Number.isSafeInteger(raw.total) && raw.total >= 0 &&
            typeof raw.day === 'string' && Array.isArray(raw.claimed) ? raw : undefined;
        return recent && recent.total > (saved?.total || 0) ? recent : saved;
    }

    load(): Wallet {
        const wallet = restoreWallet(this.read(KEY));
        applyReceipt(wallet, this.receipt());
        this.base.set(wallet, restoreWallet(wallet));
        return wallet;
    }

    private merged(wallet: Wallet): Wallet {
        const base = this.base.get(wallet), raw = this.read(KEY);
        if (!base || !raw) return restoreWallet(wallet);
        const next = restoreWallet(raw);
        next.coins = Math.max(0, next.coins + wallet.coins - base.coins);
        if (wallet.lastLoginDay !== base.lastLoginDay && next.lastLoginDay === wallet.lastLoginDay) {
            next.coins = Math.max(0, next.coins - DAILY_LOGIN_BONUS);
        }
        if (wallet.lastLoginDay > next.lastLoginDay) next.lastLoginDay = wallet.lastLoginDay;
        next.ownedBikes = [...new Set([...next.ownedBikes, ...wallet.ownedBikes])];
        next.ownedCosmetics = [...new Set([...next.ownedCosmetics, ...wallet.ownedCosmetics])];
        if (wallet.equippedBike !== base.equippedBike) next.equippedBike = wallet.equippedBike;
        for (const target of new Set([...Object.keys(wallet.equippedCosmetics), ...Object.keys(base.equippedCosmetics)])) {
            const item = wallet.equippedCosmetics[target];
            if (item === base.equippedCosmetics[target]) continue;
            if (item) next.equippedCosmetics[target] = item; else delete next.equippedCosmetics[target];
        }
        const daily = mergeProgress(next.dailyChallenges, wallet.dailyChallenges, base.dailyChallenges);
        if (daily) next.dailyChallenges = daily;
        return next;
    }

    private publish(wallet: Wallet, merged: Wallet): void {
        this.write(KEY, merged);
        Object.assign(wallet, merged);
        this.base.set(wallet, restoreWallet(wallet));
    }

    sync(wallet: Wallet): void {
        if (!this.read(KEY)) return;
        const base = this.base.get(wallet);
        if (base && JSON.stringify(restoreWallet(wallet)) !== JSON.stringify(base)) {
            this.save(wallet);
            return;
        }
        const latest = this.load();
        Object.assign(wallet, latest);
        this.base.set(wallet, restoreWallet(latest));
    }

    save(wallet: Wallet): void {
        const merged = this.merged(wallet);
        applyReceipt(merged, this.receipt());
        this.publish(wallet, merged);
    }

    async claim(wallet: Wallet, day: string, id: DailyId, currentDay: () => string): Promise<number> {
        let amount = 0;
        const commit = (recent?: Receipt): Receipt | undefined => {
            const merged = this.merged(wallet);
            const last = this.receipt(recent);
            applyReceipt(merged, last);
            const daily = merged.dailyChallenges;
            const goal = dailySelection(day).find(task => task.id === id);
            if (day !== currentDay() || !goal || daily?.day !== day || daily.claimed.includes(id) || (daily.progress[id] || 0) < goal.target) {
                this.publish(wallet, merged);
                return;
            }
            const receipt = {day, claimed: [...daily.claimed, id], total: (merged.dailyRewardTotal || 0) + goal.reward};
            this.write(RECEIPTS, receipt);
            applyReceipt(merged, receipt);
            this.publish(wallet, merged);
            amount = goal.reward;
            return receipt;
        };
        if (this.store) await coordinateTabs(RECEIPTS, commit);
        else commit();
        return amount;
    }
}
