import Phaser from 'phaser';
import { circlesOverlap, normalize } from '../core/combat';
import { attackDef, initialBoss, hitBoss, stepBoss, type BossAction, type BossState } from '../core/boss';
import type { ArenaDef } from '../core/arena';
import type { GameEvents, TypedEmitter } from '../core/events';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { BOSS_COUNTS, BOSSES, type BossAttackId, type BossDef, type BossId } from '../data/bosses';
import type { EnemyId } from '../data/enemies';
import { SIZE } from '../data/sizes';
import type { BeamTarget } from './BeamSystem';
import type { EnemyBullets } from './EnemyBullets';
import { BossShatter } from './BossShatter';
import { depthAt } from './PropsView';
import { artScale } from './art';

export const BOSS_TARGET_ID = 1_000_000; // ids of grunts count up from 1

/** What the boss asks of the scene (health, time and the camera belong to the scene). */
export type BossHooks = {
  hurt(halves: number, cause: 'contact' | 'stone', from: Vec2 | null): void;
  slowPlayer(seconds: number): void;
  grounded(): boolean;
  freeze(seconds: number): void;
  slowTime(seconds: number, scale: number): void;
  shake(px: number, seconds: number): void;
  invincibleFor(seconds: number): void;
  summon(kind: EnemyId, at: Vec2): void;
  clearMinions(): void;
  dropCrystal(at: Vec2): void;
  surge(at: Vec2): void; // beast souls come out so the hero can transform and use a super special
  defeated(): void; // the death sequence is over
};

type Thread = { pos: Vec2; vel: Vec2; travelled: number; view: Phaser.GameObjects.Arc };
type Web = { pos: Vec2; life: number; view: Phaser.GameObjects.Arc };
type Head = { from: Vec2; to: Vec2; pos: Vec2; t: number; view: Phaser.GameObjects.Image; radius: number };

const BLINK_HZ = 8;
const VANISH_TIME = 0.4; // GDD 7.4: the witch fades for 0.4 s, the arrival spot glows for 0.5 s
const THORN_COLOR = 0x3fae4a;

/** One mid-boss or boss at a time: the pure state machine drives it, this class draws and applies the effects. */
export class BossSystem {
  private def: BossDef | null = null;
  private arena: ArenaDef | null = null;
  private state: BossState | null = null;
  private pos: Vec2 = { x: 0, y: 0 };
  private dir: 1 | -1 = 1;
  private flash = 0;
  private enrageFlash = 0;
  private hidden = false;
  private lift = 0; // px the body is lifted (the spider's leap)
  private leapFrom: Vec2 = { x: 0, y: 0 };
  private leapTo: Vec2 = { x: 0, y: 0 };
  private blinkTo: Vec2 = { x: 0, y: 0 };
  private marks: Vec2[] = [];
  private stunned = false; // after a charge: the opening
  private thornLeft = 0;
  private visual: Phaser.GameObjects.Sprite | null = null;
  private shadow: Phaser.GameObjects.Ellipse | null = null;
  private readonly mark: Phaser.GameObjects.Arc; // leap shadow / blink arrival glow (reused)
  private readonly lane: Phaser.GameObjects.Line; // where the charge will go
  private readonly markViews: Phaser.GameObjects.Arc[] = [];
  private readonly threads: Thread[] = [];
  private readonly webs: Web[] = [];
  private readonly heads: Head[] = []; // the knight's thrown head
  private readonly waves: { at: Vec2; r: number; view: Phaser.GameObjects.Arc }[] = []; // the giant's shock waves
  private readonly bats: Phaser.GameObjects.Sprite[] = []; // the count, scattered
  private slam: { from: Vec2; to: Vec2; t: number } | null = null; // the giant bat's body slam
  private dying = false;

  /** For tests. */
  get dyingNow(): boolean {
    return this.dying;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bullets: EnemyBullets,
    private readonly bus: TypedEmitter<GameEvents>,
    private readonly hooks: BossHooks,
  ) {
    this.mark = scene.add.circle(0, 0, 10, 0xff3030, 0.35).setDepth(1).setVisible(false);
    this.lane = scene.add.line(0, 0, 0, 0, 0, 0, 0xff3030, 0.35).setOrigin(0, 0).setDepth(1).setVisible(false);
  }

