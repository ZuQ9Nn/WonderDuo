import Phaser from 'phaser';
import { initialAi, shieldBlocks, stepAi, type AiState } from '../core/ai';
import { circlesOverlap } from '../core/combat';
import { shouldDespawn, shouldSpawn } from '../core/spawn';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { ENEMIES, type EnemyDef, type EnemyId } from '../data/enemies';
import { SIZE } from '../data/sizes';
import type { BeamTarget } from './BeamSystem';
import type { EnemyBullets } from './EnemyBullets';
import { depthAt } from './PropsView';
import { artScale } from './art';

export type SpawnPoint = { kind: EnemyId; at: Vec2; spawned: boolean };
export type Enemy = {
  id: number;
  def: EnemyDef;
  ai: AiState;
  pos: Vec2;
  hp: number;
  summoned: boolean; // called by a boss: not counted, drops nothing
  flash: number;
  host: Phaser.GameObjects.Rectangle; // invisible physics body
  visual: Phaser.GameObjects.Sprite;
  facingLeft: boolean;
  guard: Vec2 | null; // the orc's shield direction while it is up
  intangible: boolean; // faded ghost / zombie still lying
  shadow: Phaser.GameObjects.Ellipse;
};
export type EnemyGroups = { walls: Phaser.Physics.Arcade.StaticGroup; pits: Phaser.Physics.Arcade.StaticGroup };

const TELEGRAPH_HZ = 8; // GAME_FEEL 4.1
const DEATH_TIME = 250; // ms

