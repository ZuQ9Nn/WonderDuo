import Phaser from 'phaser';
import { allText } from '../data/i18n';
import { loadFonts } from '../game/fonts';
import { loadSave } from '../game/save-store';
import { SceneKey } from '../types/scene-keys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    loadSave(this.game);
    // Text is drawn once into a canvas, so the font must be ready before any scene draws text
    void loadFonts(allText()).then(() => this.scene.start(SceneKey.Title));
  }
}
