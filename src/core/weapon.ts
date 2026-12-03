import { BALANCE } from '../data/balance';
import type { CharacterId } from './types';

export type WeaponTier = 1 | 2 | 3;

/** One beam of a volley. `angle` is relative to the facing direction. */
export type Shot = { angle: number; pierce: boolean; aim: boolean; widthScale: number };

const W = BALANCE.weapon;

/** Tier 1: one beam. Tier 2: three beams (±15°). Tier 3: one thick piercing beam. Only the centre beam auto-aims. */
export function weaponShots(tier: WeaponTier): Shot[] {
  if (tier === 1) return [{ angle: 0, pierce: false, aim: true, widthScale: 1 }];
  if (tier === 2) {
    return [-W.sideAngle, 0, W.sideAngle].map((angle) => ({ angle, pierce: false, aim: angle === 0, widthScale: 1 }));
  }
  return [{ angle: 0, pierce: true, aim: true, widthScale: W.thickScale }];
}

/** Damage of one beam: tier table x male factor x transformation bonus (female). */
export function weaponDamage(character: CharacterId, tier: WeaponTier, transformed: boolean): number {
  const base = W.tierDamage[tier - 1] ?? W.tierDamage[0] ?? 10;
  const male = character === 'dragon' ? W.maleFactor : 1;
  const form = transformed && character === 'tiger' ? BALANCE.gauge.femaleDamageFactor : 1;
  return base * male * form;
}

export function nextTier(tier: WeaponTier): WeaponTier {
  return tier >= W.maxTier ? tier : ((tier + 1) as WeaponTier);
}
