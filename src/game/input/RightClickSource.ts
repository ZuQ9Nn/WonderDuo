import Phaser from 'phaser';

/**
 * Mouse only: the right button jumps while the left button keeps dragging the stick, so the player can
 * move and jump at the same time with one hand. The jump goes the way the stick points (live direction).
 */
export class RightClickSource {
  constructor(scene: Phaser.Scene, private readonly onJump: () => void) {
    scene.input.mouse?.disableContextMenu(); // no browser menu on right click
    scene.input.on('pointerdown', this.down, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off('pointerdown', this.down, this));
  }

  private down(pointer: Phaser.Input.Pointer): void {
    if (!pointer.wasTouch && pointer.button === 2) this.onJump();
  }
}
