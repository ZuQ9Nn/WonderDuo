import Phaser from 'phaser';
import { TypedEmitter, type GameEvents } from '../core/events';
import { rate, type RunStats } from '../core/rating';
import { applyStageClear } from '../core/save';
import { tr } from '../game/i18n';
import { BASE_HEIGHT, BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { getSave, setSave } from '../game/save-store';
import { addButton } from '../ui/button';
import { addLabel } from '../ui/text';
import type { GameData, HudData, ResultData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Phase 1 placeholder: only the scene flow. Gameplay arrives from phase 2. */
export class GameScene extends Phaser.Scene {
  private session!: GameData;
  private bus = new TypedEmitter<GameEvents>();

  constructor() {
    super(SceneKey.Game);
  }

  init(data: GameData): void {
    this.session = data;
    this.bus = new TypedEmitter<GameEvents>();
  }

  create(): void {
    setupWorldCamera(this);
    const { stage, character } = this.session;

    addLabel(this, BASE_WIDTH / 2, 120, tr(this, 'stage_label', { n: stage }), { size: 'heading' });
    addLabel(this, BASE_WIDTH / 2, 164, tr(this, `stage_name_${stage}`));
    this.add.rectangle(BASE_WIDTH / 2, BASE_HEIGHT / 2, 24, 32, character === 'dragon' ? 0x2a9d8f : 0xeeeeee);
    addLabel(this, BASE_WIDTH / 2, BASE_HEIGHT / 2 + 40, tr(this, character === 'dragon' ? 'char_dragon' : 'char_tiger'));

    if (import.meta.env.DEV) {
      addButton(this, BASE_WIDTH / 2, 480, tr(this, 'debug_clear'), () => this.debugClear(), { width: 240 });
      addButton(this, BASE_WIDTH / 2, 540, tr(this, 'debug_game_over'), () => this.openOverlay(SceneKey.GameOver, this.session), { width: 240 });
    }

    const hudData: HudData = { bus: this.bus };
    this.scene.launch(SceneKey.Hud, hudData);

    // Subscriptions in one place, released on shutdown
    const offPause = this.bus.on('pause-requested', () => this.openOverlay(SceneKey.Pause, this.session));
    const onHidden = () => this.openOverlay(SceneKey.Pause, this.session); // GDD 2: auto pause
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offPause();
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.bus.clear();
      this.scene.stop(SceneKey.Hud);
    });
  }

  private openOverlay(key: SceneKey, data: object): void {
    if (this.scene.isPaused()) return; // one overlay at a time
    this.scene.launch(key, data);
    this.scene.pause();
  }

  private debugClear(): void {
    const stats: RunStats = { halfHearts: 10, kills: 8, enemiesTotal: 10, coinsPicked: 5, coinsTotal: 10 };
    const rating = rate(stats);
    const outcome = applyStageClear(getSave(this), this.session.stage, rating.rank);
    setSave(this, outcome.save);
    const result: ResultData = { ...this.session, stats, rating, newlyUnlocked: outcome.newlyUnlocked };
    this.openOverlay(SceneKey.Result, result);
  }
}