  get active(): boolean {
    return this.def !== null;
  }

  /** Beam / special target: only while the boss is on the field and can be hurt. */
  get targets(): BeamTarget[] {
    if (!this.def || !this.state || this.hidden || this.dying) return [];
    if (this.state.phase === 'intro' || this.state.phase === 'dead') return [];
    return [{ id: BOSS_TARGET_ID, pos: this.pos, radius: this.def.radius }];
  }

  start(arena: ArenaDef): void {
    const def = BOSSES[arena.boss];
    this.def = def;
    this.arena = arena;
    this.state = initialBoss(def.id);
    this.pos = { ...arena.bossAt };
    this.dir = 1;
    this.dying = false;
    this.hidden = false;
    const d = def.radius * 2;
    this.visual = this.scene.add.sprite(this.pos.x, this.pos.y, `boss_${def.id}`, 0).setDepth(3).setScale(SIZE[def.id] * artScale(`boss_${def.id}`)).play(`${def.id}-idle`);
    this.shadow = this.scene.add.ellipse(this.pos.x, this.pos.y, d + 6, 8, 0x000000, 0.3).setDepth(1);
    this.bus.emit('boss-intro', { id: def.id });
    if (def.surge === 'appear') this.surge();
    this.bus.emit('boss-hp-changed', { hp: def.hp, max: def.hp });
    this.hooks.shake(2, 0.6); // GAME_FEEL 4.3
  }

  update(dt: number, player: Vec2): void {
    if (!this.def || !this.state || !this.arena || !this.visual || !this.shadow || this.dying) return;
    const def = this.def;
    const { state, out } = stepBoss(this.state, def.id, dt);
    this.state = state;
    this.stunned = state.phase === 'recover' && (state.attack === 'charge' || state.attack === 'dive');
    this.flash = Math.max(0, this.flash - dt);
    this.enrageFlash = Math.max(0, this.enrageFlash - dt);

    if (out.walking) this.walk(dt);
    if (out.windupStarted) {
      this.beginWindup(out.windupStarted, player);
      this.bus.emit('boss-warn', undefined);
    }
    if (out.telegraph) this.telegraph(out.telegraph.attack, out.telegraph.progress, state.enraged);
    else this.endTelegraph();
    for (const a of out.actions) this.act(a, player);
    this.updateScatter(player);
    const dashing = this.updateSlam(dt);
    this.updateHeads(dt, player);
    this.updateWaves(dt, player);

    this.updateThorns(dt, player);
    this.updateThreads(dt, player);
    this.updateWebs(dt, player);

    const radius = state.attack === 'dive' ? BALANCE.boss.dive.radius : def.radius;
    const touching = state.phase !== 'intro' && !this.hidden && circlesOverlap(this.pos, radius, player, BALANCE.enemy.playerRadius);
    if (touching) this.hooks.hurt(dashing ? BALANCE.boss.dive.damage : BALANCE.boss.contactDamage, 'contact', this.pos);

    this.draw(out.telegraph !== null);
  }

  /** Dev only: leaves the boss one hit from death (and past the half-HP change). */
  debugWeaken(): void {
    if (this.state && !this.dying && this.state.phase !== 'intro') this.hit(Math.max(0, this.state.hp - 5));
  }

  /** A beam / special hit. Returns true when it was the killing blow. */
  hit(amount: number): boolean {
    if (!this.def || !this.state || this.dying) return false;
    const r = hitBoss(this.state, this.def.id, amount);
    if (r.state === this.state) return false; // the intro: invulnerable
    this.state = r.state;
    this.flash = BALANCE.boss.hitFlash;
    this.bus.emit('boss-hp-changed', { hp: r.state.hp, max: this.def.hp });
    if (r.enragedNow) {
      this.enrageFlash = BALANCE.boss.enrageFlash; // GAME_FEEL 4.3: a hit stop and the body glows red
      this.hooks.freeze(BALANCE.boss.enrageHitStop);
      this.bus.emit('boss-enraged', undefined);
      if (this.def.surge === 'half') this.surge();
    }
    if (r.died) this.die();
    return r.died;
  }

