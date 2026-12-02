import type { Rank } from './types';

// GDD 9.3: three conditions, S = all three, A = two, B = otherwise
export const RATING = {
  minHalfHearts: 6, // 3 hearts
  minKillRatio: 0.7,
  minCoinRatio: 0.7,
} as const;

export type RatingCondition = 'hearts' | 'kills' | 'coins';

export type RunStats = {
  halfHearts: number;
  kills: number;
  enemiesTotal: number;
  coinsPicked: number;
  coinsTotal: number;
};

export type RatingResult = { rank: Rank; unmet: RatingCondition[] };

function ratio(part: number, total: number): number {
  return total > 0 ? part / total : 1; // nothing to collect counts as achieved
}

export function rate(stats: RunStats): RatingResult {
  const unmet: RatingCondition[] = [];
  if (stats.halfHearts < RATING.minHalfHearts) unmet.push('hearts');
  if (ratio(stats.kills, stats.enemiesTotal) < RATING.minKillRatio) unmet.push('kills');
  if (ratio(stats.coinsPicked, stats.coinsTotal) < RATING.minCoinRatio) unmet.push('coins');
  const met = 3 - unmet.length;
  const rank: Rank = met === 3 ? 'S' : met === 2 ? 'A' : 'B';
  return { rank, unmet };
}

const RANK_ORDER: Record<Rank, number> = { S: 3, A: 2, B: 1 };

export function isBetterRank(candidate: Rank, current: Rank | undefined): boolean {
  return current === undefined || RANK_ORDER[candidate] > RANK_ORDER[current];
}
