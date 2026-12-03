import Phaser from 'phaser';
import { judgeFlick, type TouchPoint } from '../../core/input/flick';
import { BALANCE } from '../../data/balance';
import { BASE_WIDTH, RENDER_SCALE } from '../render-scale';

// Reserved for the special-move face icon (phase 5): its taps must not count as swipes
const ICON = { x: 316, y: 588, r: 36 } as const;

/**
 * Jump by an upward flick on release (docs/tech/R2-flick-detection.md).
 * Mouse: any press (the same press also drives the stick). Touch: only fingers that start on the right half.
 */
export class FlickSource {
  private readonly tracks = new Map<number, TouchPoint[]>();

  constructor(
    scene: Phaser.Scene,
    /** wasTouch: the jump direction of a mouse flick comes from before the press, a touch swipe uses the live stick. */
    private readonly onJump: (wasTouch: boolean) => void,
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

  private point(pointer: Phaser.Input.Pointer): TouchPoint {
    return { x: pointer.x / RENDER_SCALE, y: pointer.y / RENDER_SCALE, t: performance.now() };
  }

  private down(pointer: Phaser.Input.Pointer): void {
    const p = this.point(pointer);
    if (p.y < BALANCE.hud.height) return;
    if (Math.hypot(p.x - ICON.x, p.y - ICON.y) < ICON.r) return;
    if (pointer.wasTouch && p.x < BASE_WIDTH / 2) return; // left half = stick
    this.tracks.set(pointer.id, [p]);
  }

  private move(pointer: Phaser.Input.Pointer): void {
    this.tracks.get(pointer.id)?.push(this.point(pointer));
  }

  private up(pointer: Phaser.Input.Pointer): void {
    const points = this.tracks.get(pointer.id);
    if (!points) return;
    this.tracks.delete(pointer.id);
    points.push(this.point(pointer));
    if (judgeFlick(points, BALANCE.flick)) this.onJump(pointer.wasTouch);
  }
}
