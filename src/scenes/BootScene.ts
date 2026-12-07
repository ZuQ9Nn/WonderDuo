import Phaser from 'phaser';
import type { AudioMap } from '../core/audio/audio-map';
import { allText } from '../data/i18n';
import { createArtAnims, preloadArt } from '../game/art';
import { loadFonts } from '../game/fonts';
import { AudioPlayer, preloadAudioFiles } from '../game/AudioPlayer';
import { loadSave } from '../game/save-store';
import { RegistryKey } from '../types/registry-keys';
import { SceneKey } from '../types/scene-keys';

export class BootScene extends Phaser.Scene {
  private audioMap: AudioMap | undefined;

  constructor() {
    super(SceneKey.Boot);
  }

  preload(): void {
    preloadArt(this);
    preloadAudioFiles(this, (map) => (this.audioMap = map));
  }

  create(): void {
    createArtAnims(this);
    const save = loadSave(this.game);
    const audio = new AudioPlayer(this.game, this.audioMap);
    audio.apply(save.settings);
    this.game.registry.set(RegistryKey.Audio, audio);
    // Text is drawn once into a canvas, so the font must be ready before any scene draws text
    void loadFonts(allText()).then(() => this.scene.start(SceneKey.Title));
  }
}
