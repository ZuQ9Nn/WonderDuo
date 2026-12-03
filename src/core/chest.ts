import { BALANCE } from '../data/balance';
import { nextTier, type WeaponTier } from './weapon';

export type ChestContent = 'weapon' | 'coin30' | 'heart2';

export type ChestResult = { tier: WeaponTier; coins: number; healHalves: number; crystals: number };

/** Every chest holds a beast crystal plus one more thing (GDD 5.4). A weapon chest at max tier pays 30 coins instead. */
export function resolveChest(content: ChestContent, tier: WeaponTier): ChestResult {
  const base: ChestResult = { tier, coins: 0, healHalves: 0, crystals: 1 };
  if (content === 'coin30') return { ...base, coins: 30 };
  if (content === 'heart2') return { ...base, healHalves: 2 };
  if (tier >= BALANCE.weapon.maxTier) return { ...base, coins: 30 };
  return { ...base, tier: nextTier(tier) };
}
