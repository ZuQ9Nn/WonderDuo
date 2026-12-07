import Phaser from 'phaser';
import type { StickView } from '../../core/events';
import { NO_INTENT, type PlayerIntent } from '../../core/input/intent';
import { clampTilt, stickDirection } from '../../core/input/stick';
import type { Vec2 } from '../../core/types';
import { BALANCE } from '../../data/balance';
import { BASE_WIDTH, RENDER_SCALE } from '../render-scale';
import { inPullZone, inReservedZone, isPrimary } from './zones';

/**
 * Virtual stick: touch on the left half, or the mouse anywhere. The press position is the stick center.
 * Only the finger/button that started the stick can end it (other fingers are left to later features).
 */
export class DragStickSource {
  private pointerId: number | null = null;
  private center: Vec2 = { x: 0, y: 0 };
  private current: Vec2 = { x: 0, y: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly onView: (view: StickView) => void,
    private readonly onPress: () => void = () => {},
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

  intent(): PlayerIntent {
    if (this.pointerId === null) return NO_INTENT;
    return { ...NO_INTENT, move: stickDirection(this.center, this.current, BALANCE.stick.deadZone) };
  }

  // Screen space (360x640): canvas pixels divided by the render scale. Not worldX: the camera scrolls.
  private screen(pointer: Phaser.Input.Pointer): Vec2 {
    return { x: pointer.x / RENDER_SCALE, y: pointer.y / RENDER_SCALE };
  }

  private down(pointer: Phaser.Input.Pointer): void {
    if (this.pointerId !== null || !isPrimary(pointer)) return;
    const at = this.screen(pointer);
    if (at.y < BALANCE.hud.height) return; // HUD band
    if (pointer.wasTouch && at.x >= BASE_WIDTH / 2) return; // right half is for jumping
    if (inReservedZone(at)) return; // face icon / jump button
    if (inPullZone(at, BALANCE.pull.startRadius)) return; // the player: a pull, not the stick (R8)
    this.onPress(); // lets the jump logic remember the movement direction from before this press
    this.pointerId = pointer.id;
    this.center = at;
    this.current = at;
    this.publish(true);
  }

  private move(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.pointerId) return;
    this.current = this.screen(pointer);
    this.publish(true);
  }

  private up(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.pointerId || !isPrimary(pointer)) return; // releasing the right button keeps the drag
    this.pointerId = null;
    this.publish(false);
  }

  private publish(active: boolean): void {
    this.onView({ active, center: this.center, knob: clampTilt(this.center, this.current, BALANCE.stick.maxTilt) });
  }
}
