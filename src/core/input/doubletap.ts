export type TouchPoint = { x: number; y: number; t: number }; // screen px, ms

export type DoubleTapParams = { maxTapTime: number; maxTapMove: number; window: number; maxDistance: number }; // s, px, s, px

/** A press-release that was short and (almost) still: a tap, not a drag or a flick. `points` = press..release. */
export function isTap(points: readonly TouchPoint[], params: DoubleTapParams): boolean {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return false;
  if (last.t - first.t > params.maxTapTime * 1000) return false;
  return points.every((p) => Math.hypot(p.x - first.x, p.y - first.y) <= params.maxTapMove);
}

/** A press right after a tap, close to it: the second half of a double tap. `prevRelease` = where/when the tap ended. */
export function isSecondTap(prevRelease: TouchPoint | null, press: TouchPoint, params: DoubleTapParams): boolean {
  if (!prevRelease) return false;
  const gap = press.t - prevRelease.t;
  return gap >= 0 && gap <= params.window * 1000 && Math.hypot(press.x - prevRelease.x, press.y - prevRelease.y) <= params.maxDistance;
}
