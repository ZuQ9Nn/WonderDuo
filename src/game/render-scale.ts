import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, computeRenderScale } from '../core/render-scale';

// Decided once at boot; resizing later is handled by Scale.FIT (docs/tech/R1-scaling.md)
export const RENDER_SCALE = computeRenderScale(window.innerWidth, window.innerHeight, window.devicePixelRatio);

/** Makes the main camera show the 360x640 world on the scaled canvas. Call first in create(). */
export function setupWorldCamera(scene: Phaser.Scene): Phaser.Cameras.Scene2D.Camera {
  const camera = scene.cameras.main;
  camera.setOrigin(0, 0);
  camera.setZoom(RENDER_SCALE);
  return camera;
}

export { BASE_WIDTH, BASE_HEIGHT };
