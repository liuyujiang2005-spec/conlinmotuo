import { coordinateTabs } from './storageTurn';
import { BIKES, type BikeId } from './config';
import { todayString, type Wallet } from './core';

type TrialStore = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type TrialDay = { day: string; bikes: BikeId[] };
export const TRIAL_KEY = 'jungle-moto-bike-trials-v1';

/** A finished ad grants a single run. The permanent inventory is read only. */
export class BikeTrials {
    private session: TrialDay = { day: '', bikes: [] };
    private watching = false;

    constructor(private store?: TrialStore, private localDay = todayString) {}

    private used(day: string): BikeId[] {
        const bikes = new Set(this.session.day === day ? this.session.bikes : []);
        try {
            const data = JSON.parse(this.store?.getItem(TRIAL_KEY) || 'null');
            if (data?.day === day && Array.isArray(data.bikes)) {
                for (const bike of BIKES) if (data.bikes.includes(bike.id)) bikes.add(bike.id);
            }
        } catch { /* In-memory limits also work when storage is unavailable. */ }
        return [...bikes];
    }

    available(wallet: Wallet, id: BikeId, day = this.localDay()): boolean {
        return BIKES.some(b => b.id === id && b.price > 0) &&
            !wallet.ownedBikes.includes(id) && !this.used(day).includes(id);
    }

    async watch(wallet: Wallet, id: BikeId, showAd: () => Promise<boolean>, isCurrent = () => true): Promise<boolean> {
        if (this.watching || !this.available(wallet, id) || !isCurrent()) return false;
        this.watching = true;
        try {
            if (!await showAd()) return false;
            const grant = (recent?: TrialDay): TrialDay | undefined => {
                // The local day and the wallet may have changed while the ad or another tab was active.
                const day = this.localDay();
                if (!isCurrent() || !this.available(wallet, id, day)) return;
                const used = new Set(this.used(day));
                if (recent?.day === day) for (const bike of recent.bikes) used.add(bike);
                if (used.has(id)) return;
                this.session = { day, bikes: [...used, id] };
                try { this.store?.setItem(TRIAL_KEY, JSON.stringify(this.session)); } catch { /* Keep this session's grant. */ }
                return this.session;
            };
            return this.store ? await coordinateTabs(TRIAL_KEY, grant) : !!grant();
        } catch {
            return false;
        } finally {
            this.watching = false;
        }
    }
}
