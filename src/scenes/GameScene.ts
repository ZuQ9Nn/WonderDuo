import Phaser from 'phaser';
import { initialCamera, playerMaxY, stepCamera, type CameraParams, type CameraState } from '../core/camera-limit';
import { TypedEmitter, type GameEvents } from '../core/events';
import { mergeIntents } from '../core/input/intent';
import { rate, type RunStats } from '../core/rating';
import { applyStageClear } from '../core/save';
import { parseStage, type ParsedStage } from '../core/stage-parser';
import { BALANCE } from '../data/balance';
import { stage1Map } from '../data/stages/stage1';
import { tr } from '../game/i18n';
import { DragStickSource } from '../game/input/DragStickSource';
import { KeyboardSource } from '../game/input/KeyboardSource';
import { PlayerView } from '../game/PlayerView';
import { BASE_HEIGHT, BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { getSave, setSave } from '../game/save-store';
import { buildStageView } from '../game/StageView';
import { addButton } from '../ui/button';
import type { GameData, HudData, ResultData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Stage play. Phase 2: movement, camera, walls. Enemies, jump and combat come in later phases. */
export class GameScene extends Phaser.Scene {
  private session!: GameData;
  private bus = new TypedEmitter<GameEvents>();
  private stage!: ParsedStage;
  private player!: PlayerView;
  private keyboard!: KeyboardSource;
  private stick!: DragStickSource;
  private camState!: CameraState;
  private camParams!: CameraParams;

  constructor() {
    super(SceneKey.Game);
  }

  init(data: GameData): void {
    this.session = data;
    this.bus = new TypedEmitter<GameEvents>();
  }

  create(): void {
    const camera = setupWorldCamera(this);
    this.stage = parseStage(stage1Map);
    const worldW = this.stage.cols * this.stage.tileSize;
    const worldH = this.stage.rows * this.stage.tileSize;

    buildStageView(this, this.stage);
    this.physics.world.setBounds(0, 0, worldW, worldH);

    this.player = new PlayerView(this, this.session.character, this.stage.playerStart);
    this.addCollisions();

    this.camParams = {
      viewHeight: BASE_HEIGHT,
      worldHeight: worldH,
      playerScreenRatio: BALANCE.camera.playerScreenRatio,
      followRate: BALANCE.camera.followRate,
      maxBackScreens: BALANCE.camera.maxBackScreens,
    };
    this.camState = initialCamera(this.player.feet.y, this.camParams);
    this.placeCamera(camera);

    this.keyboard = new KeyboardSource(this);
    this.stick = new DragStickSource(this, (view) => this.bus.emit('stick-changed', view));

    if (import.meta.env.DEV) {
      addButton(this, 90, 72, tr(this, 'debug_clear'), () => this.debugClear(), { width: 160 }).setDepth(1000);
      addButton(this, 90, 124, tr(this, 'debug_game_over'), () => this.openOverlay(SceneKey.GameOver, this.session), { width: 160 })
        .setDepth(1000);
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

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1); // a long frame (tab switch) must not teleport the player
    const intent = mergeIntents([this.keyboard.intent(), this.stick.intent()]);
    this.player.update(intent, dt);

    // Camera first, so the "bottom edge of the screen" limit uses this frame's value
    this.camState = stepCamera(this.camState, this.player.feet.y, dt, this.camParams);
    this.player.clampFeetY(playerMaxY(this.camState, this.camParams, 8));
    this.placeCamera(this.cameras.main);
    this.player.syncFromBody();
  }

  /** Camera shows the 360x640 window at (x, y); x follows the player inside the world width. */
  private placeCamera(camera: Phaser.Cameras.Scene2D.Camera): void {
    const worldW = this.stage.cols * this.stage.tileSize;
    const x = Phaser.Math.Clamp(this.player.feet.x - BASE_WIDTH / 2, 0, Math.max(0, worldW - BASE_WIDTH));
    // With origin (0,0) and zoom k, scroll is the top-left of the view in world px
    camera.setScroll(Math.round(x), Math.round(this.camState.y));
  }

  private addCollisions(): void {
    const walls = this.physics.add.staticGroup();
    // Phase 2: pits are impassable too; falling is added in phase 3
    for (const r of [...this.stage.walls, ...this.stage.pits]) {
      const zone = this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      walls.add(zone);
    }
    this.physics.add.collider(this.player.sprite, walls);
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
