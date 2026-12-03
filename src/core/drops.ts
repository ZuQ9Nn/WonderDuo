import type { EnemyDef } from '../data/enemies';
import { BALANCE } from '../data/balance';

export type Drops = { coins: number; heart: boolean; crystal: boolean };

/** Coins always; a half-heart 5%, a beast crystal 3% (DETAILED_DESIGN 9.1). `rng` returns [0,1). */
export function rollDrops(def: EnemyDef, rng: () => number): Drops {
  return {
    coins: def.coin,
    heart: rng() < BALANCE.pickup.heartDrop,
    crystal: rng() < BALANCE.pickup.crystalDrop,
  };
}
