import Phaser from 'phaser';
import { artScale } from './art';
import { newBeam, stepBeam, type BeamState } from '../core/beam';
import { circlesOverlap, pickTarget } from '../core/combat';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { CharacterId, Vec2 } from '../core/types';
import { crescentCircles } from '../core/slash';
import { pierces, type WeaponTier } from '../core/weapon';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

export type BeamTarget = { id: number; pos: Vec2; radius: number };
/** `fromWeapon`: a normal volley beam or slash (it charges the special gauge); false for special-move beams. `wave`: a crescent. */
export type BeamHitHandler = (id: number, damage: number, dir: Vec2, fromWeapon: boolean, wave: boolean) => void;

type Live = {
  state: BeamState;
  view: Phaser.GameObjects.Image;
  damage: number;
  radius: number;
  crescent: number; // wave width in px, 0 = straight
  pierce: boolean;
  fromWeapon: boolean;
  hitIds: Set<number>; // piercing beams hit each enemy once
};

const GOLD = 0xffd84a;
const MAX_STEP = 6; // px per collision check

/** Frame of the `crescents` sheet: row 0 = tiger, row 1 = dragon; columns = widths 16 / 36 / 48 (BALANCE.slash). */
function crescentFrame(character: CharacterId, width: number): number {
  const col = width >= 48 ? 2 : width >= 30 ? 1 : 0;
  return (character === 'dragon' ? 3 : 0) + col;
}

/**
 * Automatic beam fire with weak auto-aim while an enemy is on screen, plus the swiped crescent slash
 * (docs/tech/R7-swipe-slash.md). Extra origins (clones) fire on the same tick.
 */
export class BeamSystem {
  private readonly pool: Pool<Phaser.GameObjects.Image>;
  private readonly live: Live[] = [];
  private timer = 0;
  private readonly baseRadius: number;
  /** The transformed tiger's beams are thicker and golden (looks only: the damage bonus is in weaponDamage). */
  empowered = false;

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
    private readonly character: CharacterId,
  ) {
    const b = BALANCE.beam;
    this.baseRadius = b.radius[character];
    this.pool = new Pool(b.maxActive, () => scene.add.image(0, 0, 'beams', character === 'dragon' ? 1 : 0).setDepth(5));
  }

  /**
   * `origins` = the player's feet plus any clones; every origin fires on the same tick.
   * `damage` is the per-beam damage already including tier and form bonuses. `armed`: an enemy is on screen;
   * without one nothing is fired. Returns true when a volley was fired.
   */
  update(
    dt: number,
    origins: readonly Vec2[],
    facing: Vec2,
    targets: readonly BeamTarget[],
    tier: WeaponTier,
    damage: number,
    armed: boolean,
    onHit: BeamHitHandler,
  ): boolean {
    const b = BALANCE.beam;
    this.timer -= dt;
    const volley = armed && this.timer <= 0;
    if (volley) for (const origin of origins) this.fireAimed(origin, facing, targets, damage, pierces(tier), 0);
    this.timer = volley ? Math.max(this.timer + b.interval, 0) : Math.max(this.timer, 0); // the first beam leaves at once when an enemy shows up

    // Sub-steps keep a slow frame from letting a fast beam jump over a small enemy (480 px/s = 48 px at 10 fps)
    const steps = Math.max(1, Math.ceil((b.speed * dt) / MAX_STEP));
    const subDt = dt / steps;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const beam = this.live[i];
      if (beam && this.advance(beam, subDt, steps, targets, onHit)) {
        this.pool.release(beam.view);
        this.live.splice(i, 1);
      }
    }
    return volley; // true on the frame a volley left (a sound cue)
  }

  /** A straight, non-aiming beam for a special move (the sword fan). */
  fireSpecial(origin: Vec2, dir: Vec2, damage: number): void {
    this.spawn(origin, dir, null, damage, false, false);
  }

  /** The crescent slash toward `dir` (the swipe), with the same weak aim as the beam. */
  /** `width` = the tier's crescent width; `scale` = the pull power (x1..x1.5), applied to the art and the hit arc. */
  fireSlash(origins: readonly Vec2[], dir: Vec2, targets: readonly BeamTarget[], damage: number, pierce: boolean, width: number, scale: number): void {
    for (const origin of origins) this.fireAimed(origin, dir, targets, damage, pierce, width, scale);
  }

  private fireAimed(origin: Vec2, dir: Vec2, targets: readonly BeamTarget[], damage: number, pierce: boolean, crescent: number, scale = 1): void {
    const b = BALANCE.beam;
    this.spawn(origin, dir, pickTarget(origin, dir, targets, b.range, b.aimHalfAngle), damage, pierce, true, crescent, scale);
  }

  private spawn(origin: Vec2, dir: Vec2, targetId: number | null, damage: number, pierce: boolean, fromWeapon: boolean, crescent = 0, scale = 1): void {
    const view = this.pool.acquire();
    if (!view) return;
    const state = newBeam(origin, dir, targetId);
    view.clearTint();
    if (crescent > 0) view.setTexture('crescents', crescentFrame(this.character, crescent)).setScale(scale * artScale('crescents'));
    else if (fromWeapon) view.setTexture('beams', this.character === 'dragon' ? 1 : 0).setScale(artScale('beams'));
    else view.setTexture('fx_sword').setScale(artScale('fx_sword')); // the sword fan
    if (this.empowered && fromWeapon) {
      view.setTint(GOLD);
      if (crescent === 0) view.setScale(1.6 * artScale('beams'), 1.15 * artScale('beams'));
    }
    this.place(view, state);
    this.live.push({ state, view, damage, radius: this.baseRadius, pierce, fromWeapon, crescent: crescent * scale, hitIds: new Set() });
  }

  /** Moves one beam; returns true when it is finished (hit, wall or out of range). */
  private advance(beam: Live, subDt: number, steps: number, targets: readonly BeamTarget[], onHit: BeamHitHandler): boolean {
    const t = this.stage.tileSize;
    for (let n = 0; n < steps; n++) {
      const target = beam.state.targetId === null ? undefined : targets.find((e) => e.id === beam.state.targetId);
      const { state, expired } = stepBeam(beam.state, target?.pos ?? null, subDt, BALANCE.beam);
      beam.state = state;
      if (expired) return true;
      if (cellAt(this.stage, Math.floor(state.pos.x / t), Math.floor(state.pos.y / t)) === 'wall') return true;
      const arc = beam.crescent > 0 ? crescentCircles(state.pos, state.dir, beam.crescent) : null;
      const touches = (e: BeamTarget): boolean => (arc ? arc.some((c) => circlesOverlap(c.pos, c.r, e.pos, e.radius)) : circlesOverlap(state.pos, beam.radius, e.pos, e.radius));
      const hit = targets.find((e) => !beam.hitIds.has(e.id) && touches(e));
      if (hit) {
        onHit(hit.id, beam.damage, state.dir, beam.fromWeapon, beam.crescent > 0);
        if (!beam.pierce) return true;
        beam.hitIds.add(hit.id);
      }
    }
    this.place(beam.view, beam.state);
    return false;
  }

  private place(view: Phaser.GameObjects.Image, state: BeamState): void {
    view.setPosition(state.pos.x, state.pos.y - 8).setRotation(Math.atan2(state.dir.y, state.dir.x) + Math.PI / 2);
  }

  get activeCount(): number {
    return this.live.length;
  }
}