  /** Just below the boss, kept inside the arena. */
  private surge(): void {
    if (!this.def || !this.arena) return;
    const y = Math.min(this.arena.top + this.arena.height - 24, this.pos.y + this.def.radius + 28);
    this.hooks.surge({ x: this.pos.x, y });
  }

  // --- attacks ---

  private walk(dt: number): void {
    const a = this.arena;
    const def = this.def;
    if (!a || !def) return;
    this.pos.x += this.dir * def.speed * dt;
    const min = a.left + 40;
    const max = a.left + a.width - 40;
    if (this.pos.x < min || this.pos.x > max) {
      this.pos.x = Math.min(max, Math.max(min, this.pos.x));
      this.dir = this.dir === 1 ? -1 : 1;
    }
  }

  /** Decides the target spots when the telegraph starts: they are fixed so the player can read them. */
  private beginWindup(attack: BossAttackId, player: Vec2): void {
    const a = this.arena;
    if (!a) return;
    if (attack === 'leap') {
      this.leapFrom = { ...this.pos };
      this.leapTo = { x: Math.min(a.left + a.width - 24, Math.max(a.left + 24, player.x)), y: Math.min(a.top + a.height - 24, Math.max(a.top + 70, player.y)) };
    } else if (attack === 'charge') {
      this.leapFrom = { ...this.pos };
      this.leapTo = this.wallToward(player);
    } else if (attack === 'blink' || attack === 'scatter') {
      this.blinkTo = this.pickBlinkSpot(player);
    } else if (attack === 'thorns') {
      this.marks = [{ ...player }];
      const count = this.def?.zones?.[this.state?.enraged ? 1 : 0] ?? BOSS_COUNTS.thornMarks;
      for (let i = 1; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 30 + Math.random() * 40;
        this.marks.push({ x: Math.min(a.left + a.width - 16, Math.max(a.left + 16, player.x + Math.cos(ang) * r)), y: Math.min(a.top + a.height - 16, Math.max(a.top + 60, player.y + Math.sin(ang) * r)) });
      }
    }
  }

  /** Where a charge from here through the player ends: the arena's wall. */
  private wallToward(player: Vec2): Vec2 {
    const a = this.arena;
    if (!a) return this.pos;
    const m = BALANCE.boss.charge.margin;
    const d = normalize({ x: player.x - this.pos.x, y: player.y - this.pos.y });
    const reach = (from: number, v: number, min: number, max: number) => (v > 0 ? (max - from) / v : v < 0 ? (min - from) / v : Infinity);
    const t = Math.max(0, Math.min(reach(this.pos.x, d.x, a.left + m, a.left + a.width - m), reach(this.pos.y, d.y, a.top + m + 30, a.top + a.height - m)));
    return Number.isFinite(t) ? { x: this.pos.x + d.x * t, y: this.pos.y + d.y * t } : this.pos;
  }

  private pickBlinkSpot(player: Vec2): Vec2 {
    const a = this.arena;
    if (!a) return this.pos;
    let best: Vec2 = { x: a.left + a.width / 2, y: a.top + 120 };
    for (let i = 0; i < 6; i++) {
      const c = { x: a.left + 40 + Math.random() * (a.width - 80), y: a.top + 70 + Math.random() * 200 };
      best = c;
      if (Math.hypot(c.x - player.x, c.y - player.y) > 90) break;
    }
    return best;
  }

