import Phaser from 'phaser';
import { circlesOverlap } from '../core/combat';
import type { ChestContent } from '../core/chest';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';

type Chest = { at: Vec2; content: ChestContent; opened: boolean; view: Phaser.GameObjects.Rectangle };
export type ChestSpawn = { at: Vec2; content: ChestContent };

const RADIUS = 9;

/** Chests open on touch and stay as empty chests (GDD 5.4). Closed = brown with a gold rim, open = grey. */
export class ChestSystem {
  private readonly chests: Chest[];

  constructor(scene: Phaser.Scene, spawns: readonly ChestSpawn[]) {
    this.chests = spawns.map((s) => ({
      ...s,
      opened: false,
      view: scene.add.rectangle(s.at.x, s.at.y, 16, 12, 0x8a5a2a).setStrokeStyle(2, 0xffcc33).setDepth(2),
    }));
  }

  /** `onOpen` is called once per chest, the frame the player touches it. */
  update(player: Vec2, onOpen: (content: ChestContent, at: Vec2) => void): void {
    for (const c of this.chests) {
      if (c.opened || !circlesOverlap(c.at, RADIUS, player, BALANCE.enemy.playerRadius)) continue;
      c.opened = true;
      c.view.setFillStyle(0x4a4a52).setStrokeStyle(2, 0x777780);
      onOpen(c.content, c.at);
    }
  }

  get total(): number {
    return this.chests.length;
  }
}
