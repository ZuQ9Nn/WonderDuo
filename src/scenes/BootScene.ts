import Phaser from 'phaser';
import { allText } from '../data/i18n';
import { createArtAnims, preloadArt } from '../game/art';
import { loadFonts } from '../game/fonts';
import { AudioPlayer } from '../game/AudioPlayer';
import { loadSave } from '../game/save-store';
import { RegistryKey } from '../types/registry-keys';
import { SceneKey } from '../types/scene-keys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  preload(): void {
    preloadArt(this);
  }

  create(): void {
    createArtAnims(this);
    const save = loadSave(this.game);
    const audio = new AudioPlayer(this.game);
    audio.apply(save.settings);
    this.game.registry.set(RegistryKey.Audio, audio);
    // Text is drawn once into a canvas, so the font must be ready before any scene draws text
    void loadFonts(allText()).then(() => this.scene.start(SceneKey.Title));
  }
}
