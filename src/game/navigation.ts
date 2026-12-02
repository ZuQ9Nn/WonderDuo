import Phaser from 'phaser';
import { SceneKey } from '../types/scene-keys';

/** From an overlay (Pause / GameOver / Result): end the play session and go to another scene. */
export function leaveGame(scene: Phaser.Scene, target: SceneKey, data?: object): void {
  scene.scene.stop(SceneKey.Game); // Game's shutdown also stops Hud
  scene.scene.start(target, data);
}
