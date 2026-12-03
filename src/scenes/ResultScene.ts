import Phaser from 'phaser';
import type { RatingCondition } from '../core/rating';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { leaveGame } from '../game/navigation';
import { setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import type { ResultData, StageSelectData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

const HINT_KEY: Record<RatingCondition, 'hint_hearts' | 'hint_kills' | 'hint_coins'> = {
  hearts: 'hint_hearts',
  kills: 'hint_kills',
  coins: 'hint_coins',
};

export class ResultScene extends Phaser.Scene {
  private session!: ResultData;

  constructor() {
    super(SceneKey.Result);
  }

  init(data: ResultData): void {
    this.session = data;
  }

  create(): void {
    setupWorldCamera(this);
    getAudio(this).playBgm('result');
    getAudio(this).playSfx('clear');
    const { stats, rating, newlyUnlocked } = this.session;
    const panel = addModal(this, 320, 460);

    const rows: [string, string][] = [
      [tr(this, 'result_hearts'), `${stats.halfHearts / 2}`],
      [tr(this, 'result_kills'), `${stats.kills}/${stats.enemiesTotal}`],
      [tr(this, 'result_coins'), `${stats.coinsPicked}/${stats.coinsTotal}`],
    ];
    panel.add(addLabel(this, 0, -192, tr(this, 'result'), { size: 'heading', color: UI.goldText }));
    // GAME_FEEL 7: the numbers appear one by one (0.4 s apart), then the rank
    rows.forEach(([label, value], i) => {
      const parts = [addLabel(this, -50, -128 + i * 32, label).setOrigin(0.5), addLabel(this, 100, -128 + i * 32, value)];
      panel.add(parts);
      for (const p of parts) p.setAlpha(0);
      this.tweens.add({ targets: parts, alpha: 1, duration: 150, delay: 300 + i * 400 });
    });

    const rankLabel = addLabel(this, -40, -16, tr(this, 'rank'));
    panel.add(rankLabel);
    const rankText = addLabel(this, 40, -16, rating.rank, { size: 'heading', color: UI.goldText }).setScale(1.5).setAlpha(0);
    panel.add(rankText);
    const rankAt = 300 + rows.length * 400;
    rankLabel.setAlpha(0);
    this.tweens.add({ targets: rankLabel, alpha: 1, duration: 150, delay: rankAt });
    this.tweens.add({ targets: rankText, scale: 1, alpha: 1, duration: 300, delay: rankAt, ease: 'Back.Out' }); // 1.5x -> 1x

    rating.unmet.forEach((condition, i) => {
      const hint = addLabel(this, 0, 40 + i * 28, tr(this, HINT_KEY[condition]), { color: '#aaaaaa' }).setAlpha(0);
      panel.add(hint);
      this.tweens.add({ targets: hint, alpha: 1, duration: 200, delay: rankAt + 400 });
    });

    const next: StageSelectData = newlyUnlocked ? { unlockAnimation: newlyUnlocked } : {};
    panel.add(addButton(this, 0, 184, tr(this, 'next'), () => leaveGame(this, SceneKey.StageSelect, next), { width: 160 }));
  }
}
