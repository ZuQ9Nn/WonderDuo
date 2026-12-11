import Phaser from 'phaser';
import { initialCamera, playerMaxY, stepCamera, type CameraParams, type CameraState } from '../core/camera-limit';
import { TypedEmitter, type GameEvents } from '../core/events';
import { damage, heal, initialHealth, tickHealth, type DamageResult, type Health } from '../core/health';
import { mergeIntents, type PlayerIntent } from '../core/input/intent';
import { initialJump, stepJump, type JumpState } from '../core/jump';
import { dirToVector } from '../core/movement';
import { rate, type RunStats } from '../core/rating';
import { arenaFromMarker, clampToArena, lockCameraY, shouldLock, type ArenaDef, type ArenaKind, type ArenaPhase } from '../core/arena';
import { buy, type ShopItem, type ShopResult, type ShopState } from '../core/shop';
import { freeze, initialTime, slow, stepTime, type TimeState } from '../core/time-scale';
import type { WeaponTier } from '../core/weapon';
import type { ChestContent } from '../core/chest';
import { applyStageClear } from '../core/save';
import { cellAt, parseStage, type ParsedStage } from '../core/stage-parser';
import { LAST_STAGE } from '../core/types';
import type { Dir8, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { STAGES, type StageDef } from '../data/stages';
import { Fx } from '../game/Fx';
import { GameAudio } from '../game/GameAudio';
import { getAudio } from '../game/AudioPlayer';
import { CombatDirector } from '../game/CombatDirector';
import type { ChestSpawn } from '../game/ChestSystem';
import type { SpawnPoint } from '../game/EnemySystem';
import { tr } from '../game/i18n';
import { DragStickSource } from '../game/input/DragStickSource';
import { DoubleTapSource } from '../game/input/DoubleTapSource';
import { PullSource, type PullAim } from '../game/input/PullSource';
import { artScale } from '../game/art';
import { FocusView } from '../game/FocusView';
import { initialPose, stepPose } from '../core/pose';
import { AimView } from '../game/AimView';
import { KeyboardSource } from '../game/input/KeyboardSource';
import { RightClickSource } from '../game/input/RightClickSource';
import { setJumpButtonShown, setPullAnchor } from '../game/input/zones';
import { CrumbleSystem } from '../game/CrumbleSystem';
import { SpikeSystem } from '../game/SpikeSystem';
import { CarSystem } from '../game/CarSystem';
import { LaserSystem } from '../game/LaserSystem';
import { PlayerView } from '../game/PlayerView';
import { setupWorldCamera, VIEW_H, VIEW_W, WORLD_ZOOM } from '../game/render-scale';
import { getSave, setSave } from '../game/save-store';
import { buildStageView } from '../game/StageView';
import { ParallaxView } from '../game/ParallaxView';
import { addButton } from '../ui/button';
import type { DebugData, GameData, HudData, ResultData, ShopData } from '../types/scene-data';
import { addLabel } from '../ui/text';
import { SceneKey } from '../types/scene-keys';
import { addProp, PropsView } from '../game/PropsView';

/** Stage play. Phase 2: movement, camera, walls. Enemies, jump and combat come in later phases. */
export class GameScene extends Phaser.Scene {
  private session!: GameData;
  private bus = new TypedEmitter<GameEvents>();
  private stage!: ParsedStage;
  private def!: StageDef;
  private crumble!: CrumbleSystem;
  private spikes!: SpikeSystem;
  private cars!: CarSystem;
  private lasers!: LaserSystem;
  private player!: PlayerView;
  private keyboard!: KeyboardSource;
  private stick!: DragStickSource;
  private camState!: CameraState;
  private camParams!: CameraParams;
  private jump: JumpState = initialJump();
  private debugNoGameOver = false; // dev only: hearts can reach 0 without ending the run
  private health: Health = initialHealth(BALANCE.health.startHalfHearts);
  private prevMove: Dir8 | null = null; // last frame's movement direction
  private moveAtPress: Dir8 | null = null; // movement direction just before a mouse press
  private pendingJump: { fromMouse: boolean } | null = null;
  private facing: Vec2 = { x: 0, y: -1 }; // last movement direction (beams go this way)
  private director!: CombatDirector;
  private gameTime: TimeState = initialTime(); // game time stops during the transformation scene
  private physicsFrozen = false;
  private pendingSpecial = false;
  private pendingSlash: PullAim | null = null;
  private pull!: PullSource;
  private aimView!: AimView;
  private focusView!: FocusView;
  private pose = initialPose();
  private volleyFired = false; // the auto beam left this frame (set by the bus, read after the director)
  private parallax!: ParallaxView;
  private props!: PropsView; // standing scenery (R15)
  private slowAim = false; // settings: slow motion while pulling (R8)
  private arenas: { def: ArenaDef; phase: ArenaPhase }[] = [];
  private slowLeft = 0; // spider thread: the player is slowed
  private shopAt: Vec2[] = [];
  private gate: { zone: Phaser.GameObjects.Zone; trees: (Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse)[] } | null = null; // tree gate over the mid-boss arena
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private shopArmed = true;
  private shopVisited = false;
  private shopHint: 'up' | 'down' | null = null;
  private shopArrows: Phaser.GameObjects.Image[] = [];
  private finished = false;

  constructor() {
    super(SceneKey.Game);
  }

  init(data: GameData): void {
    this.session = data;
    this.bus = new TypedEmitter<GameEvents>();
    this.jump = initialJump();
    this.health = initialHealth(BALANCE.health.startHalfHearts);
    this.debugNoGameOver = false;
    this.prevMove = null;
    this.moveAtPress = null;
    this.pendingJump = null;
    this.facing = { x: 0, y: -1 };
    this.gameTime = initialTime();
    this.physicsFrozen = false;
    this.pendingSpecial = false;
    this.pendingSlash = null;
    this.arenas = [];
    this.slowLeft = 0;
    this.shopAt = [];
    this.shopArmed = true;
    this.shopVisited = false;
    this.shopHint = null;
    this.shopArrows = [];
    this.finished = false;
  }

  create(): void {
    const camera = setupWorldCamera(this, true, WORLD_ZOOM);
    const def = STAGES[this.session.stage];
    if (!def) throw new Error(`stage ${this.session.stage} has no content yet`);
    this.def = def;
    this.stage = parseStage(def.map);
    const worldW = this.stage.cols * this.stage.tileSize;
    const worldH = this.stage.rows * this.stage.tileSize;

    this.parallax = new ParallaxView(this, def.far); // the land far below, seen through the pits (R9)
    buildStageView(this, this.stage, def);
    this.props = new PropsView(this, this.stage, def.props);
    this.crumble = new CrumbleSystem(this, this.stage, def.tiles);
    this.spikes = new SpikeSystem(this, this.stage, def.tiles);
    this.cars = new CarSystem(this, this.stage, def.tiles);
    this.lasers = new LaserSystem(this, this.stage);
    // 'd': design drawings left lying on the floor (the last boss's room)
    this.stage.markers.filter((m) => m.char === 'd').forEach((m, i) => this.add.image(m.at.x, m.at.y, 'blueprint', i % 4).setDepth(-8).setAngle(((i * 47) % 60) - 30));
    this.physics.world.setBounds(0, 0, worldW, worldH);

    this.player = new PlayerView(this, this.session.character, this.stage.playerStart);
    const groups = this.addCollisions();
    this.walls = groups.walls;
    this.buildGate();

    const spawns: SpawnPoint[] = [];
    const chestSpawns: ChestSpawn[] = [];
    const nextChest: Record<string, number> = {};
    for (const m of this.stage.markers) {
      const kind = def.legend[m.char];
      if (kind) spawns.push({ kind, at: m.at, spawned: false });
      if (m.char === 'S') this.addShopPad(m.at);
      const arena = def.arenas.find((a) => a.marker === m.char);
      if (arena) this.arenas.push({ def: arenaFromMarker(arena.kind, arena.boss, m.at, this.stage.tileSize, worldW, VIEW_W, VIEW_H), phase: 'waiting' });
      const contents: readonly ChestContent[] | undefined = def.chests[m.char];
      if (contents) {
        const n = (nextChest[m.char] = (nextChest[m.char] ?? -1) + 1); // chests of one letter take the list in map order
        chestSpawns.push({ at: m.at, content: contents[n] ?? 'coin30' });
      }
    }
    this.director = new CombatDirector(this, {
      stage: this.stage,
      player: this.player,
      character: this.session.character,
      bus: this.bus,
      groups,
      spawns,
      chests: chestSpawns,
      hooks: {
        hurt: (halves, cause, from) => this.hurt(halves, cause, from),
        heal: (halves) => this.healPlayer(halves),
        canHeal: () => this.health.halfHearts < this.health.maxHalfHearts,
        invincibleFor: (seconds) => (this.health = { ...this.health, invincibleLeft: Math.max(this.health.invincibleLeft, seconds) }),
        freeze: (seconds) => (this.gameTime = freeze(this.gameTime, seconds)),
        teleport: (at) => this.player.place(at),
        slowPlayer: (seconds) => (this.slowLeft = Math.max(this.slowLeft, seconds)),
        grounded: () => this.jump.mode === 'ground',
        slowTime: (seconds, scale) => (this.gameTime = slow(this.gameTime, seconds, scale)),
        shake: (px, seconds) => this.cameras.main.shake(seconds * 1000, px / VIEW_W),
        bossDefeated: (kind) => this.onBossDefeated(kind),
      },
    });

    const shake = (px: number, seconds: number) => this.cameras.main.shake(seconds * 1000, px / VIEW_W);
    new Fx(this, this.bus, { freeze: (seconds) => (this.gameTime = freeze(this.gameTime, seconds)), shake });
    new GameAudio(this, this.bus, getAudio(this), def.music);

    this.camParams = {
      viewHeight: VIEW_H,
      worldHeight: worldH,
      playerScreenRatio: BALANCE.camera.playerScreenRatio,
      followRate: BALANCE.camera.followRate,
      maxBackScreens: BALANCE.camera.maxBackScreens,
    };
    this.camState = initialCamera(this.player.feet.y, this.camParams);
    this.placeCamera(camera);
    this.parallax.update(camera.scrollX, camera.scrollY, 0);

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
    // The crescent slash: pull from the player and release (docs/tech/R8-pull-slash.md)
    this.pull = new PullSource(this, (aim) => (this.pendingSlash = aim));
    this.aimView = new AimView(this, this.session.character);
    this.focusView = new FocusView(this, this.session.character);
    this.bus.on('beam-fired', () => (this.volleyFired = true));
    this.slowAim = getSave(this).settings.slowAim;
    setPullAnchor(() => {
      const c = this.playerCentre();
      const cam = this.cameras.main;
      return { x: (c.x - cam.scrollX) * WORLD_ZOOM, y: (c.y - cam.scrollY) * WORLD_ZOOM };
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setPullAnchor(() => null));
    if (control === 'doubletap') new DoubleTapSource(this, requestJump);
    // 'button': the HUD's JUMP button emits 'jump-requested'; the right mouse button and Space always work

    if (import.meta.env.DEV) this.createDebugButton();

    const hudData: HudData = { bus: this.bus, hearts: { half: this.health.halfHearts, max: this.health.maxHalfHearts }, coins: 0, jumpButton: getSave(this).settings.jumpControl === 'button', character: this.session.character };
    this.scene.launch(SceneKey.Hud, hudData);

    // Subscriptions in one place, released on shutdown
    this.bus.on('jump-requested', () => (this.pendingJump = { fromMouse: false })); // live stick direction; cleared with the bus
    this.bus.on('special-requested', () => (this.pendingSpecial = true));
    this.bus.on('transform-started', () => this.scene.launch(SceneKey.Cutin, { character: this.session.character, left: () => this.gameTime.freezeLeft }));
    const offPause = this.bus.on('pause-requested', () => this.openOverlay(SceneKey.Pause, this.session));
    const onHidden = () => this.openOverlay(SceneKey.Pause, this.session); // GDD 2: auto pause
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop(SceneKey.Cutin);
      offPause();
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.bus.clear();
      this.scene.stop(SceneKey.Hud);
    });
  }

  update(_time: number, delta: number): void {
    const real = Math.min(delta / 1000, 0.1); // a long frame (tab switch) must not teleport the player
    if (this.slowAim && this.pull.aim) this.gameTime = slow(this.gameTime, 0.05, BALANCE.pull.slowScale); // renewed each frame while pulling
    const t = stepTime(this.gameTime, real);
    this.gameTime = t.state;
    this.setPhysicsFrozen(t.frozen);
    if (t.frozen) return; // the transformation scene: everything holds still
    const dt = t.dt;

    const intent = mergeIntents([this.keyboard.intent(), this.stick.intent()]);
    this.health = tickHealth(this.health, dt);
    this.slowLeft = Math.max(0, this.slowLeft - dt);
    this.player.setSlowed(this.slowLeft > 0);
    const locked = this.director.immobilized; // dragon breath / tiger claws

    const feet = this.player.feet;
    this.crumble.update(dt, this.jump.mode === 'ground' ? feet : null);
    this.spikes.update(dt);
    // Spears only reach a player on the ground: a jump clears them
    if (this.jump.mode === 'ground' && this.spikes.isUp(feet)) this.hurt(BALANCE.spikes.damage, 'contact', null);
    this.cars.update(dt);
    if (this.jump.mode === 'ground' && this.cars.hits(feet)) this.hurt(BALANCE.cars.damage, 'contact', null);
    this.lasers.update(dt);
    if (this.jump.mode !== 'fall' && this.lasers.hits(feet)) this.hurt(BALANCE.lasers.damage, 'contact', null);
    const jumpRequest = this.consumeJumpRequest(intent);
    if (locked) {
      // The player holds still; any jump in progress is cancelled so nothing carries over the move
      this.jump = { ...initialJump(), lastSafe: this.jump.lastSafe };
      this.player.setFixedVelocity({ x: 0, y: 0 });
    } else {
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
      this.emitJumpEvents(this.jump.mode, out.state.mode);
      this.jump = out.state;
      if (out.canMove) this.player.steer(intent.move, dt);
      else if (out.fixedVelocity) this.player.setFixedVelocity(out.fixedVelocity);
      if (out.respawnAt) this.onRespawn(out.respawnAt);
    }
    this.prevMove = intent.move;
    if (intent.move !== null) this.facing = dirToVector(intent.move);

    const specialPressed = intent.specialPressed || this.pendingSpecial;
    this.pendingSpecial = false;
    const slash = this.pendingSlash ?? (intent.slashLevel > 0 ? { dir: this.facing, level: intent.slashLevel } : null);
    this.pendingSlash = null;
    const camLeft = this.cameras.main.scrollX;
    const stockBefore = this.director.slash.stock;
    this.director.update({ dt, facing: this.facing, move: intent.move, specialPressed, slash, camTop: this.camState.y, camLeft, viewHeight: VIEW_H, viewWidth: VIEW_W });
    // Attack poses and focus lines (core/pose.ts): pull = charging, a spent slash = release, a standing volley = a small swing
    const slashFired = slash !== null && this.director.slash.stock < stockBefore;
    const poseOut = stepPose(
      this.pose,
      locked ? { pull: null, slashDir: null, volley: false, moving: false, facing: this.facing } : { pull: this.pull.aim, slashDir: slashFired ? slash.dir : null, volley: this.volleyFired && !slashFired, moving: intent.move !== null, facing: this.facing },
      dt,
    );
    this.pose = poseOut.state;
    this.volleyFired = false;
    this.player.setPose(poseOut.frame, poseOut.flip, poseOut.state.look);
    this.focusView.update(this.playerCentre(), poseOut.focus, this.time.now / 1000);
    this.aimView.draw(this.playerCentre(), this.pull.aim, this.director.slash.stock > 0);

    this.updateArenas();
    this.updateShop();

    // Camera first, so the "bottom edge of the screen" limit uses this frame's value
    const arena = this.lockedArena();
    if (arena) {
      // A boss arena: the camera settles on the arena and the player is held inside it
      this.camState = { ...this.camState, ...lockCameraY(this.camState.y, this.camState.bestY, arena.top, dt) };
      const m = BALANCE.boss.clampMargin;
      this.player.clampFeetBox(arena.left + m, arena.left + arena.width - m, arena.top + m + 4, arena.top + arena.height - 8);
    } else {
      this.camState = stepCamera(this.camState, this.player.feet.y, dt, this.camParams);
      this.player.clampFeetY(playerMaxY(this.camState, this.camParams, 8));
    }
    this.placeCamera(this.cameras.main, arena);
    this.parallax.update(this.cameras.main.scrollX, this.cameras.main.scrollY, dt);

    const fall = this.jump.mode === 'fall' ? this.jump.t / BALANCE.jump.fallTime : 0;
    this.player.syncFromBody(this.jump.z, fall, 1 - 0.7 * fall, this.health.invincibleLeft);
    const { scrollX, scrollY } = this.cameras.main;
    this.props.update([this.player.feet, ...this.director.standing], new Phaser.Geom.Rectangle(scrollX, scrollY, VIEW_W, VIEW_H));
  }

  /** The middle of the player's sprite in world px (the feet are at the bottom). */
  private playerCentre(): Vec2 {
    const f = this.player.feet;
    return { x: f.x, y: f.y - 14 };
  }

  private lockedArena(): ArenaDef | null {
    return this.arenas.find((a) => a.phase === 'locked')?.def ?? null;
  }

  /** Closes an arena when the player walks in (DETAILED_DESIGN 7.4) and starts its boss. */
  private updateArenas(): void {
    if (this.lockedArena()) return;
    const next = this.arenas.find((a) => a.phase === 'waiting' && shouldLock(a.def, this.player.feet.y));
    if (!next) return;
    next.phase = 'locked';
    this.director.startArena(next.def);
  }

  /** Trees across the top of the mid-boss arena (map letter X): solid until that boss is defeated. */
  private buildGate(): void {
    const cells = this.stage.markers.filter((m) => m.char === this.def.gate.marker);
    const first = cells[0];
    const last = cells[cells.length - 1];
    if (!first || !last) return;
    const t = this.stage.tileSize;
    const zone = this.add.zone((first.at.x + last.at.x) / 2, first.at.y, last.at.x - first.at.x + t, t); // one run on one row
    this.walls.add(zone);
    const trees: (Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse)[] = cells.flatMap((m, i) => [
      addProp(this, this.def.props, m.at, t, i),
      this.add.ellipse(m.at.x + 6, m.at.y + t / 2 - 2, 24, 12, 0x0a0a1e, 0.38).setDepth(1),
    ]);
    this.gate = { zone, trees };
  }

  private openGate(): void {
    if (!this.gate) return;
    this.walls.remove(this.gate.zone, true, true);
    this.tweens.add({ targets: this.gate.trees, alpha: 0, duration: 400, onComplete: () => this.gate?.trees.forEach((tr) => tr.destroy()) });
    this.gate = null;
  }

  private onBossDefeated(kind: ArenaKind): void {
    const arena = this.arenas.find((a) => a.phase === 'locked');
    if (arena) arena.phase = 'cleared'; // the walls open and the camera follows again
    if (kind === this.def.gate.opensAfter) this.openGate();
    if (kind === 'boss') this.finishStage();
  }

  /** The shop is a platform: stepping on it stops the game and opens the goods (GDD 5.5). */
  /** The SHOP platform: a pad on the floor and a bobbing, blinking arrow above it (shown after the mid boss, until the first visit). */
  private addShopPad(at: Vec2): void {
    this.shopAt.push(at);
    this.add.image(at.x, at.y, 'shop_pad').setDepth(1);
    const arrow = this.add.image(at.x, at.y - 26, 'hint_arrow').setScale(artScale('hint_arrow')).setDepth(6).setVisible(false);
    this.tweens.add({ targets: arrow, y: arrow.y - 6, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: arrow, alpha: 0.35, duration: 250, yoyo: true, repeat: -1 });
    this.shopArrows.push(arrow);
  }

  /** The hint is on from the mid boss's defeat until the first visit; off-screen pads also get an arrow at the screen edge (Hud). */
  private updateShopHint(): void {
    const on = !this.shopVisited && this.arenas.some((a) => a.def.kind === 'mid' && a.phase === 'cleared');
    for (const a of this.shopArrows) a.setVisible(on);
    const top = this.cameras.main.scrollY;
    const pad = this.shopAt[0];
    const dir = on && pad ? (pad.y < top ? 'up' : pad.y > top + VIEW_H ? 'down' : null) : null;
    if (dir !== this.shopHint) {
      this.shopHint = dir;
      this.bus.emit('shop-hint', { dir });
    }
  }

  private updateShop(): void {
    this.updateShopHint();
    const feet = this.player.feet;
    const near = (at: Vec2, r: number) => Math.hypot(at.x - feet.x, at.y - feet.y) <= r;
    if (this.shopAt.some((at) => near(at, 14))) {
      if (!this.shopArmed || this.lockedArena()) return;
      this.shopArmed = false;
      this.shopVisited = true;
      this.updateShopHint(); // the Game pauses under the shop, so end the hint now
      this.openShop();
    } else if (!this.shopAt.some((at) => near(at, BALANCE.shop.rearm))) this.shopArmed = true;
  }

  private openShop(): void {
    const data: ShopData = { state: this.shopState(), buy: (item) => this.buyItem(item) };
    this.openOverlay(SceneKey.Shop, data);
  }

  /** Dev only: jump to an arena's entrance so a boss can be tried at once. */
  /** Dev only: a small "D" at the top left (under the HUD band) opens the full-screen debug menu. */
  private createDebugButton(): void {
    const actions = (): DebugData['actions'] => [
      { label: tr(this, this.debugNoGameOver ? 'debug_gameover_off' : 'debug_gameover_on'), run: () => (this.debugNoGameOver = !this.debugNoGameOver) },
      { label: tr(this, 'debug_clear'), run: () => this.debugClear() },
      { label: tr(this, 'debug_game_over'), run: () => this.openOverlay(SceneKey.GameOver, this.session) },
      { label: tr(this, 'debug_shop'), run: () => this.openShop() },
      { label: tr(this, 'debug_mid_boss'), run: () => this.debugWarp('mid') },
      { label: tr(this, 'debug_boss'), run: () => this.debugWarp('boss') },
      { label: tr(this, 'debug_boss_hp'), run: () => this.director.boss.debugWeaken() },
      { label: tr(this, 'debug_gauge'), run: () => this.director.debugFillGauge() },
      { label: tr(this, 'debug_transform'), run: () => this.director.debugTransform() },
      {
        label: tr(this, 'debug_super'),
        run: () => {
          this.director.debugSuper();
          this.pendingSpecial = true; // consumed on the first frame after the cut-in
        },
      },
      { label: tr(this, 'debug_weapon'), run: () => this.director.debugNextTier() },
      { label: tr(this, 'debug_ending'), run: () => this.openOverlay(SceneKey.Ending, { preview: true }) },
    ];
    const box = this.add.rectangle(0, 0, 26, 26, 0x2a1f4a, 0.8).setStrokeStyle(1, 0xffcc33).setScrollFactor(0);
    const d = addLabel(this, 0, 0, 'D', { color: '#ffcc33' }).setScrollFactor(0);
    // Screen-fixed under the zoomed camera: halve the position and the size
    this.add.container(15 / WORLD_ZOOM, (BALANCE.hud.height + 15) / WORLD_ZOOM, [box, d]).setScrollFactor(0).setScale(1 / WORLD_ZOOM).setDepth(1000);
    box.setInteractive({ useHandCursor: true });
    box.on('pointerup', () => this.openOverlay(SceneKey.Debug, { actions: actions() } satisfies DebugData));
  }

  private debugWarp(kind: ArenaKind): void {
    const arena = this.arenas.find((a) => a.def.kind === kind);
    if (!arena || this.lockedArena()) return;
    this.player.place({ x: arena.def.left + arena.def.width / 2, y: arena.def.top + arena.def.height - BALANCE.boss.lockMargin - 4 });
  }

  private shopState(): ShopState {
    return { coins: this.director.run.coins, tier: this.director.tier, armorBought: this.director.armorBought, halfHearts: this.health.halfHearts, maxHalfHearts: this.health.maxHalfHearts };
  }

  private buyItem(item: ShopItem): ShopResult {
    const r = buy(this.shopState(), item);
    if (!r.ok) return r;
    this.director.applyShop(r.state.coins, r.state.tier as WeaponTier, r.state.armorBought);
    this.health = { ...this.health, halfHearts: r.state.halfHearts, maxHalfHearts: r.state.maxHalfHearts };
    this.bus.emit('hearts-changed', { half: this.health.halfHearts, max: this.health.maxHalfHearts });
    return r;
  }

  private emitJumpEvents(from: JumpState['mode'], to: JumpState['mode']): void {
    if (from === to) return;
    if (to === 'air') this.bus.emit('player-jumped', undefined);
    else if (to === 'fall') this.bus.emit('player-fell', undefined);
    else if (to === 'ground' && from === 'air') this.bus.emit('player-landed', undefined);
  }

  private setPhysicsFrozen(frozen: boolean): void {
    if (frozen === this.physicsFrozen) return;
    this.physicsFrozen = frozen;
    if (frozen) this.physics.pause();
    else this.physics.resume();
  }

  private healPlayer(halves: number): void {
    this.health = heal(this.health, halves);
    this.bus.emit('hearts-changed', { half: this.health.halfHearts, max: this.health.maxHalfHearts });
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
    if (result.dead && !this.debugNoGameOver) this.openOverlay(SceneKey.GameOver, this.session);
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
    return cellAt(this.stage, Math.floor(at.x / t), Math.floor(at.y / t)) === 'pit' || this.crumble.isGone(at);
  }

  /** Solid floor with no pit in the surrounding tiles: a place to return to after a fall. */
  private isSafe(at: Vec2): boolean {
    const t = this.stage.tileSize;
    const col = Math.floor(at.x / t);
    const row = Math.floor(at.y / t);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (cellAt(this.stage, col + dx, row + dy) === 'pit' || this.crumble.has({ x: at.x + dx * t, y: at.y + dy * t })) return false;
      }
    }
    return cellAt(this.stage, col, row) === 'floor';
  }

  /** Camera shows the VIEW_W x VIEW_H window at (x, y); x follows the player inside the world width. */
  private placeCamera(camera: Phaser.Cameras.Scene2D.Camera, arena: ArenaDef | null = null): void {
    const worldW = this.stage.cols * this.stage.tileSize;
    const x = arena ? arena.left : Phaser.Math.Clamp(this.player.feet.x - VIEW_W / 2, 0, Math.max(0, worldW - VIEW_W));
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
    this.finishStage();
  }

  /** The boss is down: rate the run, save it and show the result. */
  private finishStage(): void {
    if (this.finished) return;
    this.finished = true;
    const { kills, enemiesTotal, coinsPicked, coinsTotal } = this.director.run;
    const stats: RunStats = { halfHearts: this.health.halfHearts, kills, enemiesTotal, coinsPicked, coinsTotal };
    const rating = rate(stats);
    const outcome = applyStageClear(getSave(this), this.session.stage, rating.rank);
    setSave(this, outcome.save);
    const result: ResultData = { ...this.session, stats, rating, newlyUnlocked: outcome.newlyUnlocked };
    this.openOverlay(this.session.stage === LAST_STAGE ? SceneKey.Ending : SceneKey.Result, result); // the ending leads to the result
  }
}
