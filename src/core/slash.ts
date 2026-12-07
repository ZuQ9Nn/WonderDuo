import { BALANCE } from '../data/balance';
import type { CharacterId, Vec2 } from './types';
import type { WeaponTier } from './weapon';

const S = BALANCE.slash;

/** Slash stock (docs/tech/R7-swipe-slash.md). `charge` = seconds collected toward the next stock. */
export type SlashStock = { stock: number; charge: number };

export const fullStock = (tier: WeaponTier): SlashStock => ({ stock: maxStock(tier), charge: 0 });

export function maxStock(tier: WeaponTier): number {
  return S.maxStock[tier - 1] ?? 1;
}

export function slashWidth(character: CharacterId, tier: WeaponTier): number {
  return S.width[character][tier - 1] ?? 16;
}

/** Refills one stock every `recharge` seconds up to the tier's maximum; a full stock holds no charge. */
export function tickStock(s: SlashStock, dt: number, character: CharacterId, tier: WeaponTier): SlashStock {
  const max = maxStock(tier);
  if (s.stock >= max) return s.charge === 0 && s.stock === max ? s : { stock: max, charge: 0 };
  const recharge = S.recharge[character][tier - 1] ?? 2;
  let charge = s.charge + dt;
  let stock = s.stock;
  while (charge >= recharge && stock < max) {
    charge -= recharge;
    stock++;
  }
  return { stock, charge: stock >= max ? 0 : charge };
}

/** Spends one stock; null when empty. */
export function useStock(s: SlashStock): SlashStock | null {
  return s.stock > 0 ? { ...s, stock: s.stock - 1 } : null;
}

export type HitCircle = { pos: Vec2; r: number };

/** Circles along a crescent that is convex toward `dir` (unit): its tips trail behind the centre. */
export function crescentCircles(pos: Vec2, dir: Vec2, width: number): HitCircle[] {
  const n = Math.max(3, Math.round(width / 6) | 1); // odd, so one circle sits on the centre line
  const side = { x: -dir.y, y: dir.x };
  const out: HitCircle[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1; // -1 .. 1 across the width
    const lateral = (u * width) / 2;
    const back = S.sag * width * u * u;
    out.push({ pos: { x: pos.x + side.x * lateral - dir.x * back, y: pos.y + side.y * lateral - dir.y * back }, r: S.hitRadius });
  }
  return out;
}
