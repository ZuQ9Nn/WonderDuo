export type CameraState = { y: number; bestY: number }; // bestY = smallest (furthest up) camera y so far

export type CameraParams = {
  viewHeight: number;
  worldHeight: number;
  playerScreenRatio: number;
  followRate: number;
  maxBackScreens: number;
};

export function initialCamera(playerY: number, p: CameraParams): CameraState {
  const y = clamp(playerY - p.viewHeight * p.playerScreenRatio, 0, Math.max(0, p.worldHeight - p.viewHeight));
  return { y, bestY: y };
}

/** Lowest y the player may stand at: the bottom edge of the screen (GDD 6.1: no going back further). */
export function playerMaxY(camera: CameraState, p: CameraParams, margin: number): number {
  return camera.y + p.viewHeight - margin;
}

/** Follows the player; the camera may scroll back at most `maxBackScreens` from its furthest point. */
export function stepCamera(camera: CameraState, playerY: number, dt: number, p: CameraParams): CameraState {
  const maxY = Math.max(0, p.worldHeight - p.viewHeight);
  const target = clamp(playerY - p.viewHeight * p.playerScreenRatio, 0, maxY);
  const follow = 1 - Math.exp(-p.followRate * dt);
  let y = camera.y + (target - camera.y) * follow;
  const bestY = Math.min(camera.bestY, y);
  y = Math.min(y, bestY + p.viewHeight * p.maxBackScreens);
  return { y: clamp(y, 0, maxY), bestY };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
