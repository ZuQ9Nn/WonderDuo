export type TouchPoint = { x: number; y: number; t: number }; // screen px, ms

export type FlickParams = { maxDuration: number; minUp: number; minSpeed: number }; // s, px, px/ms

/**
 * Decides on release whether a press-move-release was an upward flick (= jump).
 * See docs/tech/R2-flick-detection.md. Slow drags and sideways flicks return false.
 */
export function judgeFlick(points: readonly TouchPoint[], params: FlickParams): boolean {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 2) return false;

  const ms = last.t - first.t;
  if (ms <= 0 || ms > params.maxDuration * 1000) return false;

  const up = first.y - last.y;
  const side = Math.abs(last.x - first.x);
  if (up < params.minUp) return false;
  if (side > up) return false; // wider than 45 degrees from straight up
  return Math.hypot(side, up) / ms >= params.minSpeed;
}
