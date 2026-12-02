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

/** Text rendered at the canvas resolution so it stays sharp under camera zoom. */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, style).setResolution(RENDER_SCALE);
}

export { BASE_WIDTH, BASE_HEIGHT };
