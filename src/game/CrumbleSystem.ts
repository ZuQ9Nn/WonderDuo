import Phaser from 'phaser';
import { SOLID, stepCrumble, type Crumble } from '../core/crumble';
import type { ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { TILE } from './art';

type Tile = { state: Crumble; view: Phaser.GameObjects.Image };

/**
 * The '=' floor of the map: each tile is its own image over the void, so it can shake and vanish.
 * ponytail: ground enemies are not stopped by a fallen tile; keep them away from crumbling floor in the maps.
 */
export class CrumbleSystem {
  private readonly tiles = new Map<number, Tile>();

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
    texture: string,
  ) {
    const t = stage.tileSize;
    for (const { x, y } of stage.crumbles) {
      const view = scene.add.image(x * t, y * t, texture, TILE.crumble).setOrigin(0, 0).setDepth(-9);
      this.tiles.set(y * stage.cols + x, { state: SOLID, view });
    }
  }

  private at(p: Vec2): Tile | undefined {
    const t = this.stage.tileSize;
    return this.tiles.get(Math.floor(p.y / t) * this.stage.cols + Math.floor(p.x / t));
  }

  /** True while the tile under this point has fallen away. */
  isGone(p: Vec2): boolean {
    return this.at(p)?.state.phase === 'gone';
  }

  /** True when this point is on crumbling floor, fallen or not (never a place to respawn). */
  has(p: Vec2): boolean {
    return this.at(p) !== undefined;
  }

  /** `stepped` = the player's feet when standing on the ground, null while in the air. */
  update(dt: number, stepped: Vec2 | null): void {
    const under = stepped ? this.at(stepped) : undefined;
    const t = this.stage.tileSize;
    for (const [key, tile] of this.tiles) {
      tile.state = stepCrumble(tile.state, tile === under, dt, BALANCE.crumble);
      const { phase, t: age } = tile.state;
      const shake = phase === 'shaking' ? Math.round(Math.sin(age * 60)) : 0;
      tile.view.setVisible(phase !== 'gone').setPosition((key % this.stage.cols) * t + shake, Math.floor(key / this.stage.cols) * t);
    }
  }
}
