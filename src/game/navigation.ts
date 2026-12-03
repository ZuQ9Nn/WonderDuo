import Phaser from 'phaser';
import { FADE_MS } from './render-scale';
import { SceneKey } from '../types/scene-keys';

/** From an overlay (Pause / GameOver / Result): end the play session and go to another scene. */
export function leaveGame(scene: Phaser.Scene, target: SceneKey, data?: object): void {
  fadeThen(scene, () => {
    scene.scene.stop(SceneKey.Game); // Game's shutdown also stops Hud
    scene.scene.start(target, data);
  });
}

/** Scene change with the 0.25 s fade to black; a second tap during the fade is ignored. */
export function goTo(scene: Phaser.Scene, target: SceneKey, data?: object): void {
  fadeThen(scene, () => scene.scene.start(target, data));
}

function fadeThen(scene: Phaser.Scene, action: () => void): void {
  const camera = scene.cameras.main;
  if (camera.fadeEffect.isRunning && camera.fadeEffect.direction) return; // already fading out (direction true = out)
  camera.fadeOut(FADE_MS, 0, 0, 0, (_camera: Phaser.Cameras.Scene2D.Camera, progress: number) => {
    if (progress >= 1) action();
  });
}
