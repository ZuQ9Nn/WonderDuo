import type Phaser from 'phaser';
import type { Vec2 } from '../../core/types';

// Screen-fixed round zones (360x640 px). Pointers that start inside them belong to those buttons,
// not to the stick, double tap or flick.
export const FACE_ICON = { x: 316, y: 588, r: 36 } as const; // special-move icon (phase 5)
export const JUMP_BUTTON = { x: 316, y: 512, r: 32 } as const; // temporary virtual jump button

// The JUMP button is only on screen when the setting asks for it; otherwise its area is normal play space.
// Set once per Game start (a module flag keeps the three pointer sources free of extra constructor arguments).
let jumpButtonShown = false;
export function setJumpButtonShown(shown: boolean): void {
  jumpButtonShown = shown;
}

export function inReservedZone(p: Vec2): boolean {
  const zones = jumpButtonShown ? [FACE_ICON, JUMP_BUTTON] : [FACE_ICON];
  return zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r);
}

/** Touch, or the mouse's left button. The right button only jumps (RightClickSource) and must not drive the stick. */
export function isPrimary(pointer: Phaser.Input.Pointer): boolean {
  return pointer.wasTouch || pointer.button === 0;
}
