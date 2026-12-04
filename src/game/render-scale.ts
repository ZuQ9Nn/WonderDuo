import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, computeRenderScale } from '../core/render-scale';

// Decided once at boot; resizing later is handled by Scale.FIT (docs/tech/R1-scaling.md)
export const RENDER_SCALE = computeRenderScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

// The play field is drawn at 2x (docs/ART_BIBLE 2): the Game camera shows a 180x320 window of the world; the HUD and
// modals stay at 360x640. All world logic (camera follow, spawn distance, arena size) uses VIEW_W / VIEW_H.
export const WORLD_ZOOM = 2;
export const VIEW_W = BASE_WIDTH / WORLD_ZOOM;
export const VIEW_H = BASE_HEIGHT / WORLD_ZOOM;

export const FADE_MS = 250; // GAME_FEEL 7: dark in 0.25 s, light in 0.25 s

/**
 * Makes the main camera show the 360x640 world on the scaled canvas. Call first in create().
 * `fadeIn`: full scenes brighten from black (modals do not: they have their own pop-in).
 */
export function setupWorldCamera(scene: Phaser.Scene, fadeIn = false, worldZoom = 1): Phaser.Cameras.Scene2D.Camera {
  const camera = scene.cameras.main;
  camera.setOrigin(0, 0);
  camera.setZoom(RENDER_SCALE * worldZoom);
  if (fadeIn) camera.fadeIn(FADE_MS, 0, 0, 0);
  return camera;
}

export { BASE_WIDTH, BASE_HEIGHT };
