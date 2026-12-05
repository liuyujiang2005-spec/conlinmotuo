import { advanceDaily, dailySelection, restoreDaily, todayString, type DailyGoal, type DailyId, type DailySave, type Wallet } from './core';
import type { SimEvent } from './sim';
import type { WalletPersistence } from './walletPersistence';
export { dailySelection, restoreDaily } from './core';

export interface DailyCard extends DailyGoal { value: number; claimed: boolean }

export class DailyChallenges {
    private state: DailySave;
    private goals: DailyGoal[];
    private baseline: DailySave['progress'];
    private lastMeters = 0;
    private startMeters = 0;
    private flips = 0;
    private dirty = false;
    private savedMeters = 0;

    constructor(private wallet: Wallet, private save: (wallet: Wallet) => void, private localDay = todayString, private persistence?: WalletPersistence) {
        const day = localDay();
        this.state = restoreDaily(day, wallet.dailyChallenges);
        this.goals = dailySelection(day);
        this.baseline = {...this.state.progress};
    }

    private refresh(): void {
        const day = this.localDay();
        if (day === this.state.day) {
            if (!this.dirty && this.wallet.dailyChallenges?.day === day) this.state = this.wallet.dailyChallenges;
            return;
        }
        this.state = restoreDaily(day, undefined);
        this.wallet.dailyChallenges = this.state;
        this.goals = dailySelection(day);
        this.baseline = {};
        this.flips = 0;
        this.startMeters = this.lastMeters;
        this.dirty = true;
    }

    private card(goal: DailyGoal): DailyCard {
        return {...goal, value: this.state.progress[goal.id] || 0, claimed: this.state.claimed.includes(goal.id)};
    }

    cards(): DailyCard[] {
        this.refresh();
        return this.goals.map(goal => this.card(goal));
    }

    startRun(): void {
        this.flush();
        this.baseline = {...this.state.progress};
        this.flips = 0;
        this.lastMeters = this.startMeters = this.savedMeters = 0;
    }

    advance(events: readonly SimEvent[], distanceM: number): DailyCard[] {
        this.refresh();
        const meters = Math.floor(distanceM);
        if (meters === this.lastMeters && !events.length) return [];
        this.lastMeters = meters;
        for (const event of events) if (event.type === 'flip') this.flips += event.flips;
        const old = this.state;
        this.state = advanceDaily(old, this.goals, events, Math.max(0, meters - this.startMeters), this.flips);
        if (this.state === old) return [];
        this.wallet.dailyChallenges = this.state;
        this.dirty = true;
        const completed = this.goals.filter(g => this.state.progress[g.id] === g.target && old.progress[g.id] !== g.target);
        if (completed.length || events.length || meters - this.savedMeters >= 10) this.flush();
        return completed.map(g => this.card(g));
    }

    changes(): {card: DailyCard; delta: number}[] {
        return this.cards().map(card => ({card, delta: card.value - (this.baseline[card.id] || 0)})).filter(row => row.delta > 0);
    }

    async claimOnce(id: DailyId): Promise<number> {
        if (!this.persistence) return this.claim(id);
        this.flush();
        const paid = await this.persistence.claim(this.wallet, this.state.day, id, this.localDay);
        this.refresh();
        return paid;
    }

    claim(id: DailyId): number {
        const card = this.cards().find(g => g.id === id);
        if (!card || card.claimed || card.value < card.target) return 0;
        this.state = {...this.state, claimed: [...this.state.claimed, id]};
        this.wallet.dailyChallenges = this.state;
        this.wallet.coins += card.reward;
        this.dirty = true;
        this.flush(); // Both the receipt and the balance are persisted by one wallet write.
        return card.reward;
    }

    flush(): void {
        this.refresh();
        if (!this.dirty) return;
        this.wallet.dailyChallenges = this.state;
        this.save(this.wallet);
        this.state = this.wallet.dailyChallenges || this.state;
        this.savedMeters = this.lastMeters;
        this.dirty = false;
    }
}
