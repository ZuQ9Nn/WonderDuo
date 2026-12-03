import Phaser from 'phaser';
import { keysToDir, NO_INTENT, type PlayerIntent } from '../../core/input/intent';

export class KeyboardSource {
  private readonly jumpKey: Phaser.Input.Keyboard.Key;
  private readonly specialKeys: Phaser.Input.Keyboard.Key[]; // E / Enter (provisional: GDD leaves the key open)
  private readonly keys: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key[]>;

  constructor(scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard;
    if (!keyboard) throw new Error('keyboard input is not available');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.jumpKey = keyboard.addKey(K.SPACE);
    this.specialKeys = [keyboard.addKey(K.E), keyboard.addKey(K.ENTER)];
    this.keys = {
      up: [keyboard.addKey(K.W), keyboard.addKey(K.UP)],
      down: [keyboard.addKey(K.S), keyboard.addKey(K.DOWN)],
      left: [keyboard.addKey(K.A), keyboard.addKey(K.LEFT)],
      right: [keyboard.addKey(K.D), keyboard.addKey(K.RIGHT)],
    };
  }

  intent(): PlayerIntent {
    const down = (list: Phaser.Input.Keyboard.Key[]) => list.some((k) => k.isDown);
    return {
      ...NO_INTENT,
      jumpPressed: Phaser.Input.Keyboard.JustDown(this.jumpKey),
      specialPressed: this.specialKeys.map((k) => Phaser.Input.Keyboard.JustDown(k)).some(Boolean), // map first: JustDown must run for every key
      move: keysToDir({ up: down(this.keys.up), down: down(this.keys.down), left: down(this.keys.left), right: down(this.keys.right) }),
    };
  }
}
