import Phaser from 'phaser';
import { tr } from '../game/i18n';
import { leaveGame } from '../game/navigation';
import { setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import { SceneKey } from '../types/scene-keys';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Pause);
  }

  create(): void {
    setupWorldCamera(this);
    const panel = addModal(this, 280, 280);
    panel.add([
      addLabel(this, 0, -96, tr(this, 'pause'), { size: 'heading' }),
      addButton(this, 0, -24, tr(this, 'resume'), () => this.resumeGame(), { width: 220 }),
      addButton(this, 0, 36, tr(this, 'to_stage_select'), () => leaveGame(this, SceneKey.StageSelect), { width: 220 }),
      addButton(this, 0, 96, tr(this, 'quit'), () => leaveGame(this, SceneKey.Title), { width: 220 }),
    ]);
  }

  private resumeGame(): void {
    this.scene.resume(SceneKey.Game);
    this.scene.stop();
  }
}
