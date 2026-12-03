import Phaser from 'phaser';
import { circlesOverlap } from '../core/combat';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

type Stone = { pos: Vec2; vel: Vec2; age: number; view: Phaser.GameObjects.Arc };

const MAX_AGE = 4; // s

/** Kobold stones. Magenta with a white outline so they read on every background (ART_BIBLE 3.1). */
export class EnemyBullets {
  private readonly pool: Pool<Phaser.GameObjects.Arc>;
  private readonly live: Stone[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
  ) {
    const k = BALANCE.enemyAi.kobold;
    this.pool = new Pool(k.maxStones, () => scene.add.circle(0, 0, k.stoneRadius, 0xff3d8b).setStrokeStyle(1, 0xffffff).setDepth(5));
  }

  fire(from: Vec2, dir: Vec2): void {
    const view = this.pool.acquire();
    if (!view) return;
    const speed = BALANCE.enemyAi.kobold.stoneSpeed;
    this.live.push({ pos: { ...from }, vel: { x: dir.x * speed, y: dir.y * speed }, age: 0, view });
  }

  /** Jumping does not dodge a stone (spec decision), so the player's flat circle is all that matters. */
  update(dt: number, player: Vec2, onHit: () => void): void {
    const r = BALANCE.enemyAi.kobold.stoneRadius;
    const t = this.stage.tileSize;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i];
      if (!s) continue;
      s.age += dt;
      s.pos = { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt };
      const wall = cellAt(this.stage, Math.floor(s.pos.x / t), Math.floor(s.pos.y / t)) === 'wall';
      const hit = circlesOverlap(s.pos, r, player, BALANCE.enemy.playerRadius);
      if (hit) onHit();
      if (wall || hit || s.age > MAX_AGE) {
        this.pool.release(s.view);
        this.live.splice(i, 1);
      } else s.view.setPosition(s.pos.x, s.pos.y - 6);
    }
  }
}
