import Phaser from 'phaser';
import { circlesOverlap } from '../core/combat';
import type { ChestContent } from '../core/chest';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { CHEST, artScale } from './art';
import { depthAt } from './PropsView';

type Chest = { at: Vec2; content: ChestContent; opened: boolean; view: Phaser.GameObjects.Image };
export type ChestSpawn = { at: Vec2; content: ChestContent };

const RADIUS = 9;

/** Chests open on touch and stay as empty chests (GDD 5.4). Closed / open frames; the weapon chest is gold. */
export class ChestSystem {
  private readonly chests: Chest[];

  constructor(scene: Phaser.Scene, spawns: readonly ChestSpawn[]) {
    this.chests = spawns.map((s) => ({
      ...s,
      opened: false,
      view: scene.add.image(s.at.x, s.at.y, 'chests', s.content === 'weapon' ? CHEST.goldClosed : CHEST.closed).setScale(artScale('chests')).setDepth(depthAt(s.at.y + 8)),
    }));
  }

  /** `onOpen` is called once per chest, the frame the player touches it. */
  update(player: Vec2, onOpen: (content: ChestContent, at: Vec2) => void): void {
    for (const c of this.chests) {
      if (c.opened || !circlesOverlap(c.at, RADIUS, player, BALANCE.enemy.playerRadius)) continue;
      c.opened = true;
      c.view.setFrame(c.content === 'weapon' ? CHEST.goldOpen : CHEST.open);
      onOpen(c.content, c.at);
    }
  }

  get total(): number {
    return this.chests.length;
  }
}
