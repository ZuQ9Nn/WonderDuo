import Phaser from 'phaser';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { goTo } from '../game/navigation';
import { BASE_HEIGHT, BASE_WIDTH, RENDER_SCALE, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addLabel } from '../ui/text';
import type { TitleData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

export class TitleScene extends Phaser.Scene {
  private openSettingsOnStart = false;

  constructor() {
    super(SceneKey.Title);
  }

  init(data: TitleData): void {
    this.openSettingsOnStart = data.openSettings ?? false;
  }

  create(): void {
    setupWorldCamera(this, !this.openSettingsOnStart); // a paused scene would freeze half-way through the fade-in
    if (!this.openSettingsOnStart) getAudio(this).playBgm('title'); // reopening Settings keeps its own music

    this.add.image(0, 0, 'title_bg').setOrigin(0).setDisplaySize(BASE_WIDTH, BASE_HEIGHT);
    // Darken the foot of the picture so the button and the prompt stay readable
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.7, 0.7).fillRect(0, BASE_HEIGHT - 170, BASE_WIDTH, 170);
    const logo = this.add.image(BASE_WIDTH / 2, 84, 'title_logo');
    logo.setScale(320 / logo.width);
    const tap = addLabel(this, BASE_WIDTH / 2, 614, tr(this, 'title_tap'), { color: UI.goldText });
    this.tweens.add({ targets: tap, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    addButton(this, BASE_WIDTH / 2, 560, tr(this, 'settings'), () => this.openSettings(), { width: 160 });

    // Tap anywhere except on a button
    this.input.on('pointerup', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) goTo(this, SceneKey.StageSelect);
    });

    if (import.meta.env.DEV) {
      this.add.text(4, BASE_HEIGHT - 14, `render x${RENDER_SCALE}`, { fontFamily: 'monospace', fontSize: '10px', color: '#666666' }).setResolution(RENDER_SCALE);
    }

    if (this.openSettingsOnStart) this.openSettings();
  }

  private openSettings(): void {
    this.scene.launch(SceneKey.Settings);
    this.scene.pause();
  }
}
