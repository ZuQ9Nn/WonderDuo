import type { Dir8, Vec2 } from './types';

export function dirToVector(dir: Dir8): Vec2 {
  const angle = (dir * Math.PI) / 4; // 0 = up, clockwise
  const x = Math.sin(angle);
  const y = -Math.cos(angle);
  // Snap tiny float noise so cardinal directions are exact
  return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y };
}

/** Moves `velocity` toward the desired one; accelerating and stopping take different times. */
export function stepVelocity(velocity: Vec2, move: Dir8 | null, speed: number, accelTime: number, decelTime: number, dt: number): Vec2 {
  const target = move === null ? { x: 0, y: 0 } : dirToVector(move);
  const wanted = { x: target.x * speed, y: target.y * speed };
  const rate = (move === null ? speed / decelTime : speed / accelTime) * dt; // max change this frame
  const dx = wanted.x - velocity.x;
  const dy = wanted.y - velocity.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= rate || dist === 0) return wanted;
  return { x: velocity.x + (dx / dist) * rate, y: velocity.y + (dy / dist) * rate };
}
