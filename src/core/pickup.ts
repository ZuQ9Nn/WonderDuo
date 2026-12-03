import { BALANCE } from '../data/balance';
import type { Vec2 } from './types';

export type CoinPhase = 'alive' | 'blink' | 'gone';

/** Coins vanish after 8 s; the last 2 s blink (GDD 7). */
export function coinPhase(age: number): CoinPhase {
  const p = BALANCE.pickup;
  if (age >= p.coinLife) return 'gone';
  return age >= p.coinBlinkFrom ? 'blink' : 'alive';
}

/** Items within the magnet radius slide toward the player; returns the new position. */
export function magnetStep(pos: Vec2, target: Vec2, dt: number): Vec2 {
  const p = BALANCE.pickup;
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist > p.magnetRadius) return pos;
  const step = Math.min(dist, p.magnetSpeed * dt);
  return { x: pos.x + (dx / dist) * step, y: pos.y + (dy / dist) * step };
}
