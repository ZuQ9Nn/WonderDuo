import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../game/render-scale';
import { UI } from './colors';

/**
 * Dims the screen, blocks input to anything below, and draws a framed panel.
 * Returns the panel container; add children relative to its center.
 */
export function addModal(scene: Phaser.Scene, width: number, height: number): Phaser.GameObjects.Container {
  scene.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, UI.dim, 0.6).setOrigin(0).setInteractive();
  const frame = scene.add.rectangle(0, 0, width, height, UI.panel).setStrokeStyle(2, UI.gold);
  const panel = scene.add.container(BASE_WIDTH / 2, BASE_HEIGHT / 2, [frame]);
  panel.setScale(0.9);
  scene.tweens.add({ targets: panel, scale: 1, duration: 150, ease: 'Back.Out' });
  return panel;
}
