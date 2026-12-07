import type Phaser from 'phaser';
import type { CharacterId, Vec2 } from '../core/types';

const LENGTH = [0, 22, 32, 42]; // world px of the arrow per pull level

/** The pull arrow (R8): from the player toward the shot, longer and brighter per level; grey when out of stock. */
export class AimView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly color: number;

  constructor(scene: Phaser.Scene, character: CharacterId) {
    this.g = scene.add.graphics().setDepth(20);
    this.color = character === 'dragon' ? 0x4fd8ff : 0xfff1a8;
  }

  draw(from: Vec2, aim: { dir: Vec2; level: number } | null, ready: boolean): void {
    const g = this.g.clear();
    if (!aim || aim.level === 0) return;
    const len = LENGTH[aim.level] ?? 0;
    const color = ready ? this.color : 0x777777;
    const tip = { x: from.x + aim.dir.x * len, y: from.y + aim.dir.y * len };
    const side = { x: -aim.dir.y, y: aim.dir.x };
    g.lineStyle(1 + aim.level, color, 0.35 + 0.2 * aim.level).lineBetween(from.x + aim.dir.x * 8, from.y + aim.dir.y * 8, tip.x, tip.y);
    const head = 3 + aim.level;
    g.fillStyle(color, 0.5 + 0.15 * aim.level).fillTriangle(
      tip.x + aim.dir.x * head, tip.y + aim.dir.y * head,
      tip.x + side.x * head, tip.y + side.y * head,
      tip.x - side.x * head, tip.y - side.y * head,
    );
  }
}
