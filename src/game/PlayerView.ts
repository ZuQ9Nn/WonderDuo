import Phaser from 'phaser';
import { stepVelocity } from '../core/movement';
import type { PlayerIntent } from '../core/input/intent';
import type { CharacterId, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { CHARACTER_SPEED } from '../data/characters';

const COLOR: Record<CharacterId, number> = { dragon: 0x2a9d8f, tiger: 0xeeeeee };

/** Arcade sprite for the player: the body is the 12x10 area at the feet (GAME_FEEL 2.1). */
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Rectangle;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private velocity: Vec2 = { x: 0, y: 0 };
  private readonly speed: number;

  constructor(scene: Phaser.Scene, character: CharacterId, at: Vec2) {
    const { spriteWidth: w, spriteHeight: h, bodyWidth, bodyHeight } = BALANCE.player;
    this.speed = CHARACTER_SPEED[character];
    this.shadow = scene.add.ellipse(at.x, at.y, 18, 8, 0x000000, 0.3);
    this.sprite = scene.add.rectangle(at.x, at.y, w, h, COLOR[character]).setStrokeStyle(1, 0x1a1428);
    scene.physics.add.existing(this.sprite);
    const body = this.body;
    body.setSize(bodyWidth, bodyHeight);
    body.setOffset((w - bodyWidth) / 2, h - bodyHeight);
    this.syncFromBody();
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.sprite.body as Phaser.Physics.Arcade.Body;
  }

  /** Feet position (body center) in world px. */
  get feet(): Vec2 {
    return { x: this.body.center.x, y: this.body.center.y };
  }

  update(intent: PlayerIntent, dt: number): void {
    const p = BALANCE.player;
    this.velocity = stepVelocity(this.velocity, intent.move, this.speed, p.accelTime, p.decelTime, dt);
    this.body.setVelocity(this.velocity.x, this.velocity.y);
  }

  /** Stop the player from going lower than `maxFeetY` (bottom edge of the screen). */
  clampFeetY(maxFeetY: number): void {
    if (this.body.center.y > maxFeetY) {
      this.body.y -= this.body.center.y - maxFeetY;
      if (this.body.velocity.y > 0) this.body.setVelocityY(0);
      this.velocity.y = Math.min(this.velocity.y, 0);
    }
  }

  /** After physics: the sprite follows its body automatically; only the shadow needs placing. */
  syncFromBody(): void {
    this.shadow.setPosition(this.body.center.x, this.body.center.y);
  }
}
