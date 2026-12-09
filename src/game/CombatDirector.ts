import Phaser from 'phaser';
import { resolveChest, type ChestContent } from '../core/chest';
import { rollDrops } from '../core/drops';
import type { GameEvents, TypedEmitter } from '../core/events';
import { addSpecial, initialGauges, isEndingSoon, isSpecialReady, isTransformed, pickCrystal, tickTransform, useSpecial, type Gauges } from '../core/gauges';
import { dirToVector } from '../core/movement';
import { pickSpecial, specialInvincible } from '../core/special';
import type { CharacterId, Dir8, Vec2 } from '../core/types';
import { fullStock, maxStock, slashWidth, tickStock, useStock, type SlashStock } from '../core/slash';
import { pierces, weaponDamage, type WeaponTier } from '../core/weapon';
import type { ParsedStage } from '../core/stage-parser';
import { BALANCE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import type { ArenaDef, ArenaKind } from '../core/arena';
import { BeamSystem, type BeamTarget } from './BeamSystem';
import { BOSS_TARGET_ID, BossSystem } from './BossSystem';
import { ChestSystem, type ChestSpawn } from './ChestSystem';
import { EnemyBullets } from './EnemyBullets';
import { EnemySystem, type Enemy, type EnemyGroups, type SpawnPoint } from './EnemySystem';
import { PickupSystem, type PickupKind } from './PickupSystem';
import type { PlayerView } from './PlayerView';
import { SpecialSystem, type SpecialCtx } from './SpecialSystem';

/** What the director asks of the scene (health and time belong to the scene). */
export type DirectorHooks = {
  hurt(halves: number, cause: 'contact' | 'stone', from: Vec2 | null): void;
  heal(halves: number): void;
  canHeal(): boolean;
  invincibleFor(seconds: number): void;
  freeze(seconds: number): void;
  teleport(at: Vec2): void;
  slowPlayer(seconds: number): void;
  grounded(): boolean; // not jumping: shock waves only reach the ground
  slowTime(seconds: number, scale: number): void;
  shake(px: number, seconds: number): void;
  bossDefeated(kind: ArenaKind): void;
};

export type DirectorInput = {
  dt: number;
  facing: Vec2;
  move: Dir8 | null;
  specialPressed: boolean;
  slash: { dir: Vec2; level: number } | null; // a released pull (or the J key) this frame, level 1..3 (R8)
  camTop: number;
  camLeft: number;
  viewHeight: number;
  viewWidth: number;
};

export type DirectorConfig = {
  stage: ParsedStage;
  player: PlayerView;
  character: CharacterId;
  bus: TypedEmitter<GameEvents>;
  groups: EnemyGroups;
  spawns: SpawnPoint[];
  chests: ChestSpawn[];
  hooks: DirectorHooks;
};

export type RunCounters = { kills: number; enemiesTotal: number; coins: number; coinsPicked: number; coinsTotal: number };

/**
 * Everything that fights: beams, enemies, stones, drops, chests, the gauges, the transformation and the
 * special moves. GameScene keeps input, jumping, health and the camera.
 */
export class CombatDirector {
  readonly enemies: EnemySystem;
  readonly bullets: EnemyBullets;
  readonly beams: BeamSystem;
  readonly pickups: PickupSystem;
  readonly chests: ChestSystem;
  readonly specials: SpecialSystem;
  readonly boss: BossSystem;
  armorBought = false; // SHOP: one more heart, once per stage
  private arenaKind: ArenaKind = 'mid';
  gauges: Gauges = initialGauges();
  private surging = false; // the next transformation also fills the special gauge
  tier: WeaponTier = 1;
  slash: SlashStock = fullStock(1);
  private shownStock = '';
  readonly run: RunCounters;
  private readonly player: PlayerView;
  private readonly character: CharacterId;
  private readonly bus: TypedEmitter<GameEvents>;
  private readonly hooks: DirectorHooks;

  constructor(scene: Phaser.Scene, cfg: DirectorConfig) {
    this.player = cfg.player;
    this.character = cfg.character;
    this.bus = cfg.bus;
    this.hooks = cfg.hooks;

    this.bullets = new EnemyBullets(scene, cfg.stage);
    this.enemies = new EnemySystem(scene, cfg.spawns, cfg.groups, this.bullets);
    this.beams = new BeamSystem(scene, cfg.stage, cfg.character);
    this.pickups = new PickupSystem(scene);
    this.chests = new ChestSystem(scene, cfg.chests);
    this.specials = new SpecialSystem(scene, {
      damage: (id, amount, dir, push) => this.damageEnemy(id, amount, dir, push, false),
      fireBeam: (origin, dir, dmg) => this.beams.fireSpecial(origin, dir, dmg),
      teleport: (at) => this.hooks.teleport(at),
      hero: () => this.player.appearance,
    });

    this.boss = new BossSystem(scene, this.bullets, cfg.bus, {
      hurt: (halves, cause, from) => this.hooks.hurt(halves, cause, from),
      slowPlayer: (seconds) => this.hooks.slowPlayer(seconds),
      grounded: () => this.hooks.grounded(),
      freeze: (seconds) => this.hooks.freeze(seconds),
      slowTime: (seconds, scale) => this.hooks.slowTime(seconds, scale),
      shake: (px, seconds) => this.hooks.shake(px, seconds),
      invincibleFor: (seconds) => this.hooks.invincibleFor(seconds),
      summon: (kind, at) => {
        // DETAILED_DESIGN 6.3: at most 6 minions of one kind at a time
        if (this.enemies.list.filter((e) => e.summoned && e.def.id === kind).length >= BALANCE.boss.maxMinions) return;
        this.enemies.summon(kind, at);
      },
      clearMinions: () => this.enemies.clearSummoned(),
      dropCrystal: (at) => {
        if (!this.pickups.spawn('crystal', at, 1)) this.onCrystal();
      },
      surge: (at) => this.surge(at),
      defeated: () => this.hooks.bossDefeated(this.arenaKind),
    });

    const chestCoins = cfg.chests.filter((c) => c.content === 'coin30').length * 30;
    this.run = {
      kills: 0,
      enemiesTotal: cfg.spawns.length,
      coins: 0,
      coinsPicked: 0,
      coinsTotal: cfg.spawns.reduce((sum, sp) => sum + ENEMIES[sp.kind].coin, 0) + chestCoins,
    };
  }

  /** The player cannot move or jump while this is true (dragon breath, tiger claws). */
  /** Where the enemies and the boss stand (for see-through scenery). */
  get standing(): Vec2[] {
    return [...this.enemies.targets, ...this.boss.targets].map((t) => t.pos);
  }

  get immobilized(): boolean {
    return this.specials.immobilizesPlayer;
  }

  get transformed(): boolean {
    return isTransformed(this.gauges);
  }

  /** The player entered a boss arena (the scene has locked the camera). */
  startArena(arena: ArenaDef): void {
    this.arenaKind = arena.kind;
    this.boss.start(arena);
  }

  /** SHOP: the scene has computed the new state; the director owns coins and the weapon tier. */
  applyShop(coins: number, tier: WeaponTier, armorBought: boolean): void {
    if (coins !== this.run.coins) {
      this.run.coins = coins; // spending does not touch coinsPicked: the rating counts what was picked up
      this.bus.emit('coins-changed', { total: coins });
    }
    if (tier !== this.tier) {
      this.tier = tier;
      this.bus.emit('weapon-tier-changed', { tier });
    }
    this.armorBought = armorBought;
  }

  update(input: DirectorInput): void {
    const { dt } = input;
    const feet = this.player.feet;
    this.tickForm(dt);

    const ctx: SpecialCtx = {
      dt,
      player: feet,
      facing: input.facing,
      move: input.move,
      camTop: input.camTop,
      viewHeight: input.viewHeight,
      enemies: [...this.enemies.targets, ...this.boss.targets],
    };
    if (input.specialPressed) this.tryStartSpecial(ctx);
    if (this.specials.playing) this.specials.update(ctx);

    this.enemies.update(dt, feet, input.camTop, input.viewHeight, (def, from) => this.hooks.hurt(def.contactDamage, 'contact', from), () => this.hooks.slowPlayer(BALANCE.poison.slow));
    this.bullets.update(dt, feet, (halves) => this.hooks.hurt(halves, 'stone', null));
    this.boss.update(dt, feet);

    const origins = [feet, ...this.specials.clonePositions(feet)];
    const dmg = weaponDamage(this.character, this.tier, this.transformed);
    const targets = [...this.enemies.targets, ...this.boss.targets];
    this.updateSlash(dt, input.slash, origins, targets, dmg);
    // Case A (docs/tech/R7): the beam only fires while an enemy is on screen
    const onScreen = (p: Vec2) => p.x >= input.camLeft && p.x <= input.camLeft + input.viewWidth && p.y >= input.camTop && p.y <= input.camTop + input.viewHeight;
    const armed = targets.some((t) => onScreen(t.pos));
    this.beams.empowered = this.character === 'tiger' && this.transformed;
    const volley = this.beams.update(dt, origins, input.facing, targets, this.tier, dmg, armed, (id, amount, dir, fromWeapon, wave) => {
      if (fromWeapon && !wave && this.enemies.blocks(id, dir)) return; // the orc's shield: only a crescent or a special gets through
      if (fromWeapon) this.addGauge(BALANCE.gauge.perBeamHit);
      this.damageEnemy(id, amount, dir, BALANCE.enemy.knockback, fromWeapon);
    });
    if (volley) this.bus.emit('beam-fired', { character: this.character });

    this.pickups.update(dt, feet, this.hooks.canHeal(), (kind, value, pos) => this.onPick(kind, value, pos));
    this.chests.update(feet, (content, at) => this.onChest(content, at));
  }

  // --- the crescent slash ---

  private updateSlash(dt: number, pull: DirectorInput['slash'], origins: readonly Vec2[], targets: readonly BeamTarget[], beamDamage: number): void {
    this.slash = tickStock(this.slash, dt, this.character, this.tier);
    const spent = pull ? useStock(this.slash) : null;
    if (pull && spent) {
      this.slash = spent;
      // The pull level scales the weapon tier's slash, at most x1.5 (R8)
      const power = BALANCE.pull.power[pull.level - 1] ?? 1;
      this.beams.fireSlash(origins, pull.dir, targets, beamDamage * BALANCE.slash.damageFactor * power, pierces(this.tier), slashWidth(this.character, this.tier), power);
      this.bus.emit('beam-fired', { character: this.character });
    }
    const max = maxStock(this.tier);
    const key = `${this.slash.stock}/${max}`;
    if (key !== this.shownStock) {
      this.shownStock = key;
      this.bus.emit('slash-stock-changed', { stock: this.slash.stock, max });
    }
  }

  // --- debug menu (dev only) ---

  debugFillGauge(): void {
    this.fillGauge();
  }

  /** Transforms and fills the gauge; with nothing to hit, puts some slimes in front of the player. */
  debugSuper(): void {
    const feet = this.player.feet;
    if (this.standing.length === 0) for (const dx of [-40, -20, 0, 20, 40]) this.enemies.summon('slime', { x: feet.x + dx, y: feet.y - 70 - Math.abs(dx) / 2 });
    this.debugTransform();
    this.fillGauge();
  }

  debugTransform(): void {
    for (let i = 0; i < BALANCE.gauge.crystalsToTransform && !this.transformed; i++) this.onCrystal();
  }

  debugNextTier(): void {
    this.applyShop(this.run.coins, this.tier === 1 ? 2 : this.tier === 2 ? 3 : 1, this.armorBought);
  }

  // --- special gauge, moves ---

  private addGauge(amount: number): void {
    const next = addSpecial(this.gauges, amount * (this.character === 'tiger' ? BALANCE.gauge.femaleGaugeFactor : 1), this.specials.playing);
    if (next === this.gauges) return;
    this.gauges = next;
    this.emitGauge();
  }

  private emitGauge(): void {
    this.bus.emit('special-gauge-changed', { value: this.gauges.special, full: isSpecialReady(this.gauges) });
  }

  private tryStartSpecial(ctx: SpecialCtx): void {
    if (!isSpecialReady(this.gauges) || this.specials.playing) return;
    const id = pickSpecial(this.character, this.tier, this.transformed);
    const mul = this.character === 'tiger' && this.transformed ? BALANCE.gauge.femaleDamageFactor : 1;
    this.gauges = useSpecial(this.gauges);
    this.emitGauge();
    this.hooks.invincibleFor(specialInvincible(id));
    this.specials.start(id, ctx, mul);
    this.bus.emit('special-used', { id });
  }

  // --- crystals and transformation ---

  private onCrystal(): void {
    const r = pickCrystal(this.gauges);
    this.gauges = r.gauges;
    this.bus.emit('crystals-changed', { count: this.gauges.crystals });
    if (!r.transformStarted) return;
    this.hooks.freeze(BALANCE.gauge.transformFreeze); // time stops during the transformation scene
    this.hooks.invincibleFor(BALANCE.gauge.transformFreeze + 0.2);
    this.applyForm();
    this.bus.emit('transform-started', undefined);
    if (this.surging) this.fillGauge();
  }

  /**
   * The late part of the stage 4 / 5 boss fight (GDD 4.3): the missing crystals come out of the boss, and the
   * transformation they start (or the one already running) comes with a full special gauge.
   */
  private surge(at: Vec2): void {
    const missing = BALANCE.gauge.crystalsToTransform - this.gauges.crystals;
    if (this.transformed) this.fillGauge();
    else this.surging = true;
    for (let i = 0; i < missing; i++) {
      const to = { x: at.x + (i - (missing - 1) / 2) * 20, y: at.y };
      if (!this.pickups.spawn('crystal', to, 1)) this.onCrystal();
    }
  }

  private fillGauge(): void {
    this.surging = false;
    this.gauges = { ...this.gauges, special: BALANCE.gauge.specialMax };
    this.emitGauge();
  }

  private tickForm(dt: number): void {
    if (!this.transformed) return;
    const r = tickTransform(this.gauges, dt);
    this.gauges = r.gauges;
    if (r.extended) this.bus.emit('crystals-changed', { count: this.gauges.crystals });
    if (r.ended) {
      this.applyForm();
      this.bus.emit('transform-ended', undefined);
      this.bus.emit('transform-changed', { left: 0 });
      return;
    }
    this.applyForm();
    this.bus.emit('transform-changed', { left: this.gauges.transformLeft });
  }

  private applyForm(): void {
    this.player.setForm(this.transformed, isEndingSoon(this.gauges), this.character === 'dragon' ? BALANCE.gauge.maleSpeedFactor : 1);
  }

  // --- damage, drops, pickups, chests ---

  private damageEnemy(id: number, amount: number, dir: Vec2, push: number, byBeam: boolean): void {
    if (byBeam) this.bus.emit('enemy-hit', { boss: id === BOSS_TARGET_ID });
    if (id === BOSS_TARGET_ID) {
      this.boss.hit(amount);
      return;
    }
    const dead = this.enemies.hit(id, amount, dir, push);
    if (dead) this.onKill(dead, byBeam);
  }

  private onKill(dead: Enemy, byBeam: boolean): void {
    this.bus.emit('enemy-killed', { pos: dead.pos });
    const split = dead.def.split; // the red slime breaks into two small ones (not counted, no drops)
    if (split) for (const side of [-8, 8]) this.enemies.summon(split, { x: dead.pos.x + side, y: dead.pos.y });
    if (dead.def.revive) {
      this.enemies.summon(dead.def.revive, dead.pos); // the zombie gets up again
      this.bus.emit('revive-warn', undefined);
    }
    if (dead.summoned) return; // a boss's minions do not count and drop nothing
    this.run.kills++;
    if (byBeam) this.addGauge(BALANCE.gauge.perKill);
    const drops = rollDrops(dead.def, Math.random);
    if (!this.pickups.spawn('coin', dead.pos, drops.coins)) this.onPick('coin', drops.coins);
    if (drops.heart) this.pickups.spawn('heart', { x: dead.pos.x + 8, y: dead.pos.y }, BALANCE.pickup.heal);
    if (drops.crystal && !this.pickups.spawn('crystal', { x: dead.pos.x - 8, y: dead.pos.y }, 1)) this.onCrystal();
  }

  private onPick(kind: PickupKind, value: number, pos: Vec2 = this.player.feet): void {
    this.bus.emit('pickup', { kind, pos });
    if (kind === 'coin') this.addCoins(value);
    else if (kind === 'heart') this.hooks.heal(value);
    else this.onCrystal();
  }

  private addCoins(n: number): void {
    this.run.coins += n;
    this.run.coinsPicked += n;
    this.bus.emit('coins-changed', { total: this.run.coins });
  }

  private onChest(content: ChestContent, at: Vec2): void {
    this.bus.emit('chest-opened', { pos: at });
    const r = resolveChest(content, this.tier);
    if (r.tier !== this.tier) {
      this.tier = r.tier;
      this.bus.emit('weapon-tier-changed', { tier: this.tier });
    }
    if (r.coins > 0) this.addCoins(r.coins);
    if (r.healHalves > 0) this.hooks.heal(r.healHalves);
    for (let i = 0; i < r.crystals; i++) if (!this.pickups.spawn('crystal', { x: at.x, y: at.y + 10 }, 1)) this.onCrystal();
  }
}
