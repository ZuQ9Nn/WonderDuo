import Phaser from 'phaser';
import { STAGES } from '../data/stages';
import { STAGE_IDS, type StageId } from '../core/types';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { goTo } from '../game/navigation';
import { BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { getSave } from '../game/save-store';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addLabel } from '../ui/text';
import type { StageSelectData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

// Placeholder thumbnail colors (ART_BIBLE 3.3)
const THUMB_COLOR: Record<StageId, number> = { 1: 0x2f5d3a, 2: 0xb59a6a, 3: 0x4a4458, 4: 0x5b5f66, 5: 0x1d2a4f };
const ROW = { top: 112, height: 88, gap: 8, width: 320 } as const;

export class StageSelectScene extends Phaser.Scene {
  private unlockAnimation: StageId | undefined;

  constructor() {
    super(SceneKey.StageSelect);
  }

  init(data: StageSelectData): void {
    this.unlockAnimation = data.unlockAnimation;
  }

  create(): void {
    setupWorldCamera(this, true);
    getAudio(this).playBgm('stageSelect');
    addLabel(this, BASE_WIDTH / 2, 48, tr(this, 'stage_select'), { size: 'heading' });

    const save = getSave(this);
    for (const stage of STAGE_IDS) {
      const y = ROW.top + (stage - 1) * (ROW.height + ROW.gap);
      this.addRow(stage, y, stage <= save.unlockedStage, save.bestRank[stage]);
    }

    addButton(this, BASE_WIDTH / 2, 600, tr(this, 'back'), () => goTo(this, SceneKey.Title), { width: 160 });
  }

  private addRow(stage: StageId, y: number, unlocked: boolean, best: string | undefined): void {
    const x = BASE_WIDTH / 2;
    const bg = this.add.rectangle(x, y, ROW.width, ROW.height, UI.button).setStrokeStyle(2, UI.gold);
    const thumb = stage === 1 ? 'thumb_forest' : stage === 2 ? 'thumb_ruins' : null;
    if (thumb) this.add.image(x - 112, y, thumb);
    else this.add.rectangle(x - 112, y, 72, 56, THUMB_COLOR[stage]).setStrokeStyle(1, UI.outline);
    addLabel(this, x + 36, y - 20, tr(this, 'stage_label', { n: stage }), { color: UI.goldText });
    addLabel(this, x + 36, y + 4, tr(this, `stage_name_${stage}`));
    if (best) addLabel(this, x + 36, y + 28, tr(this, 'best_rank', { rank: best }), { color: '#aaaaaa' });

    const animate = this.unlockAnimation === stage;
    if (unlocked && !animate) {
      this.makeSelectable(bg, stage);
      return;
    }

    // Locked look: grey veil + padlock
    const veil = this.add.rectangle(x, y, ROW.width, ROW.height, 0x000000, 0.65);
    const lock = this.drawLock(x - 112, y); // on the thumbnail, clear of the text
    if (!animate) return;

    // GAME_FEEL 7: shake the lock 0.4s, then fade the veil 0.5s
    this.tweens.add({
      targets: lock,
      x: lock.x + 3,
      duration: 50,
      yoyo: true,
      repeat: 3,
      delay: 300,
      onComplete: () => {
        this.tweens.add({ targets: [veil, lock], alpha: 0, duration: 500 });
        const label = addLabel(this, x, y, tr(this, 'unlocked'), { size: 'heading', color: UI.goldText });
        this.tweens.add({ targets: label, alpha: 0, delay: 700, duration: 400 });
        this.makeSelectable(bg, stage);
      },
    });
  }

  private drawLock(x: number, y: number): Phaser.GameObjects.Container {
    return this.add.container(x, y, [this.add.image(0, 0, 'lock')]);
  }

  private makeSelectable(bg: Phaser.GameObjects.Rectangle, stage: StageId): void {
    if (!STAGES[stage]) {
      addLabel(this, bg.x + 36, bg.y + 28, tr(this, 'coming_soon'), { color: '#888888' }); // unlocked, not built yet
      return;
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerup', () => goTo(this, SceneKey.CharacterSelect, { stage }));
  }
}
