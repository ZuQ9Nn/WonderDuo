import type { Vec2 } from '../types';

export type PullParams = { levels: readonly number[] }; // px: the lengths where levels 1, 2, 3 start (screen space)
export type PullLevel = 0 | 1 | 2 | 3; // 0 = too short: cancelled

/**
 * Pull-and-release (docs/tech/R8-pull-slash.md): the shot goes opposite to the pull, from the press point to the
 * pointer. Longer pulls give a higher level, capped at 3.
 */
export function judgePull(start: Vec2, current: Vec2, params: PullParams): { dir: Vec2; level: PullLevel } {
  const dx = start.x - current.x;
  const dy = start.y - current.y;
  const len = Math.hypot(dx, dy);
  const level = params.levels.filter((min) => len >= min).length as PullLevel;
  return { dir: len > 0 ? { x: dx / len, y: dy / len } : { x: 0, y: -1 }, level: Math.min(level, 3) as PullLevel };
}
