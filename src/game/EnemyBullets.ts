import Phaser from 'phaser';
import { circlesOverlap } from '../core/combat';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { Pool } from './Pool';

type Stone = { pos: Vec2; vel: Vec2; age: number; radius: number; damage: number; view: Phaser.GameObjects.Image };
export type BulletOptions = { speed?: number; radius?: number; damage?: number; color?: number };

const MAX_AGE = 4; // s

/** Kobold stones. Magenta with a white outline so they read on every background (ART_BIBLE 3.1). */
export class EnemyBullets {
  private readonly pool: Pool<Phaser.GameObjects.Image>;
  private readonly live: Stone[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
  ) {
    const k = BALANCE.enemyAi.kobold;
    this.pool = new Pool(k.maxStones, () => scene.add.image(0, 0, 'bullet').setDepth(5));
  }

  /** Kobold stones by default (half a heart); bosses pass their own speed, size, damage (half-hearts) and color. */
  fire(from: Vec2, dir: Vec2, opts: BulletOptions = {}): void {
    const view = this.pool.acquire();
    if (!view) return;
    const k = BALANCE.enemyAi.kobold;
    const speed = opts.speed ?? k.stoneSpeed;
    const radius = opts.radius ?? k.stoneRadius;
    view.setDisplaySize(radius * 2 + 2, radius * 2 + 2);
    if (opts.color === undefined) view.clearTint();
    else view.setTint(opts.color); // boss shots keep their own hue (the white rim stays pale)
    this.live.push({ pos: { ...from }, vel: { x: dir.x * speed, y: dir.y * speed }, age: 0, radius, damage: opts.damage ?? 1, view });
  }

  /** Removes every bullet (a boss dies: GAME_FEEL 4.3). */
  clear(): void {
    for (const s of this.live) this.pool.release(s.view);
    this.live.length = 0;
  }

  /** Jumping does not dodge a stone (spec decision), so the player's flat circle is all that matters. */
  update(dt: number, player: Vec2, onHit: (damage: number) => void): void {
    const t = this.stage.tileSize;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i];
      if (!s) continue;
      s.age += dt;
      s.pos = { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt };
      const wall = cellAt(this.stage, Math.floor(s.pos.x / t), Math.floor(s.pos.y / t)) === 'wall';
      const hit = circlesOverlap(s.pos, s.radius, player, BALANCE.enemy.playerRadius);
      if (hit) onHit(s.damage);
      if (wall || hit || s.age > MAX_AGE) {
        this.pool.release(s.view);
        this.live.splice(i, 1);
      } else s.view.setPosition(s.pos.x, s.pos.y - 6);
    }
  }
}