  private telegraph(attack: BossAttackId, progress: number, enraged: boolean): void {
    const def = this.def;
    if (!def) return;
    if (attack === 'leap') {
      const f = BALANCE.boss.leap.flightFraction;
      this.mark.setVisible(true).setPosition(this.leapTo.x, this.leapTo.y).setRadius(BALANCE.boss.leap.landRadius * (0.4 + 0.6 * progress)).setFillStyle(0xff3030, 0.35);
      const flight = (progress - (1 - f)) / f; // the last part of the telegraph is the jump
      if (flight > 0) {
        this.pos = { x: this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * flight, y: this.leapFrom.y + (this.leapTo.y - this.leapFrom.y) * flight };
        this.lift = Math.sin(Math.PI * flight) * 36;
      }
    } else if (attack === 'charge') {
      const f = BALANCE.boss.charge.fraction;
      const dash = (progress - (1 - f)) / f;
      this.lane.setVisible(dash <= 0).setTo(this.leapFrom.x, this.leapFrom.y, this.leapTo.x, this.leapTo.y).setLineWidth(this.def ? this.def.radius : 12);
      if (dash > 0) this.pos = { x: this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * dash, y: this.leapFrom.y + (this.leapTo.y - this.leapFrom.y) * dash };
    } else if (attack === 'scatter') {
      // The warning before it bursts into bats: a purple ring closes in on the body
      this.mark.setVisible(true).setPosition(this.pos.x, this.pos.y - def.radius).setRadius(64 - 36 * progress).setFillStyle(0xb04aff, 0.35 + 0.35 * progress);
    } else if (attack === 'blink') {
      const windup = attackDef(def, 'blink', enraged).windup;
      const vanish = VANISH_TIME / windup;
      this.hidden = progress >= vanish;
      this.lift = 0;
      if (progress >= vanish) this.mark.setVisible(true).setPosition(this.blinkTo.x, this.blinkTo.y).setRadius(14).setFillStyle(0xfff1a8, 0.5);
    } else if (attack === 'quake') {
      this.mark.setVisible(true).setPosition(this.pos.x, this.pos.y).setRadius(def.radius + 22 * progress).setFillStyle(0xff8a4a, 0.25 + 0.35 * progress);
    } else if (attack === 'thorns') {
      this.showMarks(0xff3030, 0.35);
    }
  }

  private endTelegraph(): void {
    if (this.hidden && this.state?.phase !== 'windup') this.hidden = false;
    this.lift = 0;
    this.mark.setVisible(false);
    this.lane.setVisible(false);
  }

