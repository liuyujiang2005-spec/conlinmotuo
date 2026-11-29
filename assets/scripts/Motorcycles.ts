// Motorcycles.ts — 摩托解锁。属性只加保命/捡钱, 不加速度。
import { BIKES, type BikeDef, type BikeId } from './config';
import { bikeStats, buyBike, type BikeStats, type Wallet } from './core';

export { BIKES, bikeStats };
export type { BikeDef, BikeId, BikeStats };

export const Motorcycles = {
    list(): BikeDef[] {
        return BIKES;
    },
    buy(wallet: Wallet, id: BikeId): boolean {
        return buyBike(wallet, id);
    },
    equip(wallet: Wallet, id: BikeId): boolean {
        if (!wallet.ownedBikes.includes(id)) return false;
        wallet.equippedBike = id;
        return true;
    },
    stats(wallet: Wallet): BikeStats {
        return bikeStats(wallet.equippedBike);
    },
};
