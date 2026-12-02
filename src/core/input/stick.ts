import type { Dir8, Vec2 } from '../types';

/** Rounds a vector to 8 directions (0 = up, clockwise) or null inside the dead zone. */
export function stickDirection(center: Vec2, current: Vec2, deadZone: number): Dir8 | null {
  const dx = current.x - center.x;
  const dy = current.y - center.y;
  if (Math.hypot(dx, dy) <= deadZone) return null;
  const angle = Math.atan2(dx, -dy); // 0 = up, clockwise positive
  const step = Math.round(angle / (Math.PI / 4));
  return (((step % 8) + 8) % 8) as Dir8;
}

/** Knob offset limited to maxTilt, for display only. */
export function clampTilt(center: Vec2, current: Vec2, maxTilt: number): Vec2 {
  const dx = current.x - center.x;
  const dy = current.y - center.y;
  const len = Math.hypot(dx, dy);
  if (len <= maxTilt || len === 0) return { x: dx, y: dy };
  return { x: (dx / len) * maxTilt, y: (dy / len) * maxTilt };
}
