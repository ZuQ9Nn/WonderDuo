import { BALANCE } from '../data/balance';
import type { CharacterId, Vec2 } from './types';
import type { WeaponTier } from './weapon';

export type SpecialId = 'ring' | 'spear' | 'tsunami' | 'fan' | 'clones' | 'rain' | 'breath' | 'claws';

const MALE: SpecialId[] = ['ring', 'spear', 'tsunami'];
const FEMALE: SpecialId[] = ['fan', 'clones', 'rain'];

/** Which move the face icon fires: by weapon tier, or the ultra move while transformed (GDD 4.4). */
export function pickSpecial(character: CharacterId, tier: WeaponTier, transformed: boolean): SpecialId {
  if (transformed) return character === 'dragon' ? 'breath' : 'claws';
  return (character === 'dragon' ? MALE : FEMALE)[tier - 1] ?? 'ring';
}

/** The tiger's claws (GDD 4.4): `slot` s on each of `n` enemies, `hits` hits of `damage` each. */
export function clawPlan(n: number): { slot: number; hits: number; damage: number } {
  const c = BALANCE.special.claws;
  const count = Math.min(c.maxEnemies, Math.max(1, n));
  const slot = c.time / count;
  const hits = Math.max(1, Math.round(slot * c.hitRate));
  const hitsAtMax = Math.round((c.time / c.maxEnemies) * c.hitRate);
  const solo = 1 + (c.soloFactor - 1) * ((c.maxEnemies - count) / (c.maxEnemies - 1));
  return { slot, hits, damage: (hitsAtMax * c.hitDamage * solo) / hits };
}

/** Seconds the player is untouchable while the move plays. */
export function specialInvincible(id: SpecialId): number {
  return BALANCE.special[id].invincible;
}

/** Radius of the expanding wave ring at time t (0 -> radius over `time`). */
export function ringRadius(t: number): number {
  const r = BALANCE.special.ring;
  return r.radius * Math.min(1, Math.max(0, t / r.time));
}

/** Is a circle (point, radius) inside a sector in front of `origin`? `dir` is a unit vector. */
export function inSector(origin: Vec2, dir: Vec2, halfAngle: number, length: number, point: Vec2, radius: number): boolean {
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist > length + radius) return false;
  if (dist <= radius) return true;
  const cos = (dx * dir.x + dy * dir.y) / dist;
  const angleToCentre = Math.acos(Math.max(-1, Math.min(1, cos)));
  const slack = Math.asin(Math.min(1, radius / dist)); // the circle's own width
  return angleToCentre <= halfAngle + slack;
}

/** Angles of `count` beams spread evenly across `spread` (centred on 0). */
export function fanAngles(count: number, spread: number): number[] {
  if (count <= 1) return [0];
  return Array.from({ length: count }, (_, i) => -spread / 2 + (spread * i) / (count - 1));
}

/** Seconds from now at which each of `n` strikes lands, evenly across `total`. */
export function rainDelays(n: number, total: number): number[] {
  return Array.from({ length: n }, (_, i) => (n <= 1 ? 0 : (total * i) / n));
}

/** Y of the tsunami front at time t: it starts at the bottom of the screen and reaches the top at `time`. */
export function tsunamiFrontY(t: number, camTop: number, viewHeight: number): number {
  const progress = Math.min(1, Math.max(0, t / BALANCE.special.tsunami.time));
  return camTop + viewHeight * (1 - progress);
}

/** Claw targets: from `origin`, always the nearest unvisited enemy next, up to `max`. */
export function clawOrder(origin: Vec2, enemies: readonly { id: number; pos: Vec2 }[], max: number): number[] {
  const left = [...enemies];
  const order: number[] = [];
  let at = origin;
  while (order.length < max && left.length > 0) {
    let best = 0;
    let bestDist = Infinity;
    left.forEach((e, i) => {
      const d = Math.hypot(e.pos.x - at.x, e.pos.y - at.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    const [next] = left.splice(best, 1);
    if (!next) break;
    order.push(next.id);
    at = next.pos;
  }
  return order;
}
