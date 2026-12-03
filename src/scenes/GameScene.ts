import Phaser from 'phaser';
import { initialCamera, playerMaxY, stepCamera, type CameraParams, type CameraState } from '../core/camera-limit';
import { TypedEmitter, type GameEvents } from '../core/events';
import { damage, heal, initialHealth, tickHealth, type DamageResult, type Health } from '../core/health';
import { rollDrops } from '../core/drops';
import { mergeIntents, type PlayerIntent } from '../core/input/intent';
import { initialJump, stepJump, type JumpState } from '../core/jump';
import { dirToVector } from '../core/movement';
import { rate, type RunStats } from '../core/rating';
import { applyStageClear } from '../core/save';
import { cellAt, parseStage, type ParsedStage } from '../core/stage-parser';
import type { Dir8, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { ENEMIES, STAGE1_LEGEND, type EnemyDef } from '../data/enemies';
import { stage1Map } from '../data/stages/stage1';
import { BeamSystem } from '../game/BeamSystem';
import { EnemyBullets } from '../game/EnemyBullets';
import { EnemySystem, type SpawnPoint } from '../game/EnemySystem';
import { tr } from '../game/i18n';
import { PickupSystem, type PickupKind } from '../game/PickupSystem';
import { DragStickSource } from '../game/input/DragStickSource';
import { DoubleTapSource } from '../game/input/DoubleTapSource';
import { FlickSource } from '../game/input/FlickSource';
import { KeyboardSource } from '../game/input/KeyboardSource';
import { RightClickSource } from '../game/input/RightClickSource';
import { setJumpButtonShown } from '../game/input/zones';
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
  private jump: JumpState = initialJump();
  private health: Health = initialHealth(BALANCE.health.startHalfHearts);
  private prevMove: Dir8 | null = null; // last frame's movement direction
  private moveAtPress: Dir8 | null = null; // movement direction just before a mouse press
  private pendingJump: { fromMouse: boolean } | null = null;
  private facing: Vec2 = { x: 0, y: -1 }; // last movement direction (beams go this way)
  private enemies!: EnemySystem;
  private bullets!: EnemyBullets;
  private beams!: BeamSystem;
  private pickups!: PickupSystem;
  private run = { kills: 0, enemiesTotal: 0, coins: 0, coinsPicked: 0, coinsTotal: 0 };

  constructor() {
    super(SceneKey.Game);
  }

  init(data: GameData): void {
    this.session = data;
    this.bus = new TypedEmitter<GameEvents>();
    this.jump = initialJump();
    this.health = initialHealth(BALANCE.health.startHalfHearts);
    this.prevMove = null;
    this.moveAtPress = null;
    this.pendingJump = null;
    this.facing = { x: 0, y: -1 };
    this.run = { kills: 0, enemiesTotal: 0, coins: 0, coinsPicked: 0, coinsTotal: 0 };
  }

  create(): void {
    const camera = setupWorldCamera(this);
    this.stage = parseStage(stage1Map);
    const worldW = this.stage.cols * this.stage.tileSize;
    const worldH = this.stage.rows * this.stage.tileSize;

    buildStageView(this, this.stage);
    this.physics.world.setBounds(0, 0, worldW, worldH);

    this.player = new PlayerView(this, this.session.character, this.stage.playerStart);
    const groups = this.addCollisions();

    this.bullets = new EnemyBullets(this, this.stage);
    const spawns: SpawnPoint[] = [];
    for (const m of this.stage.markers) {
      const kind = STAGE1_LEGEND[m.char];
      if (kind) spawns.push({ kind, at: m.at, spawned: false });
    }
    this.run.enemiesTotal = spawns.length;
    this.run.coinsTotal = spawns.reduce((sum, sp) => sum + ENEMIES[sp.kind].coin, 0);
    this.enemies = new EnemySystem(this, spawns, groups, this.bullets);
    this.beams = new BeamSystem(this, this.stage, this.session.character);
    this.pickups = new PickupSystem(this);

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
    this.stick = new DragStickSource(
      this,
      (view) => this.bus.emit('stick-changed', view),
      () => (this.moveAtPress = this.prevMove),
    );
    // Jump control is a setting (docs/DETAILED_DESIGN 2.3): both feed the same pending-jump request
    const requestJump = (wasTouch: boolean) => (this.pendingJump = { fromMouse: !wasTouch });
    new RightClickSource(this, () => (this.pendingJump = { fromMouse: false })); // mouse right button: live stick direction
    const control = getSave(this).settings.jumpControl;
    setJumpButtonShown(control === 'button');
    if (control === 'flick') new FlickSource(this, requestJump);
    else if (control === 'doubletap') new DoubleTapSource(this, requestJump);
    // 'button': the HUD's JUMP button emits 'jump-requested'; the right mouse button and Space always work

    if (import.meta.env.DEV) {
      addButton(this, 90, 72, tr(this, 'debug_clear'), () => this.debugClear(), { width: 160 }).setDepth(1000);
      addButton(this, 90, 124, tr(this, 'debug_game_over'), () => this.openOverlay(SceneKey.GameOver, this.session), { width: 160 })
        .setDepth(1000);
    }

    const hudData: HudData = { bus: this.bus, hearts: { half: this.health.halfHearts, max: this.health.maxHalfHearts }, coins: 0, jumpButton: getSave(this).settings.jumpControl === 'button' };
    this.scene.launch(SceneKey.Hud, hudData);

    // Subscriptions in one place, released on shutdown
    this.bus.on('jump-requested', () => (this.pendingJump = { fromMouse: false })); // live stick direction; cleared with the bus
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
    this.health = tickHealth(this.health, dt);

    const feet = this.player.feet;
    const jumpRequest = this.consumeJumpRequest(intent);
    const out = stepJump(
      this.jump,
      {
        jumpPressed: jumpRequest.pressed,
        moveDir: jumpRequest.dir,
        speed: this.player.speed,
        feet,
        overPit: this.isPit(feet),
        safe: this.isSafe(feet),
        isPit: (p) => this.isPit(p),
      },
      dt,
      BALANCE.jump,
    );
    this.jump = out.state;

    if (out.canMove) this.player.steer(intent.move, dt);
    else if (out.fixedVelocity) this.player.setFixedVelocity(out.fixedVelocity);

    if (out.respawnAt) this.onRespawn(out.respawnAt);
    this.prevMove = intent.move;
    if (intent.move !== null) this.facing = dirToVector(intent.move);

    this.updateCombat(dt);

    // Camera first, so the "bottom edge of the screen" limit uses this frame's value
    this.camState = stepCamera(this.camState, this.player.feet.y, dt, this.camParams);
    this.player.clampFeetY(playerMaxY(this.camState, this.camParams, 8));
    this.placeCamera(this.cameras.main);

    const fall = this.jump.mode === 'fall' ? this.jump.t / BALANCE.jump.fallTime : 0;
    this.player.syncFromBody(this.jump.z, fall, 1 - 0.7 * fall, this.health.invincibleLeft);
  }

  /** Beams, enemies, stones and pickups for one frame (all of them hit the player even while jumping). */
  private updateCombat(dt: number): void {
    const feet = this.player.feet;
    this.enemies.update(dt, feet, this.camState.y, BASE_HEIGHT, (def, from) => this.onContact(def, from));
    this.bullets.update(dt, feet, () => this.hurt(1, 'stone', null));
    this.beams.update(dt, feet, this.facing, this.enemies.targets, (id, dmg, dir) => this.onBeamHit(id, dmg, dir));
    const canHeal = this.health.halfHearts < this.health.maxHalfHearts;
    this.pickups.update(dt, feet, canHeal, (kind, value) => this.onPick(kind, value));
  }

  private onBeamHit(id: number, dmg: number, dir: Vec2): void {
    const dead = this.enemies.hit(id, dmg, dir);
    if (!dead) return;
    this.run.kills++;
    const drops = rollDrops(dead.def, Math.random);
    if (!this.pickups.spawn('coin', dead.pos, drops.coins)) this.onPick('coin', drops.coins);
    if (drops.heart) this.pickups.spawn('heart', { x: dead.pos.x + 8, y: dead.pos.y }, BALANCE.pickup.heal);
    // drops.crystal: the beast crystal arrives with transformation in phase 5
  }

  private onPick(kind: PickupKind, value: number): void {
    if (kind === 'coin') {
      this.run.coins += value;
      this.run.coinsPicked += value;
      this.bus.emit('coins-changed', { total: this.run.coins });
    } else {
      this.health = heal(this.health, value);
      this.bus.emit('hearts-changed', { half: this.health.halfHearts, max: this.health.maxHalfHearts });
    }
  }

  private onContact(def: EnemyDef, from: Vec2): void {
    this.hurt(def.contactDamage, 'contact', from);
  }

  /** Normal damage (respects invincibility). `from` = where the hit came from, for the push-back. */
  private hurt(halves: number, cause: 'contact' | 'stone', from: Vec2 | null): void {
    const result = damage(this.health, halves, BALANCE.health.hitInvincible);
    if (!this.commitDamage(result, cause)) return;
    if (from) {
      const feet = this.player.feet;
      const away = { x: feet.x - from.x, y: feet.y - from.y };
      const len = Math.hypot(away.x, away.y) || 1;
      this.player.shove({ x: away.x / len, y: away.y / len }, BALANCE.enemy.contactShove);
    }
  }

  private commitDamage(result: DamageResult, cause: 'fall' | 'contact' | 'stone'): boolean {
    if (!result.applied) return false;
    this.health = result.health;
    this.bus.emit('player-damaged', { cause });
    this.bus.emit('hearts-changed', { half: this.health.halfHearts, max: this.health.maxHalfHearts });
    if (result.dead) this.openOverlay(SceneKey.GameOver, this.session);
    return true;
  }

  /** Merges the keyboard Space key and the flick/swipe request into one jump press with a direction. */
  private consumeJumpRequest(intent: PlayerIntent): { pressed: boolean; dir: Vec2 | null } {
    const request = this.pendingJump;
    this.pendingJump = null;
    if (request) {
      // Pointer / button jumps go the way the player is moving, else the last way it faced: the stick is
      // often not held at that moment (mouse), and a jump on the spot could never cross a pit.
      const dir = request.fromMouse ? this.moveAtPress : intent.move;
      return { pressed: true, dir: dir === null ? this.facing : dirToVector(dir) };
    }
    return { pressed: intent.jumpPressed, dir: intent.move === null ? null : dirToVector(intent.move) };
  }

  private onRespawn(at: Vec2): void {
    this.player.place(at);
    this.commitDamage(damage(this.health, BALANCE.health.fallDamage, BALANCE.jump.respawnInvincible, true), 'fall');
  }

  private isPit(at: Vec2): boolean {
    const t = this.stage.tileSize;
    return cellAt(this.stage, Math.floor(at.x / t), Math.floor(at.y / t)) === 'pit';
  }

  /** Solid floor with no pit in the surrounding tiles: a place to return to after a fall. */
  private isSafe(at: Vec2): boolean {
    const t = this.stage.tileSize;
    const col = Math.floor(at.x / t);
    const row = Math.floor(at.y / t);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (cellAt(this.stage, col + dx, row + dy) === 'pit') return false;
    return cellAt(this.stage, col, row) === 'floor';
  }

  /** Camera shows the 360x640 window at (x, y); x follows the player inside the world width. */
  private placeCamera(camera: Phaser.Cameras.Scene2D.Camera): void {
    const worldW = this.stage.cols * this.stage.tileSize;
    const x = Phaser.Math.Clamp(this.player.feet.x - BASE_WIDTH / 2, 0, Math.max(0, worldW - BASE_WIDTH));
    // With origin (0,0) and zoom k, scroll is the top-left of the view in world px
    camera.setScroll(Math.round(x), Math.round(this.camState.y));
  }

  private addCollisions(): { walls: Phaser.Physics.Arcade.StaticGroup; pits: Phaser.Physics.Arcade.StaticGroup } {
    const walls = this.physics.add.staticGroup();
    const pits = this.physics.add.staticGroup();
    // Pits are not solid for the player (the jump state decides when it falls) but block ground enemies
    for (const r of this.stage.pits) pits.add(this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));
    for (const r of this.stage.walls) {
      const zone = this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      walls.add(zone);
    }
    this.physics.add.collider(this.player.sprite, walls);
    return { walls, pits };
  }

  private openOverlay(key: SceneKey, data: object): void {
    if (this.scene.isPaused()) return; // one overlay at a time
    this.scene.launch(key, data);
    this.scene.pause();
  }

  private debugClear(): void {
    const { kills, enemiesTotal, coinsPicked, coinsTotal } = this.run;
    const stats: RunStats = { halfHearts: this.health.halfHearts, kills, enemiesTotal, coinsPicked, coinsTotal };
    const rating = rate(stats);
    const outcome = applyStageClear(getSave(this), this.session.stage, rating.rank);
    setSave(this, outcome.save);
    const result: ResultData = { ...this.session, stats, rating, newlyUnlocked: outcome.newlyUnlocked };
    this.openOverlay(SceneKey.Result, result);
  }
}
