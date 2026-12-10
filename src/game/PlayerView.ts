import Phaser from 'phaser';
import { stepVelocity } from '../core/movement';
import type { Dir8, CharacterId, Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { CHARACTER_SPEED } from '../data/characters';
import { SIZE } from '../data/sizes';
import { HERO_DIR_FRAME, artScale } from './art';
import { depthAt } from './PropsView';

const AURA: Record<CharacterId, number> = { dragon: 0x4fd8ff, tiger: 0xfff1a8 }; // same colors as the beams
const BLINK_HZ = 15; // GAME_FEEL 2.6

/**
 * The physics body is an invisible rectangle (12x10 at the feet). The visible sprite is a separate
 * object, so the jump height can lift only the visual while the body keeps colliding on the ground.
 */
export class PlayerView {
  /** Physics host (invisible). */
  readonly sprite: Phaser.GameObjects.Rectangle;
  private readonly visual: Phaser.GameObjects.Sprite;
  private look: keyof typeof HERO_DIR_FRAME = 'down';
  private flip = false;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private velocity: Vec2 = { x: 0, y: 0 };
  private readonly baseSpeed: number;
  private speedFactor = 1;
  private slowed = false;
  private readonly aura: Phaser.GameObjects.Ellipse;
  private form = { on: false, blink: false };
  private pose: { frame: number; flip: boolean; look: keyof typeof HERO_DIR_FRAME } | null = null; // an attack frame that replaces the walk art (human form only)

  constructor(scene: Phaser.Scene, private readonly character: CharacterId, at: Vec2) {
    const { spriteWidth: w, spriteHeight: h, bodyWidth, bodyHeight } = BALANCE.player;
    this.baseSpeed = CHARACTER_SPEED[character];
    this.aura = scene.add.ellipse(at.x, at.y, 34 * SIZE[character], 40 * SIZE[character], AURA[character], 0.35).setDepth(3).setVisible(false);
    this.shadow = scene.add.ellipse(at.x, at.y, 18 * SIZE[character], 8 * SIZE[character], 0x000000, 0.3).setDepth(1);
    this.visual = scene.add.sprite(at.x, at.y, character === 'tiger' ? 'hero_tiger' : 'hero_dragon', 0).setDepth(4);
    this.sprite = scene.add.rectangle(at.x, at.y, w, h).setVisible(false);
    scene.physics.add.existing(this.sprite);
    this.body.setSize(bodyWidth, bodyHeight);
    this.body.setOffset((w - bodyWidth) / 2, h - bodyHeight);
    this.place(at);
  }

  get speed(): number {
    return this.baseSpeed * this.speedFactor * (this.slowed ? 0.5 : 1);
  }

  /** Spider thread: movement is halved while true (GDD 7.3). */
  setSlowed(on: boolean): void {
    this.slowed = on;
  }

  /** An attack pose (see core/pose.ts) or null for the normal art. */
  setPose(frame: number | null, flip: boolean, look: keyof typeof HERO_DIR_FRAME): void {
    this.pose = frame === null ? null : { frame, flip, look };
  }

  /** What the sprite shows right now (the clones copy it). */
  get appearance(): { texture: string; frame: number; flip: boolean; x: number; y: number; scale: number } {
    const v = this.visual;
    return { texture: v.texture.key, frame: Number(v.frame.name), flip: v.flipX, x: v.x, y: v.y, scale: v.scaleX };
  }

  /** Transformation: the beast's body, a glowing aura, and the male speed bonus. `blink` = the form is about to end. */
  setForm(on: boolean, blink: boolean, speedFactor: number): void {
    this.form = { on, blink };
    this.speedFactor = on ? speedFactor : 1;
    if (!on) this.aura.setVisible(false);
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.sprite.body as Phaser.Physics.Arcade.Body;
  }

  /** Feet position (body center) in world px. */
  get feet(): Vec2 {
    return { x: this.body.center.x, y: this.body.center.y };
  }

  /** Ground movement: steer toward the wanted direction. */
  steer(move: Dir8 | null, dt: number): void {
    const p = BALANCE.player;
    this.velocity = stepVelocity(this.velocity, move, this.speed, p.accelTime, p.decelTime, dt);
    this.body.setVelocity(this.velocity.x, this.velocity.y);
  }

  /** Air / fall: the velocity is dictated by the jump state. */
  setFixedVelocity(v: Vec2): void {
    this.velocity = { ...v };
    this.body.setVelocity(v.x, v.y);
  }

  /** Pushes the player `px` away along a unit direction (hit reaction); walls still stop it on the next physics step. */
  shove(dir: Vec2, px: number): void {
    this.body.x += dir.x * px;
    this.body.y += dir.y * px;
  }

  /** Teleport so the feet are at `at` (respawn). */
  place(at: Vec2): void {
    const { spriteHeight: h, bodyHeight } = BALANCE.player;
    this.sprite.setPosition(at.x, at.y - (h - bodyHeight) / 2);
    this.body.reset(this.sprite.x, this.sprite.y);
    this.velocity = { x: 0, y: 0 };
    this.syncFromBody(0, 0, 1);
  }

  /** Stop the player from going lower than `maxFeetY` (bottom edge of the screen). */
  clampFeetY(maxFeetY: number): void {
    if (this.body.center.y > maxFeetY) {
      this.body.y -= this.body.center.y - maxFeetY;
      if (this.body.velocity.y > 0) this.body.setVelocityY(0);
      this.velocity.y = Math.min(this.velocity.y, 0);
    }
  }

  /** Keeps the feet inside a box (a boss arena's closed walls). */
  clampFeetBox(minX: number, maxX: number, minY: number, maxY: number): void {
    const c = this.body.center;
    this.body.x += Math.min(maxX, Math.max(minX, c.x)) - c.x;
    this.body.y += Math.min(maxY, Math.max(minY, c.y)) - c.y;
  }

  /** Picks the sprite direction from the velocity (down / up / side, side flipped for left) and walks only while moving. */
  private updateLook(): void {
    const poseTexture = `hero_${this.character}${this.form.on ? '_beast' : ''}`;
    if (this.pose && this.visual.scene.textures.get(poseTexture).has(String(this.pose.frame))) {
      this.visual.stop();
      this.visual.setTexture(poseTexture, this.pose.frame).setFlipX(this.pose.look === 'side' && this.pose.flip);
      this.look = this.pose.look;
      this.flip = this.pose.flip;
      return;
    }
    const v = this.body.velocity;
    const moving = Math.hypot(v.x, v.y) > 12;
    if (moving) {
      if (Math.abs(v.y) >= Math.abs(v.x) * 1.2) this.look = v.y > 0 ? 'down' : 'up';
      else {
        this.look = 'side';
        this.flip = v.x < 0;
      }
    }
    const beast = this.form.on;
    const key = beast ? `${this.character}-beast-${this.look}` : `${this.character}-${this.look}`;
    this.visual.setFlipX(this.look === 'side' && this.flip);
    if (moving) this.visual.play({ key, frameRate: 8.3 }, true);
    else {
      this.visual.stop();
      this.visual.setTexture(`hero_${this.character}${beast ? '_beast' : ''}`, HERO_DIR_FRAME[this.look]);
    }
  }

  /**
   * After physics: put the visuals on the body.
   * z = jump height, fall = 0..1 progress of the fall animation, invincible = blink while > 0.
   */
  syncFromBody(z: number, fall: number, scale: number, invincibleLeft = 0): void {
    const { x, y } = this.feet;
    const { spriteHeight: h, bodyHeight } = BALANCE.player;
    const drop = fall * 24; // sinks while falling (GAME_FEEL 2.5)
    this.updateLook();
    const size = SIZE[this.character];
    const centerY = y + bodyHeight / 2 - (h * size) / 2; // the soles stay on the same spot at any size
    this.visual.setPosition(x, centerY - z + drop).setScale(scale * size * artScale(this.visual.texture.key)).setDepth(depthAt(y));
    this.shadow.setPosition(x, y).setScale(1 - 0.35 * Math.min(1, z / BALANCE.jump.height)).setAlpha(fall > 0 ? 0 : 1);
    const blinkOff = invincibleLeft > 0 && Math.floor(invincibleLeft * BLINK_HZ * 2) % 2 === 0;
    this.visual.setAlpha(blinkOff ? 0.25 : 1);
    const auraBlinkOff = this.form.blink && Math.floor(performance.now() / 120) % 2 === 0; // warning: the form is ending
    this.aura.setVisible(this.form.on && !auraBlinkOff).setPosition(x, centerY - z + drop).setDepth(depthAt(y - 1));
  }
}
