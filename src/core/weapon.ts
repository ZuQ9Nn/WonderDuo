import { BALANCE } from '../data/balance';
import type { CharacterId } from './types';

export type WeaponTier = 1 | 2 | 3;

const W = BALANCE.weapon;

/** Damage of one beam: tier table x male factor x transformation bonus (female). */
export function weaponDamage(character: CharacterId, tier: WeaponTier, transformed: boolean): number {
  const base = W.tierDamage[tier - 1] ?? W.tierDamage[0] ?? 10;
  const male = character === 'dragon' ? W.maleFactor : 1;
  const form = transformed && character === 'tiger' ? BALANCE.gauge.femaleDamageFactor : 1;
  return base * male * form;
}

/** Beams and slashes pass through enemies from this tier. */
export function pierces(tier: WeaponTier): boolean {
  return tier >= W.pierceTier;
}

export function nextTier(tier: WeaponTier): WeaponTier {
  return tier >= W.maxTier ? tier : ((tier + 1) as WeaponTier);
}
