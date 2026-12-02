import Phaser from 'phaser';
import { cellAt, type ParsedStage } from '../core/stage-parser';

// Placeholder palette (ART_BIBLE 3.3, stage 1: forest)
const COLOR = {
  floorA: 0x3f6b3a,
  floorB: 0x38623a,
  wall: 0x1f3d2b,
  trunk: 0x5a3b22,
  cliff: 0x6b4a2e,
  cliffDark: 0x4d351f,
  pitFar: 0x10222a,
} as const;

/**
 * Bakes the whole stage into one texture (docs/tech/R4-R5-pointers-and-cliffs.md):
 * a single image per frame instead of replaying thousands of draw commands.
 */
export function buildStageView(scene: Phaser.Scene, stage: ParsedStage, key = 'stage-bg'): Phaser.GameObjects.Image {
  const t = stage.tileSize;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  for (let row = 0; row < stage.rows; row++) {
    for (let col = 0; col < stage.cols; col++) {
      const x = col * t;
      const y = row * t;
      const cell = cellAt(stage, col, row);
      if (cell === 'pit') {
        // The first two pit rows below a ledge show the cliff face, deeper rows fade into the dark
        const above1 = cellAt(stage, col, row - 1) !== 'pit';
        const above2 = cellAt(stage, col, row - 2) !== 'pit';
        g.fillStyle(above1 ? COLOR.cliff : above2 ? COLOR.cliffDark : COLOR.pitFar).fillRect(x, y, t, t);
        if (above1 || above2) g.fillStyle(0x000000, 0.25).fillRect(x + (col % 2) * 8, y + 4, 8, 2);
      } else {
        g.fillStyle((col + row) % 2 === 0 ? COLOR.floorA : COLOR.floorB).fillRect(x, y, t, t);
        if (cell === 'wall') {
          g.fillStyle(COLOR.wall).fillRect(x, y, t, t);
          g.fillStyle(COLOR.trunk).fillRect(x + 6, y + 8, 4, 8);
          g.fillStyle(0x2f5d3a).fillRect(x + 1, y + 1, 14, 9);
        }
      }
    }
  }

  g.generateTexture(key, stage.cols * t, stage.rows * t);
  g.destroy();
  return scene.add.image(0, 0, key).setOrigin(0, 0);
}
