import Phaser from 'phaser';
import { BALANCE } from '../data/balance';
import { artScale } from './art';
import { VIEW_H, VIEW_W } from './render-scale';

/**
 * Depth under the ledges (docs/tech/R9-parallax.md): the land far below and drifting clouds, seen through the
 * transparent pits of the stage image. Each layer is one screen-fixed TileSprite whose texture offset follows the
 * camera at a fraction of its speed, so it costs two draws however long the stage is.
 */
export class ParallaxView {
  private readonly far: Phaser.GameObjects.TileSprite;
  private readonly clouds: Phaser.GameObjects.TileSprite;
  private drift = 0;

  constructor(scene: Phaser.Scene, farKey: string) {
    const make = (key: string, depth: number) => scene.add.tileSprite(0, 0, VIEW_W, VIEW_H, key).setTileScale(artScale(key)).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
    this.far = make(farKey, -30);
    this.clouds = make('clouds', -20).setAlpha(BALANCE.parallax.cloudAlpha);
  }

  /** `scrollX/Y` = the camera's top-left in world px. */
  update(scrollX: number, scrollY: number, dt: number): void {
    const p = BALANCE.parallax;
    this.drift += dt * p.cloudDrift;
    // Whole pixels keep the pixel art crisp
    this.far.setTilePosition(Math.round(scrollX * p.far), Math.round(scrollY * p.far));
    this.clouds.setTilePosition(Math.round(scrollX * p.clouds + this.drift), Math.round(scrollY * p.clouds));
  }
}
