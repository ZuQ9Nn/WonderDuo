import Phaser from 'phaser';
import { newBeam, stepBeam, type BeamState } from '../core/beam';
import { circlesOverlap, pickTarget } from '../core/combat';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { CharacterId, Vec2 } from '../core/types';
import { crescentCircles, weaponShots, type Shot, type WeaponTier } from '../core/weapon';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

export type BeamTarget = { id: number; pos: Vec2; radius: number };
/** `fromWeapon`: a normal volley beam (it charges the special gauge); false for special-move beams. */
export type BeamHitHandler = (id: number, damage: number, dir: Vec2, fromWeapon: boolean) => void;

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

const MAX_STEP = 6; // px per collision check

function rotate(v: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/** Frame of the `crescents` sheet: row 0 = tiger, row 1 = dragon; columns = the three widths in BALANCE.weapon. */
function crescentFrame(character: CharacterId, width: number): number {
  const col = width >= 48 ? 2 : width >= 30 ? 1 : 0;
  return (character === 'dragon' ? 3 : 0) + col;
}

/** Automatic beam fire with weak auto-aim, weapon tiers (1 beam / 3 beams / thick piercing) and extra origins (clones). */
export class BeamSystem {
  private readonly pool: Pool<Phaser.GameObjects.Image>;
  private readonly live: Live[] = [];
  private volleyCount = 0;
  private timer = 0;
  private readonly baseRadius: number;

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
   * `damage` is the per-beam damage already including tier and form bonuses. Returns true when a volley was fired.
   */
  update(
    dt: number,
    origins: readonly Vec2[],
    facing: Vec2,
    targets: readonly BeamTarget[],
    tier: WeaponTier,
    damage: number,
    onHit: BeamHitHandler,
  ): boolean {
    const b = BALANCE.beam;
    this.timer -= dt;
    const volley = this.timer <= 0;
    if (volley) {
      this.timer = Math.max(this.timer + b.interval, 0);
      for (const origin of origins) for (const shot of weaponShots(this.character, tier, this.volleyCount)) this.fireShot(origin, facing, targets, shot, damage);
      this.volleyCount++;
    }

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
    this.spawn(origin, dir, null, damage, 1, false, false);
  }

  private fireShot(origin: Vec2, facing: Vec2, targets: readonly BeamTarget[], shot: Shot, damage: number): void {
    const b = BALANCE.beam;
    const dir = rotate(facing, shot.angle);
    const targetId = shot.aim ? pickTarget(origin, dir, targets, b.range, b.aimHalfAngle) : null;
    this.spawn(origin, dir, targetId, damage, shot.widthScale, shot.pierce, true, shot.crescent);
  }

  private spawn(origin: Vec2, dir: Vec2, targetId: number | null, damage: number, widthScale: number, pierce: boolean, fromWeapon: boolean, crescent = 0): void {
    const view = this.pool.acquire();
    if (!view) return;
    const state = newBeam(origin, dir, targetId);
    if (crescent > 0) view.setTexture('crescents', crescentFrame(this.character, crescent)).setScale(1);
    else view.setTexture('beams', this.character === 'dragon' ? 1 : 0).setScale(widthScale, 1);
    this.place(view, state);
    this.live.push({ state, view, damage, radius: this.baseRadius * widthScale, pierce, fromWeapon, crescent, hitIds: new Set() });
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
        onHit(hit.id, beam.damage, state.dir, beam.fromWeapon);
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
