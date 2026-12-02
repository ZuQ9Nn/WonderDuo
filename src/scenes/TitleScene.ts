import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, RENDER_SCALE, addText, setupWorldCamera } from '../game/render-scale';
import { SceneKey } from '../types/scene-keys';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Title);
  }

  create(): void {
    setupWorldCamera(this);

    // Placeholder pixel block to check crisp scaling (R1)
    const g = this.add.graphics();
    g.fillStyle(0x4fd8ff).fillRect(BASE_WIDTH / 2 - 12, 200, 8, 8);
    g.fillStyle(0xfff1a8).fillRect(BASE_WIDTH / 2 + 4, 200, 8, 8);

    addText(this, BASE_WIDTH / 2, 260, 'WonderDuo', { fontFamily: 'sans-serif', fontSize: '32px', color: '#ffffff' })
      .setOrigin(0.5);
    addText(this, BASE_WIDTH / 2, 420, '画面をタップしてスタート', { fontFamily: 'sans-serif', fontSize: '14px', color: '#ffcc33' })
      .setOrigin(0.5);

    if (import.meta.env.DEV) {
      addText(this, 4, BASE_HEIGHT - 16, `render x${RENDER_SCALE}`, { fontFamily: 'monospace', fontSize: '10px', color: '#888888' });
    }
  }
}
