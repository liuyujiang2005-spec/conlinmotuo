// Cosmetics.ts — 换装。纯外观, 不加任何属性。
import { COSMETICS, type CosmeticDef } from './config';
import { buyCosmetic, type Wallet } from './core';

export { COSMETICS };
export type { CosmeticDef };

export const Cosmetics = {
    list(): CosmeticDef[] {
        return COSMETICS;
    },
    /** 买换装: 只花钱换样子, 不加属性。 */
    buy(wallet: Wallet, id: string): boolean {
        const def = COSMETICS.find((c) => c.id === id);
        if (!def) return false;
        return buyCosmetic(wallet, id, def.price);
    },
    equip(wallet: Wallet, id: string): boolean {
        const def = COSMETICS.find((c) => c.id === id);
        if (!def || !wallet.ownedCosmetics.includes(id)) return false;
        wallet.equippedCosmetics[def.target] = id;
        return true;
    },
    equippedFor(wallet: Wallet, target: string): string | null {
        return wallet.equippedCosmetics[target] ?? null;
    },
};