export class EnemySystem {
  readonly list: Enemy[] = [];
  private readonly ground: Phaser.Physics.Arcade.Group;
  private readonly air: Phaser.Physics.Arcade.Group;
  private nextId = 1;
  private readonly puddles: { pos: Vec2; life: number; view: Phaser.GameObjects.Arc }[] = [];
  private readonly marks: Phaser.GameObjects.Graphics; // shields and slam warnings, redrawn every frame

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly spawns: SpawnPoint[],
    groups: EnemyGroups,
    private readonly bullets: EnemyBullets,
  ) {
    this.marks = scene.add.graphics().setDepth(3.5);
    this.ground = scene.physics.add.group();
    this.air = scene.physics.add.group();
    scene.physics.add.collider(this.ground, groups.walls);
    scene.physics.add.collider(this.ground, groups.pits); // ground enemies cannot cross a pit
    scene.physics.add.collider(this.air, groups.walls); // bees fly over pits but not through trees
    scene.physics.add.collider(this.ground, this.ground); // groups push each other apart a little
    scene.physics.add.collider(this.air, this.air);
  }

  get targets(): BeamTarget[] {
    return this.list.filter((e) => !e.intangible).map((e) => ({ id: e.id, pos: e.pos, radius: e.def.radius }));
  }

  /** `onContact(def)` fires every frame an enemy overlaps the player; the scene decides about invincibility. */
  update(dt: number, player: Vec2, camTop: number, viewHeight: number, onContact: (def: EnemyDef, from: Vec2) => void, onPoison: () => void): void {
    this.updatePuddles(dt, player, onPoison);
    for (const sp of this.spawns) {
      if (sp.spawned || this.list.length >= BALANCE.enemy.maxActive) continue;
      if (shouldSpawn(sp.at.y, camTop, viewHeight)) {
        sp.spawned = true;
        this.create(sp);
      }
    }

    this.marks.clear();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (!e) continue;
      const body = e.host.body as Phaser.Physics.Arcade.Body;
      e.pos = { x: body.center.x, y: body.center.y };
      if (shouldDespawn(e.pos.y, camTop, viewHeight)) {
        this.remove(e, i);
        continue;
      }
      const contact = !e.intangible && circlesOverlap(e.pos, e.def.radius, player, BALANCE.enemy.playerRadius);
      if (contact) onContact(e.def, e.pos);

      const { state, out } = stepAi(e.def.id, e.ai, { self: e.pos, target: player, dt, contact });
      e.ai = state;
      body.setVelocity(out.velocity.x, out.velocity.y);
      e.intangible = out.intangible;
      const lying = e.ai.phase === 'down'; // not dead yet: keep it solid and mark it
      e.visual.setAlpha(out.intangible && !out.stone && !lying ? 0.35 : 1);
      if (lying) this.drawAlert(e.pos.x, e.pos.y - e.def.radius * 2 - 10 - Math.abs(Math.sin(this.scene.time.now / 120)) * 3);
      if (out.stone) e.visual.anims.pause();
      else if (e.visual.anims.isPaused) e.visual.anims.resume();
      if (out.drop) this.puddles.push({ pos: { ...e.pos }, life: BALANCE.poison.life, view: this.scene.add.circle(e.pos.x, e.pos.y, BALANCE.poison.radius, 0x9ad83a, 0.45).setDepth(0.5) });
      if (out.fire) this.fire(e, out.fire);
      e.guard = out.guard;
      if (out.guard) {
        const a = Math.atan2(out.guard.y, out.guard.x);
        const r = e.def.radius + 3;
        this.marks.lineStyle(3, 0x1a1428).beginPath().arc(e.pos.x, e.pos.y - 4, r, a - 1, a + 1).strokePath();
        this.marks.lineStyle(1, 0xd8e0ee).beginPath().arc(e.pos.x, e.pos.y - 4, r, a - 1, a + 1).strokePath();
      }
      if (out.warn) this.marks.fillStyle(0xff2a2a, 0.3).fillCircle(out.warn.at.x, out.warn.at.y, out.warn.radius);
      if (out.slam) {
        const { at, radius } = out.slam;
        const boom = this.scene.add.circle(at.x, at.y, radius, 0xc8a070, 0.8).setDepth(2);
        this.scene.tweens.add({ targets: boom, scale: 1.3, alpha: 0, duration: DEATH_TIME, onComplete: () => boom.destroy() });
        if (circlesOverlap(at, radius, player, BALANCE.enemy.playerRadius)) onContact(e.def, at);
      }

      e.flash = Math.max(0, e.flash - dt);
      const blinkRed = out.telegraph && Math.floor(this.scene.time.now / 1000 * TELEGRAPH_HZ * 2) % 2 === 0;
      if (e.flash > 0) e.visual.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else if (blinkRed) e.visual.setTint(0xff2a2a).setTintMode(Phaser.TintModes.MULTIPLY);
      else if (out.stone) e.visual.setTint(0x6c6c78).setTintMode(Phaser.TintModes.MULTIPLY);
      else e.visual.clearTint();
      if (Math.abs(out.velocity.x) > 4) e.facingLeft = out.velocity.x < 0; // the art looks right
      const art = artScale(e.visual.texture.key);
      e.visual.setFlipX(e.facingLeft).setPosition(e.pos.x, e.pos.y - e.def.radius).setScale(SIZE[e.def.id] * art * (1 + out.squish * 0.3), SIZE[e.def.id] * art * (1 - out.squish));
      e.shadow.setPosition(e.pos.x, e.pos.y);
      e.visual.setDepth(depthAt(e.pos.y));
    }
  }

  /** A bouncing "!" with its bottom at about (x, y + 5). */
  private drawAlert(x: number, y: number): void {
    this.marks.fillStyle(0x1a1428).fillRect(x - 3, y - 8, 6, 10).fillRect(x - 3, y + 2, 6, 5);
    this.marks.fillStyle(0xffd23a).fillRect(x - 2, y - 7, 4, 8).fillRect(x - 2, y + 3, 4, 3);
  }

  private updatePuddles(dt: number, player: Vec2, onPoison: () => void): void {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      if (!p) continue;
      p.life -= dt;
      if (circlesOverlap(p.pos, BALANCE.poison.radius, player, BALANCE.enemy.playerRadius)) onPoison();
      if (p.life <= 0) {
        p.view.destroy();
        this.puddles.splice(i, 1);
      }
    }
  }

  /** One shot, or a fan of `spread` shots around the aim. */
  private fire(e: Enemy, aim: Vec2): void {
    const n = e.def.shot?.spread ?? 1;
    for (let k = 0; k < n; k++) {
      const a = Math.atan2(aim.y, aim.x) + (k - (n - 1) / 2) * BALANCE.enemyAi.spreadStep;
      this.bullets.fire(e.pos, { x: Math.cos(a), y: Math.sin(a) }, e.def.shot);
    }
  }

  /** The orc's raised shield stops a straight beam coming from the front. */
  blocks(id: number, beamDir: Vec2): boolean {
    const guard = this.list.find((e) => e.id === id)?.guard;
    return !!guard && shieldBlocks(guard, beamDir);
  }

  /** Applies a beam hit. Returns the enemy when it died (the caller handles drops and counters). */
  hit(id: number, damage: number, dir: Vec2, push: number = BALANCE.enemy.knockback): Enemy | null {
    const i = this.list.findIndex((e) => e.id === id);
    const e = this.list[i];
    if (!e) return null;
    e.hp -= damage;
    e.flash = BALANCE.enemy.hitFlash;
    const body = e.host.body as Phaser.Physics.Arcade.Body;
    body.x += dir.x * push;
    body.y += dir.y * push;
    if (e.hp > 0) return null;
    this.remove(e, i, true);
    return e;
  }

  /** A boss calls a minion: it does not count toward the kill ratio and is removed with the boss. */
  summon(kind: EnemyId, at: Vec2): void {
    this.create({ kind, at, spawned: true }, true);
  }

  /** Removes every summoned minion without drops (the boss died). */
  clearSummoned(): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (e?.summoned) this.remove(e, i, true);
    }
  }

  private create(sp: SpawnPoint, summoned = false): void {
    const def = ENEMIES[sp.kind];
    const d = def.radius * 2;
    const id = this.nextId++;
    const host = this.scene.add.rectangle(sp.at.x, sp.at.y, d, d).setVisible(false);
    (def.flying ? this.air : this.ground).add(host);
    const body = host.body as Phaser.Physics.Arcade.Body;
    body.setSize(d, d);
    const sheet = def.sheet ?? def.id;
    const visual = this.scene.add.sprite(sp.at.x, sp.at.y, sheet, 0).setDepth(3).setScale(SIZE[def.id] * artScale(sheet)).play(`${sheet}-move`);
    const shadow = this.scene.add.ellipse(sp.at.x, sp.at.y, d + 4, 6, 0x000000, 0.3).setDepth(1);
    this.list.push({ id, def, ai: initialAi(def.id, id), pos: { ...sp.at }, hp: def.hp, summoned, flash: 0, host, visual, facingLeft: false, guard: null, intangible: def.id === 'risen' || def.id === 'clerkRisen' || def.id === 'gargoyle', shadow });
  }

  private remove(e: Enemy, index: number, killed = false): void {
    this.list.splice(index, 1);
    e.host.destroy();
    e.shadow.destroy();
    if (!killed) {
      e.visual.destroy();
      return;
    }
    // Death: swell and fade (GAME_FEEL 4.1; the debris is in Fx)
    this.scene.tweens.add({ targets: e.visual, scale: SIZE[e.def.id] * 1.6, alpha: 0, duration: DEATH_TIME, onComplete: () => e.visual.destroy() });
  }
}
