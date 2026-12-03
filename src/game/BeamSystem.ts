import Phaser from 'phaser';
import { newBeam, stepBeam, type BeamState } from '../core/beam';
import { circlesOverlap, pickTarget } from '../core/combat';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { CharacterId, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

export type BeamTarget = { id: number; pos: Vec2; radius: number };
const MAX_STEP = 6; // px per collision check
type Live = { state: BeamState; view: Phaser.GameObjects.Rectangle };

const COLOR: Record<CharacterId, number> = { dragon: 0x4fd8ff, tiger: 0xfff1a8 }; // ART_BIBLE 3.1

/** Automatic beam fire with weak auto-aim. Tier 1 only (one straight beam); later tiers come with stage 5. */
export class BeamSystem {
  private readonly pool: Pool<Phaser.GameObjects.Rectangle>;
  private readonly live: Live[] = [];
  private timer = 0;
  private readonly damage: number;
  private readonly radius: number;

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
    character: CharacterId,
  ) {
    const b = BALANCE.beam;
    this.damage = b.damage[character];
    this.radius = b.radius[character];
    const width = character === 'dragon' ? 5 : 3;
    this.pool = new Pool(b.maxActive, () => scene.add.rectangle(0, 0, width, 12, COLOR[character]).setDepth(5));
  }

  /** `origin` is the player's feet; `facing` the last movement direction. Calls `onHit` once per beam that connects. */
  update(dt: number, origin: Vec2, facing: Vec2, targets: readonly BeamTarget[], onHit: (id: number, damage: number, dir: Vec2) => void): void {
    const b = BALANCE.beam;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = Math.max(this.timer + b.interval, 0);
      this.fire(origin, facing, targets);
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
  }

  /** Moves one beam; returns true when it is finished (hit, wall or out of range). */
  private advance(beam: Live, subDt: number, steps: number, targets: readonly BeamTarget[], onHit: (id: number, damage: number, dir: Vec2) => void): boolean {
    const t = this.stage.tileSize;
    for (let n = 0; n < steps; n++) {
      const target = beam.state.targetId === null ? undefined : targets.find((e) => e.id === beam.state.targetId);
      const { state, expired } = stepBeam(beam.state, target?.pos ?? null, subDt, BALANCE.beam);
      beam.state = state;
      if (expired) return true;
      if (cellAt(this.stage, Math.floor(state.pos.x / t), Math.floor(state.pos.y / t)) === 'wall') return true;
      const hit = targets.find((e) => circlesOverlap(state.pos, this.radius, e.pos, e.radius));
      if (hit) {
        onHit(hit.id, this.damage, state.dir);
        return true;
      }
    }
    beam.view.setPosition(beam.state.pos.x, beam.state.pos.y - 8).setRotation(Math.atan2(beam.state.dir.y, beam.state.dir.x) + Math.PI / 2);
    return false;
  }

  private fire(origin: Vec2, facing: Vec2, targets: readonly BeamTarget[]): void {
    const view = this.pool.acquire();
    if (!view) return;
    const b = BALANCE.beam;
    const targetId = pickTarget(origin, facing, targets, b.range, b.aimHalfAngle);
    const state = newBeam(origin, facing, targetId);
    view.setPosition(state.pos.x, state.pos.y - 8).setRotation(Math.atan2(state.dir.y, state.dir.x) + Math.PI / 2);
    this.live.push({ state, view });
  }

  get activeCount(): number {
    return this.live.length;
  }
}
