import Phaser from 'phaser';
import { judgePull, type PullLevel } from '../../core/input/pull';
import type { Vec2 } from '../../core/types';
import { BALANCE } from '../../data/balance';
import { RENDER_SCALE } from '../render-scale';
import { inPullZone, inReservedZone, isPrimary } from './zones';

export type PullAim = { dir: Vec2; level: PullLevel };

/**
 * Pull-and-release slash (docs/tech/R8-pull-slash.md): press on the player (touch or the mouse's left button),
 * pull, release. The shot goes opposite to the pull; the length sets the level. Measured from the press point.
 */
export class PullSource {
  private pointerId: number | null = null;
  private start: Vec2 = { x: 0, y: 0 };
  private current: Vec2 = { x: 0, y: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly onRelease: (aim: PullAim) => void,
  ) {
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.down, this);
      scene.input.off('pointermove', this.move, this);
      scene.input.off('pointerup', this.up, this);
      scene.input.off('pointerupoutside', this.up, this);
    });
  }

  /** The aim while a pull is held (for the arrow and the slow motion); null when not pulling. */
  get aim(): PullAim | null {
    return this.pointerId === null ? null : judgePull(this.start, this.current, BALANCE.pull);
  }

  private screen(pointer: Phaser.Input.Pointer): Vec2 {
    return { x: pointer.x / RENDER_SCALE, y: pointer.y / RENDER_SCALE };
  }

  private down(pointer: Phaser.Input.Pointer): void {
    if (this.pointerId !== null || !isPrimary(pointer)) return;
    const at = this.screen(pointer);
    if (at.y < BALANCE.hud.height || inReservedZone(at) || !inPullZone(at, BALANCE.pull.startRadius)) return;
    this.pointerId = pointer.id;
    this.start = at;
    this.current = at;
  }

  private move(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.pointerId) this.current = this.screen(pointer);
  }

  private up(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.pointerId || !isPrimary(pointer)) return;
    this.current = this.screen(pointer);
    const aim = this.aim;
    this.pointerId = null;
    if (aim && aim.level > 0) this.onRelease(aim);
  }
}
