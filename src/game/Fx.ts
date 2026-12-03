import Phaser from 'phaser';
import type { GameEvents, TypedEmitter } from '../core/events';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';

export type FxHooks = {
  freeze(seconds: number): void;
  shake(px: number, seconds: number): void;
};

/** Visual feedback that the rules do not care about: hit stop, shake, debris, sparkles (GAME_FEEL 2.6, 3.3, 4.1, 5). */
export class Fx {
  constructor(
    private readonly scene: Phaser.Scene,
    bus: TypedEmitter<GameEvents>,
    private readonly hooks: FxHooks,
  ) {
    const f = BALANCE.fx;
    bus.on('player-damaged', ({ cause }) => {
      if (cause === 'fall') return; // the fall has its own animation
      hooks.freeze(f.hurt.hitStop);
      hooks.shake(f.hurt.shakePx, f.hurt.shakeTime);
    });
    bus.on('special-used', ({ id }) => {
      const [px, seconds] = f.specialShake[id];
      hooks.freeze(f.specialHitStop);
      if (px > 0) hooks.shake(px, seconds);
    });
    bus.on('enemy-killed', ({ pos }) => this.debris(pos));
    bus.on('pickup', ({ pos }) => this.sparkle(pos));
    bus.on('boss-explosion', ({ pos }) => this.debris(pos));
  }

  /** Small pieces fly out and fade (the enemy itself swells and vanishes in EnemySystem). */
  private debris(at: Vec2): void {
    const d = BALANCE.fx.debris;
    for (let i = 0; i < d.count; i++) {
      const angle = (i / d.count) * Math.PI * 2 + Math.random() * 0.8;
      const dist = (d.speedMin + Math.random() * (d.speedMax - d.speedMin)) * d.time;
      const piece = this.scene.add.rectangle(at.x, at.y - 4, d.size, d.size, 0xffe08a).setDepth(6);
      this.scene.tweens.add({
        targets: piece,
        x: at.x + Math.cos(angle) * dist,
        y: at.y - 4 + Math.sin(angle) * dist,
        alpha: 0,
        angle: 180,
        duration: d.time * 1000,
        onComplete: () => piece.destroy(),
      });
    }
  }

  private sparkle(at: Vec2): void {
    const s = BALANCE.fx.sparkle;
    const ring = this.scene.add.circle(at.x, at.y - 4, 4, 0xffffff, 0.8).setDepth(6);
    this.scene.tweens.add({ targets: ring, radius: s.radius, alpha: 0, duration: s.time * 1000, onComplete: () => ring.destroy() });
  }
}
