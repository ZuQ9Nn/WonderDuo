import Phaser from 'phaser';
import type { CharacterId, Vec2 } from '../core/types';
import { artScale } from './art';

const SIZE = [0, 0.8, 1.05, 1.35]; // x the 64 px picture, per pull level
const TINT: Record<CharacterId, number> = { dragon: 0x9fe8ff, tiger: 0xfff1a8 };

/** Radial focus lines around the hero while a pull is held: more and brighter with each level (R8). */
export class FocusView {
  private readonly img: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, character: CharacterId) {
    this.img = scene.add.image(0, 0, 'fx_focus', 0).setDepth(4.2).setBlendMode(Phaser.BlendModes.ADD).setTint(TINT[character]).setVisible(false);
  }

  update(centre: Vec2, level: 0 | 1 | 2 | 3, seconds: number): void {
    if (level === 0) {
      this.img.setVisible(false);
      return;
    }
    this.img
      .setVisible(true)
      .setFrame(level - 1)
      .setPosition(centre.x, centre.y)
      .setScale((SIZE[level] ?? 1) * artScale('fx_focus'))
      .setRotation(seconds * 0.9)
      .setAlpha(0.55 + 0.25 * Math.sin(seconds * 18));
  }
}
