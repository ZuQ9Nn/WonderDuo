import Phaser from 'phaser';
import { tr } from '../game/i18n';
import { BASE_HEIGHT, BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addLabel } from '../ui/text';
import type { DebugData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Dev-only full-screen menu over a paused Game. Picking an action resumes the Game first, then runs it. */
export class DebugScene extends Phaser.Scene {
  private session!: DebugData;

  constructor() {
    super(SceneKey.Debug);
  }

  init(data: DebugData): void {
    this.session = data;
  }

  create(): void {
    setupWorldCamera(this);
    this.scene.bringToTop(); // above the HUD
    this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, UI.dim, 0.95).setOrigin(0).setInteractive();
    addLabel(this, BASE_WIDTH / 2, 48, tr(this, 'debug_menu'), { size: 'heading', color: UI.goldText });
    this.session.actions.forEach((a, i) => {
      addButton(this, BASE_WIDTH / 2, 92 + i * 45, a.label, () => this.pick(a.run), { width: 260, height: 40 });
    });
    addButton(this, BASE_WIDTH / 2, BASE_HEIGHT - 48, tr(this, 'debug_close'), () => this.close(), { width: 160 });
  }

  private pick(run: () => void): void {
    this.close();
    // The Game's clock, not ours: this scene is stopped by close()
    this.scene.get(SceneKey.Game).time.delayedCall(50, run); // after Game is running again, so overlays and warps behave as in play
  }

  private close(): void {
    this.scene.resume(SceneKey.Game);
    this.scene.stop();
  }
}
