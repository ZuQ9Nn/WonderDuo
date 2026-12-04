import Phaser from 'phaser';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import { TILE } from './art';

/** Same cell hash everywhere, so a tile keeps its look when the map is rebuilt (no random flicker between runs). */
const hash = (col: number, row: number): number => ((col * 73856093) ^ (row * 19349663)) >>> 0;

/**
 * Bakes the whole stage into one texture (docs/tech/R4-R5-pointers-and-cliffs.md) from the tile art
 * (Assets/imags/temp/backgrounds.html): a single image per frame instead of thousands of tile objects.
 */
export function buildStageView(scene: Phaser.Scene, stage: ParsedStage, key = 'stage-bg'): Phaser.GameObjects.Image {
  const t = stage.tileSize;
  const src = scene.textures.get('tiles_forest').getSourceImage() as CanvasImageSource;
  const cols = 6; // tiles per row in the sheet
  const canvas = document.createElement('canvas');
  canvas.width = stage.cols * t;
  canvas.height = stage.rows * t;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.imageSmoothingEnabled = false;
  const draw = (tile: number, col: number, row: number): void => {
    ctx.drawImage(src, (tile % cols) * t, Math.floor(tile / cols) * t, t, t, col * t, row * t, t, t);
  };

  for (let row = 0; row < stage.rows; row++) {
    for (let col = 0; col < stage.cols; col++) {
      const cell = cellAt(stage, col, row);
      const h = hash(col, row);
      if (cell === 'pit') {
        // The first two pit rows below a ledge show the cliff face, deeper rows fade into the dark
        const above1 = cellAt(stage, col, row - 1) !== 'pit';
        const above2 = cellAt(stage, col, row - 2) !== 'pit';
        draw(above1 ? (h % 5 === 0 ? TILE.cliff1Cracked : TILE.cliff1) : above2 ? TILE.cliff2 : TILE.pitFar, col, row);
        continue;
      }
      // Floor under everything; a floor cell right above a pit gets the ledge lip
      const n = h % 20;
      const grass = TILE.grass[n < 9 ? 0 : n < 17 ? 1 : n < 19 ? 2 : 3] ?? 0;
      const sidePit = cell === 'floor' && (cellAt(stage, col - 1, row) === 'pit' || cellAt(stage, col + 1, row) === 'pit'); // a bridge across a pit band
      draw(sidePit ? TILE.bridge : cellAt(stage, col, row + 1) === 'pit' ? TILE.ledge : grass, col, row);
      if (cell === 'wall') draw(TILE.tree[h % 2] ?? 4, col, row);
    }
  }

  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
  return scene.add.image(0, 0, key).setOrigin(0, 0);
}