  private act(a: BossAction, player: Vec2): void {
    const i = a.enraged ? 1 : 0;
    switch (a.attack) {
      case 'thread': {
        const n = BOSS_COUNTS.threadDirs[i] ?? 3;
        const base = Math.atan2(player.y - this.pos.y, player.x - this.pos.x);
        for (let k = 0; k < n; k++) this.fireThread(base + (k - (n - 1) / 2) * BOSS_COUNTS.threadSpread);
        break;
      }
      case 'leap': {
        this.pos = { ...this.leapTo };
        this.lift = 0;
        this.hooks.shake(BALANCE.boss.leapShake.px, BALANCE.boss.leapShake.time);
        if (circlesOverlap(this.pos, BALANCE.boss.leap.landRadius, player, BALANCE.enemy.playerRadius)) this.hooks.hurt(BALANCE.boss.contactDamage, 'contact', this.pos);
        break;
      }
      case 'brood': {
        const { kind, count } = this.def?.minion ?? { kind: 'spiderling' as const, count: BOSS_COUNTS.brood };
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + Math.PI / 2;
          this.hooks.summon(kind, { x: this.pos.x + Math.cos(ang) * 26, y: this.pos.y + Math.sin(ang) * 26 });
        }
        break;
      }
      case 'throw': {
        const w = this.def?.thrown ?? { sheet: 'knight_head', radius: BALANCE.boss.head.radius, range: BALANCE.boss.head.range, count: [1, 1] as const };
        const n = w.count[i] ?? 1;
        const base = Math.atan2(player.y - this.pos.y, player.x - this.pos.x);
        for (let k = 0; k < n; k++) {
          const ang = base + (k - (n - 1) / 2) * BALANCE.boss.thrownSpread;
          const from = { ...this.pos };
          const to = { x: from.x + Math.cos(ang) * w.range, y: from.y + Math.sin(ang) * w.range };
          this.heads.push({ from, to, pos: from, t: 0, radius: w.radius, view: this.scene.add.image(from.x, from.y, w.sheet).setScale(artScale(w.sheet)).setDepth(5) });
        }
        break;
      }
      case 'quake':
        this.waves.push({ at: { ...this.pos }, r: this.def?.radius ?? 0, view: this.scene.add.circle(this.pos.x, this.pos.y, 1).setStrokeStyle(BALANCE.boss.quake.width, 0xff8a4a, 0.9).setDepth(2) });
        this.hooks.shake(BALANCE.boss.leapShake.px, BALANCE.boss.leapShake.time);
        break;
      case 'fan': {
        const n = this.def?.fanBullets?.[i] ?? 5;
        const base = Math.atan2(player.y - this.pos.y, player.x - this.pos.x);
        for (let k = 0; k < n; k++) {
          const ang = base + (k - (n - 1) / 2) * BALANCE.boss.fanStep;
          this.fireBullet({ x: Math.cos(ang), y: Math.sin(ang) }, BALANCE.boss.bullet.ringSpeed, 0xff4a6a);
        }
        break;
      }
      case 'scatter': // the body vanishes; updateScatter draws the bats while the attack holds
        while (this.bats.length < BALANCE.boss.scatter.bats) this.bats.push(this.scene.add.sprite(this.pos.x, this.pos.y, 'bat').setDepth(5).play('bat-move'));
        break;
      case 'dive': // the target is fixed now, so the lane can be read before the dash
        this.slam = { from: { ...this.pos }, to: this.wallToward(player), t: 0 };
        break;
      case 'charge': // the wall: a crash, then the long recover
        this.pos = { ...this.leapTo };
        this.hooks.shake(BALANCE.boss.charge.shake.px, BALANCE.boss.charge.shake.time);
        break;
      case 'blink':
        this.pos = { ...this.blinkTo };
        this.hidden = false;
        break;
      case 'ring': {
        const count = (this.def?.ringBullets ?? BOSS_COUNTS.ringBullets)[i] ?? 12;
        const offset = (a.n * Math.PI * 2) / count / 3;
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + offset;
          this.fireBullet({ x: Math.cos(ang), y: Math.sin(ang) }, BALANCE.boss.bullet.ringSpeed, 0xb04aff);
        }
        break;
      }
      case 'aimed':
        this.fireBullet(normalize({ x: player.x - this.pos.x, y: player.y - this.pos.y }), BALANCE.boss.bullet.aimedSpeed, 0xff7ad0);
        break;
      case 'thorns':
        this.thornLeft = BALANCE.boss.thorn.activeTime;
        this.showMarks(this.def?.zoneColor ?? THORN_COLOR, 0.85);
        break;
      case 'call':
        for (const side of [-1, 1]) this.hooks.summon('wolf', { x: this.pos.x + side * 40, y: this.pos.y + 20 });
        break;
    }
  }

  private fireBullet(dir: Vec2, speed: number, color: number): void {
    this.bullets.fire(this.pos, dir, { speed, radius: BALANCE.boss.bullet.radius, damage: BALANCE.boss.contactDamage, color });
  }

  private fireThread(angle: number): void {
    const t = BALANCE.boss.thread;
    const view = this.scene.add.circle(this.pos.x, this.pos.y, t.radius, 0xf2f2f2).setStrokeStyle(1, 0x1a1428).setDepth(5);
    this.threads.push({ pos: { ...this.pos }, vel: { x: Math.cos(angle) * t.speed, y: Math.sin(angle) * t.speed }, travelled: 0, view });
  }

  // --- projectiles and zones ---

  private updateThreads(dt: number, player: Vec2): void {
    const t = BALANCE.boss.thread;
    for (let i = this.threads.length - 1; i >= 0; i--) {
      const s = this.threads[i];
      if (!s) continue;
      s.pos = { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt };
      s.travelled += t.speed * dt;
      s.view.setPosition(s.pos.x, s.pos.y);
      const hitPlayer = circlesOverlap(s.pos, t.radius, player, BALANCE.enemy.playerRadius);
      if (hitPlayer) this.hooks.slowPlayer(t.slowTime); // no damage: only slows (GDD 7.3)
      if (hitPlayer || s.travelled >= t.range) {
        if (!hitPlayer) this.webs.push({ pos: { ...s.pos }, life: t.webLife, view: this.scene.add.circle(s.pos.x, s.pos.y, t.webRadius, 0xf2f2f2, 0.35).setStrokeStyle(1, 0xf2f2f2).setDepth(1) });
        s.view.destroy();
        this.threads.splice(i, 1);
      }
    }
  }

  private updateWebs(dt: number, player: Vec2): void {
    const t = BALANCE.boss.thread;
    for (let i = this.webs.length - 1; i >= 0; i--) {
      const w = this.webs[i];
      if (!w) continue;
      w.life -= dt;
      if (circlesOverlap(w.pos, t.webRadius, player, BALANCE.enemy.playerRadius)) this.hooks.slowPlayer(0.3);
      if (w.life <= 0) {
        w.view.destroy();
        this.webs.splice(i, 1);
      } else w.view.setAlpha(w.life < 1 ? w.life * 0.35 : 0.35);
    }
  }

  /** The knight's head flies out along a line and comes back to wherever the body is now. */
  private updateHeads(dt: number, player: Vec2): void {
    const h = BALANCE.boss.head;
    for (let i = this.heads.length - 1; i >= 0; i--) {
      const s = this.heads[i];
      if (!s) continue;
      s.t += dt;
      const out = Math.min(1, s.t / h.time);
      const back = Math.max(0, s.t / h.time - 1);
      const a = back > 0 ? s.to : s.from;
      const b = back > 0 ? this.pos : s.to;
      const k = back > 0 ? Math.min(1, back) : Math.sin((out * Math.PI) / 2); // slows at the far end
      s.pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      s.view.setPosition(s.pos.x, s.pos.y - 8).setRotation(s.t * 12);
      if (circlesOverlap(s.pos, s.radius, player, BALANCE.enemy.playerRadius)) this.hooks.hurt(BALANCE.boss.contactDamage, 'contact', s.pos);
      if (back >= 1) {
        s.view.destroy();
        this.heads.splice(i, 1);
      }
    }
  }

  /** While 'scatter' holds, the count is a swirl of bats that drifts to the spot where it will re-form. */
  private updateScatter(player: Vec2): void {
    const def = this.def;
    const state = this.state;
    const flying = !!def && !!state && state.phase === 'act' && state.attack === 'scatter';
    if (!flying) {
      if (this.bats.length > 0 && state?.attack === 'scatter') this.pos = { ...this.blinkTo }; // re-formed
      for (const b of this.bats) b.destroy();
      this.bats.length = 0;
      return;
    }
    const s = BALANCE.boss.scatter;
    const hold = attackDef(def, 'scatter', state.enraged).hold ?? 0;
    const p = Math.min(1, state.t / hold);
    const centre = { x: this.pos.x + (this.blinkTo.x - this.pos.x) * p, y: this.pos.y + (this.blinkTo.y - this.pos.y) * p };
    this.hidden = true;
    this.bats.forEach((bat, k) => {
      const a = (k / this.bats.length) * Math.PI * 2 + state.t * s.spin * (k % 2 ? 1 : -1);
      const r = 8 + s.spread * Math.sin(Math.PI * p) * (k % 2 ? 1 : 0.6);
      const at = { x: centre.x + Math.cos(a) * r, y: centre.y + Math.sin(a) * r };
      bat.setPosition(at.x, at.y - 8);
      if (circlesOverlap(at, s.batRadius, player, BALANCE.enemy.playerRadius)) this.hooks.hurt(BALANCE.boss.contactDamage, 'contact', at);
    });
    if (hold - state.t <= s.reformGlow) this.mark.setVisible(true).setPosition(this.blinkTo.x, this.blinkTo.y).setRadius(14).setFillStyle(0xfff1a8, 0.5);
  }

  /** Shows the lane, then flies down it. Returns true while the dash is on. */
  private updateSlam(dt: number): boolean {
    const m = this.slam;
    if (!m) return false;
    const d = BALANCE.boss.dive;
    m.t += dt;
    const p = Math.min(1, (m.t - d.aim) / d.dash);
    this.lane.setVisible(p <= 0).setTo(m.from.x, m.from.y, m.to.x, m.to.y).setLineWidth(d.radius);
    if (p <= 0) return false;
    this.pos = { x: m.from.x + (m.to.x - m.from.x) * p, y: m.from.y + (m.to.y - m.from.y) * p };
    if (p >= 1) {
      this.slam = null;
      this.hooks.shake(BALANCE.boss.charge.shake.px, BALANCE.boss.charge.shake.time);
    }
    return true;
  }

  /** A ring running outward: it only reaches a player who is on the ground. */
  private updateWaves(dt: number, player: Vec2): void {
    const q = BALANCE.boss.quake;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if (!w) continue;
      w.r += q.speed * dt;
      w.view.setRadius(w.r);
      const off = Math.abs(Math.hypot(player.x - w.at.x, player.y - w.at.y) - w.r);
      if (off < q.width && this.hooks.grounded()) this.hooks.hurt(BALANCE.boss.contactDamage, 'contact', w.at);
      if (w.r >= q.range) {
        w.view.destroy();
        this.waves.splice(i, 1);
      }
    }
  }

  private clearFlyers(): void {
    for (const w of this.waves) w.view.destroy();
    this.waves.length = 0;
    this.slam = null;
    for (const h of this.heads) h.view.destroy();
    this.heads.length = 0;
    for (const b of this.bats) b.destroy();
    this.bats.length = 0;
  }

  private showMarks(color: number, alpha: number): void {
    while (this.markViews.length < this.marks.length) this.markViews.push(this.scene.add.circle(0, 0, BALANCE.boss.thorn.radius, color, alpha).setDepth(1));
    this.markViews.forEach((v, i) => {
      const m = this.marks[i];
      if (m) v.setVisible(true).setPosition(m.x, m.y).setFillStyle(color, alpha);
      else v.setVisible(false);
    });
  }

  private updateThorns(dt: number, player: Vec2): void {
    if (this.thornLeft <= 0) {
      if (this.state?.phase !== 'windup' || this.state.attack !== 'thorns') for (const v of this.markViews) v.setVisible(false);
      return;
    }
    this.thornLeft -= dt;
    for (const m of this.marks) if (circlesOverlap(m, BALANCE.boss.thorn.radius, player, BALANCE.enemy.playerRadius)) this.hooks.hurt(BALANCE.boss.contactDamage, 'contact', m);
  }

  // --- drawing ---

  private draw(telegraphing: boolean): void {
    const def = this.def;
    if (!def || !this.visual || !this.shadow) return;
    const blinkRed = telegraphing && Math.floor(this.scene.time.now / 1000 * BLINK_HZ * 2) % 2 === 0;
    const glow = this.enrageFlash > 0 && Math.floor(this.scene.time.now / 60) % 2 === 0;
    const intro = this.state?.phase === 'intro';
    const alpha = this.hidden ? 0 : intro ? 0.6 + 0.4 * Math.sin(this.scene.time.now / 60) ** 2 : 1; // the intro flickers: invulnerable
    if (this.flash > 0) this.visual.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (blinkRed || glow) this.visual.setTint(0xff2a2a).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (this.stunned) this.visual.setTint(0x8890c0).setTintMode(Phaser.TintModes.MULTIPLY); // dazed: hit it now
    else this.visual.clearTint();
    if (def.eyeOnly) this.visual.play(this.state?.phase === 'idle' || intro ? 'brain-idle' : 'brain-open', true);
    if (def.id === 'count') this.visual.play(this.state?.attack === 'dive' ? 'countBat-idle' : 'count-idle', true);
    this.visual.setFlipX(this.dir < 0).setPosition(this.pos.x, this.pos.y - def.radius - this.lift).setAlpha(alpha).setDepth(depthAt(this.pos.y));
    this.shadow.setPosition(this.pos.x, this.pos.y).setAlpha(this.hidden ? 0 : 1);
  }

  // --- death (GAME_FEEL 4.3) ---

  private die(): void {
    this.dying = true;
    this.hidden = false;
    const next = this.def?.then;
    if (!next) this.bus.emit('boss-dying', undefined);
    this.bullets.clear();
    this.hooks.clearMinions();
    this.hooks.invincibleFor(4);
    const floor = !next && this.arena?.kind === 'boss'; // the floor boss crumbles: only a light tremble (R16)
    this.hooks.shake(floor ? BALANCE.boss.shatter.shake : BALANCE.boss.deathShake.px, BALANCE.boss.deathShake.time);
    if (!next) this.hooks.slowTime(BALANCE.boss.deathSlow.time, BALANCE.boss.deathSlow.scale);
    for (const th of this.threads) th.view.destroy();
    this.threads.length = 0;
    this.thornLeft = 0;
    this.clearFlyers();
    for (const v of this.markViews) v.setVisible(false);
    this.mark.setVisible(false);
    this.lane.setVisible(false);
    this.bus.emit('boss-hp-changed', { hp: 0, max: this.def?.hp ?? 0 });
    if (!next && this.arena?.kind === 'boss' && this.visual) {
      // The floor boss grey-and-shatter death; the mid-bosses and the armour keep the explosions
      this.shadow?.setAlpha(0.5);
      BossShatter.play(
        this.scene,
        this.visual,
        () => {
          this.visual = null; // the shards own the pieces now
          this.shadow?.destroy();
          this.shadow = null;
          this.bus.emit('boss-shatter', undefined);
        },
        () => this.scene.time.delayedCall(BALANCE.boss.resultDelay * 400, () => this.finish()),
      );
      return;
    }
    const ex = BALANCE.boss.explosions;
    for (let i = 0; i < ex.count; i++) this.scene.time.delayedCall(i * ex.gap * 1000, () => this.explode());
    this.scene.time.delayedCall((ex.count * ex.gap + BALANCE.boss.resultDelay) * 1000, () => (next ? this.transform(next) : this.finish()));
  }

  /** The broken armour falls away and the next form rises where it stood. */
  private transform(next: BossId): void {
    const arena = this.arena;
    if (!arena) return;
    this.visual?.destroy();
    this.shadow?.destroy();
    this.start({ ...arena, boss: next, bossAt: { ...this.pos } });
  }

  private explode(): void {
    const def = this.def;
    if (!def) return;
    const x = this.pos.x + (Math.random() - 0.5) * def.radius * 2;
    const y = this.pos.y - def.radius + (Math.random() - 0.5) * def.radius * 2;
    this.bus.emit('boss-explosion', { pos: { x, y } });
    const boom = this.scene.add.circle(x, y, 6, 0xffb23a, 0.9).setDepth(6);
    this.scene.tweens.add({ targets: boom, scale: 3, alpha: 0, duration: 300, onComplete: () => boom.destroy() });
    if (this.visual) this.visual.setAlpha(Math.max(0.2, this.visual.alpha - 0.18));
  }

  private finish(): void {
    const at = { ...this.pos };
    this.visual?.destroy();
    this.shadow?.destroy();
    for (const w of this.webs) w.view.destroy();
    this.webs.length = 0;
    this.visual = null;
    this.shadow = null;
    const kind = this.arena?.kind;
    this.def = null;
    this.state = null;
    this.arena = null;
    this.dying = false;
    this.bus.emit('boss-ended', undefined);
    if (kind === 'mid') this.hooks.dropCrystal(at); // GDD 5.4: the mid-boss always drops a beast crystal
    this.hooks.defeated();
  }
}
