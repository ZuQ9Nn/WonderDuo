import Phaser from 'phaser';
import { isSecondTap, isTap, type TouchPoint } from '../../core/input/doubletap';
import { BALANCE } from '../../data/balance';
import { BASE_WIDTH, RENDER_SCALE } from '../render-scale';
import { inPullZone, inReservedZone, isPrimary } from './zones';

/**
 * Jump by a double tap (touch, right half) or double click (mouse, anywhere). The jump fires on the second press,
 * so it feels immediate. The other jump setting is the HUD JUMP button; pulling from the player is the slash (PullSource).
 */
export class DoubleTapSource {
  private readonly tracks = new Map<number, TouchPoint[]>();
  private lastRelease: TouchPoint | null = null;

  constructor(
    scene: Phaser.Scene,
    /** wasTouch: the jump direction of a mouse jump comes from before the press, a touch tap uses the live stick. */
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
    if (!isPrimary(pointer)) return;
    const p = this.point(pointer);
    if (p.y < BALANCE.hud.height) return;
    if (inReservedZone(p)) return; // face icon / jump button
    if (inPullZone(p, BALANCE.pull.startRadius)) return; // the player belongs to the pull (R8): a tap then a pull must not jump
    if (pointer.wasTouch && p.x < BASE_WIDTH / 2) return; // left half = stick
    if (isSecondTap(this.lastRelease, p, BALANCE.doubleTap)) {
      this.lastRelease = null; // a third tap starts a new pair
      this.onJump(pointer.wasTouch);
      return; // this press is spent: it cannot be the first half of the next pair
    }
    this.tracks.set(pointer.id, [p]);
  }

  private move(pointer: Phaser.Input.Pointer): void {
    this.tracks.get(pointer.id)?.push(this.point(pointer));
  }

  private up(pointer: Phaser.Input.Pointer): void {
    if (!isPrimary(pointer)) return;
    const points = this.tracks.get(pointer.id);
    if (!points) return;
    this.tracks.delete(pointer.id);
    const release = this.point(pointer);
    points.push(release);
    this.lastRelease = isTap(points, BALANCE.doubleTap) ? release : null;
  }
}
