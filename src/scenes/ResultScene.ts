import Phaser from 'phaser';
import type { RatingCondition } from '../core/rating';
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
    const { stats, rating, newlyUnlocked } = this.session;
    const panel = addModal(this, 320, 460);

    const rows: [string, string][] = [
      [tr(this, 'result_hearts'), `${stats.halfHearts / 2}`],
      [tr(this, 'result_kills'), `${stats.kills}/${stats.enemiesTotal}`],
      [tr(this, 'result_coins'), `${stats.coinsPicked}/${stats.coinsTotal}`],
    ];
    panel.add(addLabel(this, 0, -192, tr(this, 'result'), { size: 'heading', color: UI.goldText }));
    rows.forEach(([label, value], i) => {
      panel.add(addLabel(this, -50, -128 + i * 32, label).setOrigin(0.5));
      panel.add(addLabel(this, 100, -128 + i * 32, value));
    });

    panel.add(addLabel(this, -40, -16, tr(this, 'rank')));
    const rankText = addLabel(this, 40, -16, rating.rank, { size: 'heading', color: UI.goldText }).setScale(1.5);
    panel.add(rankText);
    this.tweens.add({ targets: rankText, scale: 1, duration: 300, ease: 'Back.Out' }); // GAME_FEEL 7

    rating.unmet.forEach((condition, i) => {
      panel.add(addLabel(this, 0, 40 + i * 28, tr(this, HINT_KEY[condition]), { color: '#aaaaaa' }));
    });

    const next: StageSelectData = newlyUnlocked ? { unlockAnimation: newlyUnlocked } : {};
    panel.add(addButton(this, 0, 184, tr(this, 'next'), () => leaveGame(this, SceneKey.StageSelect, next), { width: 160 }));
  }
}
