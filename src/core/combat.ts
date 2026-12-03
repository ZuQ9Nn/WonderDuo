import type { Vec2 } from './types';

export type Candidate = { id: number; pos: Vec2 };

export function circlesOverlap(a: Vec2, ra: number, b: Vec2, rb: number): boolean {
  const r = ra + rb;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy <= r * r;
}

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  return len === 0 ? { x: 0, y: 0 } : { x: v.x / len, y: v.y / len };
}

/** Weak auto aim (DETAILED_DESIGN 5.2): nearest candidate within `range` and within `halfAngle` of `facing`. */
export function pickTarget(origin: Vec2, facing: Vec2, candidates: readonly Candidate[], range: number, halfAngle: number): number | null {
  const minDot = Math.cos(halfAngle);
  const f = normalize(facing);
  let best: number | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const dx = c.pos.x - origin.x;
    const dy = c.pos.y - origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0 || dist > range || dist >= bestDist) continue;
    if ((dx * f.x + dy * f.y) / dist < minDot) continue;
    best = c.id;
    bestDist = dist;
  }
  return best;
}

/** Rotates unit vector `dir` toward `wanted` by at most `maxRad`. */
export function turnToward(dir: Vec2, wanted: Vec2, maxRad: number): Vec2 {
  const w = normalize(wanted);
  if (w.x === 0 && w.y === 0) return dir;
  const current = Math.atan2(dir.y, dir.x);
  let diff = Math.atan2(w.y, w.x) - current;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const turn = Math.max(-maxRad, Math.min(maxRad, diff));
  return { x: Math.cos(current + turn), y: Math.sin(current + turn) };
}
