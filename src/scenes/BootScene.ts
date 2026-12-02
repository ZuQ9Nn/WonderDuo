import Phaser from 'phaser';
import { SceneKey } from '../types/scene-keys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    // Save loading, placeholder art and audio generation come in later phases
    this.scene.start(SceneKey.Title);
  }
}
