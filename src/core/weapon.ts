import { BALANCE } from '../data/balance';
import type { CharacterId, Vec2 } from './types';

export type WeaponTier = 1 | 2 | 3;

/** One beam of a volley. `angle` is relative to the facing direction; `crescent` is the wave width in px (0 = a straight beam). */
export type Shot = { angle: number; pierce: boolean; aim: boolean; widthScale: number; crescent: number };

const W = BALANCE.weapon;

/**
 * One aimed beam per volley at every tier; `volley` counts volleys so the crescent can replace only every Nth one. Its shape widens with the tier (crescent width table in BALANCE.weapon);
 * the female starts with a straight beam and gets the crescent from tier 2. Tier 3 pierces.
 */
export function weaponShots(character: CharacterId, tier: WeaponTier, volley = 0): Shot[] {
  const every = W.crescentEvery[character][tier - 1] ?? 0;
  const crescent = every > 0 && volley % every === every - 1 ? (W.crescentWidth[character][tier - 1] ?? 0) : 0;
  return [{ angle: 0, pierce: tier >= W.pierceTier, aim: true, widthScale: 1, crescent }];
}

export type HitCircle = { pos: Vec2; r: number };

/** Circles along a crescent that is convex toward `dir` (unit): its tips trail behind the centre. */
export function crescentCircles(pos: Vec2, dir: Vec2, width: number): HitCircle[] {
  const n = Math.max(3, Math.round(width / 6) | 1); // odd, so one circle sits on the centre line
  const side = { x: -dir.y, y: dir.x };
  const out: HitCircle[] = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1 .. 1 across the width
    const lateral = (u * width) / 2;
    const back = W.crescentSag * width * u * u;
    out.push({ pos: { x: pos.x + side.x * lateral - dir.x * back, y: pos.y + side.y * lateral - dir.y * back }, r: W.crescentRadius });
  }
  return out;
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
