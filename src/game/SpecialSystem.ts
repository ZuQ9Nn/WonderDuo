import Phaser from 'phaser';
import { artScale } from './art';
import { dirToVector } from '../core/movement';
import { clawOrder, clawPlan, fanAngles, inSector, rainDelays, ringRadius, tsunamiFrontY, type SpecialId } from '../core/special';
import type { Dir8, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';

export type SpecialEnemy = { id: number; pos: Vec2; radius: number };

/** What a special move needs from the world each frame. */
export type SpecialCtx = {
  dt: number;
  player: Vec2; // feet
  facing: Vec2; // unit
  move: Dir8 | null; // live stick direction (steers the dragon breath)
  camTop: number;
  viewHeight: number;
  enemies: readonly SpecialEnemy[];
};

export type SpecialHooks = {
  /** `push` = px the enemy is shoved along `dir` (0 = none). */
  damage(id: number, amount: number, dir: Vec2, push: number): void;
  fireBeam(origin: Vec2, dir: Vec2, damage: number): void;
  teleport(at: Vec2): void;
  hero(): { texture: string; frame: number; flip: boolean; x: number; y: number; scale: number };
};

type Strike = { at: number; pos: Vec2; done: boolean };
type Rain = { id: number; at: number; done: boolean };

/** State of the move being played. One at a time; the union is the per-move memory. */
type Active =
  | { id: 'ring'; t: number; hit: Set<number>; origin: Vec2 }
  | { id: 'spear'; t: number; pos: Vec2; dir: Vec2; travelled: number; hit: Set<number>; strikes: Strike[] }
  | { id: 'tsunami'; t: number; hit: Set<number>; camTop: number; viewHeight: number }
  | { id: 'fan'; t: number }
  | { id: 'clones'; t: number }
  | { id: 'rain'; t: number; list: Rain[]; flashes: { from: Vec2; to: Vec2; t: number }[] }
  | { id: 'breath'; t: number; tick: number; dir: Vec2; origin: Vec2 }
  | { id: 'claws'; t: number; origin: Vec2; order: number[]; plan: ReturnType<typeof clawPlan>; slot: number; hitsDone: number; at: Vec2 | null };

const S = BALANCE.special;
const END_FADE = 0.12; // s the last frame of an effect stays visible

/** Draws and resolves the eight special moves (art: Assets/imags/temp/items.html). */
export class SpecialSystem {
  private active: Active | null = null;
  private mul = 1;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly cloneViews: Phaser.GameObjects.Image[];
  private readonly stamps: Phaser.GameObjects.Image[] = []; // effect pictures, placed anew every frame
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: SpecialHooks,
  ) {
    this.g = scene.add.graphics().setDepth(6);
    this.cloneViews = [0, 1].map(() => scene.add.image(0, 0, 'hero_tiger').setAlpha(0.55).setTint(0x9ac8ff).setDepth(4).setVisible(false));
  }

  get playing(): boolean {
    return this.active !== null;
  }

  get id(): SpecialId | null {
    return this.active?.id ?? null;
  }

  /** The player stands still while the dragon breathes and while the tiger claws. */
  get immobilizesPlayer(): boolean {
    return this.active?.id === 'breath' || this.active?.id === 'claws';
  }

  /** Extra beam origins: the two clones beside the player while "clones" plays. */
  clonePositions(player: Vec2): Vec2[] {
    if (this.active?.id !== 'clones') return [];
    return [-1, 1].map((side) => ({ x: player.x + side * S.clones.offset, y: player.y }));
  }

  start(id: SpecialId, ctx: SpecialCtx, damageMul: number): void {
    this.mul = damageMul;
    const origin = { ...ctx.player };
    switch (id) {
      case 'ring':
        this.active = { id, t: 0, hit: new Set(), origin };
        break;
      case 'spear':
        this.active = { id, t: 0, pos: origin, dir: ctx.facing, travelled: 0, hit: new Set(), strikes: [] };
        break;
      case 'tsunami':
        this.active = { id, t: 0, hit: new Set(), camTop: ctx.camTop, viewHeight: ctx.viewHeight };
        break;
      case 'fan':
        for (const a of fanAngles(S.fan.count, S.fan.spread)) {
          const c = Math.cos(a);
          const s = Math.sin(a);
          this.hooks.fireBeam(origin, { x: ctx.facing.x * c - ctx.facing.y * s, y: ctx.facing.x * s + ctx.facing.y * c }, S.fan.damage * this.mul);
        }
        this.active = { id, t: 0 };
        break;
      case 'clones':
        this.active = { id, t: 0 };
        break;
      case 'rain': {
        const visible = ctx.enemies.filter((e) => e.pos.y >= ctx.camTop && e.pos.y <= ctx.camTop + ctx.viewHeight);
        const delays = rainDelays(visible.length, S.rain.time);
        this.active = { id, t: 0, list: visible.map((e, i) => ({ id: e.id, at: delays[i] ?? 0, done: false })), flashes: [] };
        break;
      }
      case 'breath':
        this.active = { id, t: 0, tick: 0, dir: ctx.facing, origin };
        break;
      case 'claws': {
        const order = clawOrder(origin, ctx.enemies.filter((e) => e.pos.y >= ctx.camTop && e.pos.y <= ctx.camTop + ctx.viewHeight), S.claws.maxEnemies);
        this.active = { id, t: 0, origin, order, plan: clawPlan(order.length), slot: -1, hitsDone: 0, at: null };
        break;
      }
    }
  }

  update(ctx: SpecialCtx): void {
    this.clearDrawing();
    const a = this.active;
    if (!a) return;
    a.t += ctx.dt;
    let done = false;
    switch (a.id) {
      case 'ring': done = this.ring(a, ctx); break;
      case 'spear': done = this.spear(a, ctx); break;
      case 'tsunami': done = this.tsunami(a, ctx); break;
      case 'fan': done = a.t >= 0.3; break;
      case 'clones': done = this.clones(a, ctx); break;
      case 'rain': done = this.rain(a, ctx); break;
      case 'breath': done = this.breath(a, ctx); break;
      case 'claws': done = this.claws(a, ctx); break;
    }
    if (done) this.finish();
  }

  private finish(): void {
    this.active = null;
    this.clearDrawing();
    for (const v of this.cloneViews) v.setVisible(false);
  }

  private clearDrawing(): void {
    this.g.clear();
    for (const s of this.stamps) s.setVisible(false);
    this.used = 0;
  }

  /** One effect picture for this frame only (images are reused). */
  private stamp(key: string, frame: number, x: number, y: number): Phaser.GameObjects.Image {
    let s = this.stamps[this.used];
    if (!s) this.stamps.push((s = this.scene.add.image(0, 0, key).setDepth(6)));
    this.used++;
    return s.setTexture(key, frame).setPosition(x, y).setOrigin(0.5).setRotation(0).setScale(artScale(key)).setAlpha(1).setFlip(false, false).setVisible(true);
  }

  private ring(a: Extract<Active, { id: 'ring' }>, ctx: SpecialCtx): boolean {
    const r = ringRadius(a.t);
    for (const e of ctx.enemies) {
      if (a.hit.has(e.id)) continue;
      const dx = e.pos.x - a.origin.x;
      const dy = e.pos.y - a.origin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > r + e.radius) continue;
      a.hit.add(e.id);
      const dir = dist === 0 ? { x: 0, y: -1 } : { x: dx / dist, y: dy / dist };
      this.hooks.damage(e.id, S.ring.damage * this.mul, dir, S.ring.push);
    }
    const alpha = 1 - Math.min(1, a.t / (S.ring.time + END_FADE)) * 0.6;
    const cy = a.origin.y - 8;
    this.g.lineStyle(7, 0x2a7ad8, alpha * 0.5).strokeCircle(a.origin.x, cy, r);
    this.g.lineStyle(3, 0x4fd8ff, alpha).strokeCircle(a.origin.x, cy, r);
    this.g.lineStyle(1, 0xffffff, alpha).strokeCircle(a.origin.x, cy, r * 0.82);
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + a.t * 6;
      this.g.fillStyle(0xe8f8ff, alpha).fillRect(a.origin.x + Math.cos(ang) * (r + 5) - 1, cy + Math.sin(ang) * (r + 5) - 1, 3, 3);
    }
    return a.t >= S.ring.time + END_FADE;
  }

  private spear(a: Extract<Active, { id: 'spear' }>, ctx: SpecialCtx): boolean {
    const sp = S.spear;
    if (a.travelled < sp.range) {
      const step = sp.speed * ctx.dt;
      a.pos = { x: a.pos.x + a.dir.x * step, y: a.pos.y + a.dir.y * step };
      a.travelled += step;
      for (const e of ctx.enemies) {
        if (a.hit.has(e.id) || Math.hypot(e.pos.x - a.pos.x, e.pos.y - a.pos.y) > 8 + e.radius) continue;
        a.hit.add(e.id);
        this.hooks.damage(e.id, sp.damage * this.mul, a.dir, 0);
        for (let k = 1; k <= sp.strikes; k++) a.strikes.push({ at: a.t + sp.strikeGap * k, pos: { ...e.pos }, done: false });
      }
      this.stamp('fx_spear', 0, a.pos.x - a.dir.x * 12, a.pos.y - a.dir.y * 12 - 8).setRotation(Math.atan2(a.dir.y, a.dir.x));
    }
    for (const s of a.strikes) {
      if (s.done && a.t - s.at < END_FADE) {
        this.g.fillStyle(0xffe066, 0.3).fillCircle(s.pos.x, s.pos.y, sp.strikeRadius);
        this.stamp('fx_bolt', Math.min(2, Math.floor(((a.t - s.at) / END_FADE) * 3)), s.pos.x, s.pos.y + 4).setOrigin(0.5, 1);
      }
      if (s.done || a.t < s.at) continue;
      s.done = true;
      for (const e of ctx.enemies) {
        if (Math.hypot(e.pos.x - s.pos.x, e.pos.y - s.pos.y) <= sp.strikeRadius + e.radius) {
          this.hooks.damage(e.id, sp.strikeDamage * this.mul, { x: 0, y: -1 }, 0);
        }
      }
    }
    return a.travelled >= sp.range && a.strikes.every((s) => s.done && a.t - s.at >= END_FADE);
  }

  private tsunami(a: Extract<Active, { id: 'tsunami' }>, ctx: SpecialCtx): boolean {
    const front = tsunamiFrontY(a.t, a.camTop, a.viewHeight);
    for (const e of ctx.enemies) {
      if (a.hit.has(e.id) || e.pos.y < front) continue;
      a.hit.add(e.id);
      this.hooks.damage(e.id, S.tsunami.damage * this.mul, { x: 0, y: -1 }, 0);
    }
    const bottom = a.camTop + a.viewHeight;
    this.g.fillStyle(0x3aa0ff, 0.45).fillRect(0, front + 12, 480, Math.max(0, bottom - front - 12));
    for (let x = 0; x < 480; x += 32) this.stamp('fx_wave', Math.floor(a.t * 8) % 2, x, front - 12).setOrigin(0, 0).setAlpha(0.85);
    return a.t >= S.tsunami.time + END_FADE;
  }

  private clones(a: Extract<Active, { id: 'clones' }>, ctx: SpecialCtx): boolean {
    const hero = this.hooks.hero();
    this.clonePositions(ctx.player).forEach((p, i) => this.cloneViews[i]?.setTexture(hero.texture, hero.frame).setFlipX(hero.flip).setScale(hero.scale).setPosition(p.x, hero.y + p.y - ctx.player.y).setVisible(true));
    return a.t >= S.clones.time;
  }

  private rain(a: Extract<Active, { id: 'rain' }>, ctx: SpecialCtx): boolean {
    for (const r of a.list) {
      if (r.done || a.t < r.at) continue;
      r.done = true;
      const e = ctx.enemies.find((x) => x.id === r.id);
      if (!e) continue; // already dead
      this.hooks.damage(e.id, S.rain.damage * this.mul, { x: 0, y: -1 }, 0);
      a.flashes.push({ from: { x: e.pos.x, y: e.pos.y - 90 }, to: { x: e.pos.x, y: e.pos.y }, t: a.t });
    }
    for (const f of a.flashes) {
      const k = (a.t - f.t) / 0.18; // a sword of light drops onto the spot
      if (k < 1) {
        const y = f.from.y + (f.to.y - f.from.y) * Math.min(1, k * 1.6);
        this.stamp('fx_sword', 0, f.to.x, y).setOrigin(0.5, 1).setFlipY(true);
        if (k > 0.6) this.g.fillStyle(0xfff1a8, 0.6).fillEllipse(f.to.x, f.to.y, 26, 9);
      }
    }
    return a.t >= S.rain.time + 0.2;
  }

  private breath(a: Extract<Active, { id: 'breath' }>, ctx: SpecialCtx): boolean {
    const b = S.breath;
    if (ctx.move !== null) a.dir = dirToVector(ctx.move); // the stick steers the flame
    a.tick += ctx.dt;
    while (a.tick >= b.tick) {
      a.tick -= b.tick;
      for (const e of ctx.enemies) {
        if (inSector(a.origin, a.dir, b.halfAngle, b.length, e.pos, e.radius)) this.hooks.damage(e.id, b.tickDamage * this.mul, a.dir, 0);
      }
    }
    const angle = Math.atan2(a.dir.y, a.dir.x);
    // The faint sector is what burns; the flame picture is stretched over it
    this.g.fillStyle(0xff8a2a, 0.2).slice(a.origin.x, a.origin.y - 8, b.length, angle - b.halfAngle, angle + b.halfAngle).fillPath();
    this.stamp('fx_flame', Math.floor(a.t * 14) % 3, a.origin.x, a.origin.y - 8).setOrigin(0, 0.5).setRotation(angle).setScale((b.length / 96) * artScale('fx_flame'), ((Math.tan(b.halfAngle) * b.length) / 30) * artScale('fx_flame'));
    return a.t >= b.time;
  }

  private claws(a: Extract<Active, { id: 'claws' }>, ctx: SpecialCtx): boolean {
    const { slot: slotTime, hits, damage } = a.plan;
    const slot = Math.floor(a.t / slotTime);
    if (slot >= Math.max(1, a.order.length)) {
      this.hooks.teleport(a.origin); // back to where the move began
      return true;
    }
    if (slot !== a.slot) {
      a.slot = slot;
      a.hitsDone = 0;
      const e = ctx.enemies.find((x) => x.id === a.order[slot]);
      a.at = e ? { ...e.pos } : null;
      if (a.at) this.hooks.teleport(a.at);
    }
    const into = (a.t - slot * slotTime) / slotTime; // 0..1 within this enemy's slot
    const target = a.order[slot];
    while (a.at && target !== undefined && a.hitsDone < hits && into >= a.hitsDone / hits) {
      this.hooks.damage(target, damage * this.mul, { x: 0, y: -1 }, 0);
      a.hitsDone++;
    }
    if (a.at) {
      const swipe = (into * hits) % 1; // one slash per hit, from alternating sides
      this.stamp('fx_claw', Math.min(2, Math.floor(swipe * 3)), a.at.x, a.at.y - 8).setScale(1.4 * artScale('fx_claw')).setFlipX(a.hitsDone % 2 === 0);
    }
    return false;
  }
}
