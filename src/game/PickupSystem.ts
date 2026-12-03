import Phaser from 'phaser';
import { circlesOverlap } from '../core/combat';
import { coinPhase, magnetStep } from '../core/pickup';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

export type PickupKind = 'coin' | 'heart' | 'crystal';
type Pickup = { kind: PickupKind; value: number; pos: Vec2; age: number; view: Phaser.GameObjects.Arc };

const MAX_PICKUPS = 40;
const DROP_HOP = 0.35; // s (GAME_FEEL 5)
const COLOR: Record<PickupKind, number> = { coin: 0xffcc33, heart: 0xff4d4d, crystal: 0xb06cff }; // ART_BIBLE 3.1

export class PickupSystem {
  private readonly pool: Pool<Phaser.GameObjects.Arc>;
  private readonly live: Pickup[] = [];

  constructor(scene: Phaser.Scene) {
    this.pool = new Pool(MAX_PICKUPS, () => scene.add.circle(0, 0, 4, 0xffffff).setStrokeStyle(1, 0x1a1428).setDepth(2));
  }

  /** Returns false when the pool is full; the caller then credits the value at once. */
  spawn(kind: PickupKind, at: Vec2, value: number): boolean {
    const view = this.pool.acquire();
    if (!view) return false;
    view.setFillStyle(COLOR[kind]).setRadius(kind === 'coin' ? 3 + Math.min(3, value / 4) : kind === 'crystal' ? 6 : 5).setAlpha(1);
    this.live.push({ kind, value, pos: { ...at }, age: 0, view });
    return true;
  }

  /** `canHeal` false = full hearts: hearts are left on the floor (GAME_FEEL 5). */
  update(dt: number, player: Vec2, canHeal: boolean, onPick: (kind: PickupKind, value: number, pos: Vec2) => void): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (!p) continue;
      p.age += dt;
      const phase = p.kind === 'coin' ? coinPhase(p.age) : 'alive';
      const takeable = p.kind !== 'heart' || canHeal;
      if (takeable) p.pos = magnetStep(p.pos, player, dt);

      if (phase === 'gone') {
        this.drop(p, i);
        continue;
      }
      if (takeable && circlesOverlap(p.pos, BALANCE.pickup.pickRadius, player, BALANCE.enemy.playerRadius)) {
        onPick(p.kind, p.value, p.pos);
        this.drop(p, i);
        continue;
      }
      const hop = p.age < DROP_HOP ? -10 * 4 * (p.age / DROP_HOP) * (1 - p.age / DROP_HOP) : Math.sin(p.age * 6) * 2 - 2;
      const visible = phase !== 'blink' || Math.floor(p.age * 10) % 2 === 0;
      p.view.setPosition(p.pos.x, p.pos.y + hop).setAlpha(visible ? 1 : 0.25);
    }
  }

  private drop(p: Pickup, index: number): void {
    this.pool.release(p.view);
    this.live.splice(index, 1);
  }
}
