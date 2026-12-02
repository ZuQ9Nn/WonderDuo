// Base resolution of the game world (GDD: 9:16, 360x640)
export const BASE_WIDTH = 360;
export const BASE_HEIGHT = 640;
export const MAX_RENDER_SCALE = 3;

/**
 * Integer factor for the canvas backing size (see docs/tech/R1-scaling.md).
 * Rounded up so the browser slightly shrinks the canvas rather than stretching it.
 */
export function computeRenderScale(viewportWidth: number, viewportHeight: number, devicePixelRatio: number): number {
  const fit = Math.min((viewportWidth * devicePixelRatio) / BASE_WIDTH, (viewportHeight * devicePixelRatio) / BASE_HEIGHT);
  if (!Number.isFinite(fit) || fit <= 0) return 1;
  return Math.min(MAX_RENDER_SCALE, Math.max(1, Math.ceil(fit)));
}
