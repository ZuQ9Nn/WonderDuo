import Phaser from 'phaser';
import { isBridge, placeDecor } from '../core/decor';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { StageDef } from '../data/stages';
import { TILE } from './art';

/** The baked map has this many texture pixels per game pixel (sharper under the 2x camera zoom). */
const BAKE_SCALE = 2;
/** Tallest strip of the baked map, in texture pixels. */
const STRIP = 2048;

/** Same cell hash everywhere, so a tile keeps its look when the map is rebuilt (no random flicker between runs). */
const hash = (col: number, row: number): number => ((col * 73856093) ^ (row * 19349663)) >>> 0;

/**
 * Bakes the whole stage into one texture (docs/tech/R4-R5-pointers-and-cliffs.md) from the tile art
 * (Assets/imags/temp/backgrounds.html): a single image per frame instead of thousands of tile objects.
 */
export function buildStageView(scene: Phaser.Scene, stage: ParsedStage, look: Pick<StageDef, 'tiles' | 'rim' | 'decor'>, key = 'stage-bg'): Phaser.GameObjects.Image[] {
  const t = stage.tileSize;
  const src = scene.textures.get(look.tiles).getSourceImage() as CanvasImageSource;
  const cols = 6; // tiles per row in the sheet
  const ft = (src as HTMLImageElement).width / cols; // one tile in texture pixels (16 for the temporary art, more for the illustrated art)
  const K = BAKE_SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = stage.cols * t * K;
  canvas.height = stage.rows * t * K;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.scale(K, K); // everything below is in game pixels
  ctx.imageSmoothingEnabled = ft > t; // big tiles are shrunk smoothly; the small pixel tiles stay sharp
  ctx.imageSmoothingQuality = 'high';
  const draw = (tile: number, col: number, row: number): void => {
    ctx.drawImage(src, (tile % cols) * ft, Math.floor(tile / cols) * ft, ft, ft, col * t, row * t, t, t);
  };

  // Crumbling floor is drawn by CrumbleSystem: for the baked picture it is void without a cliff of its own
  const crumbles = new Set(stage.crumbles.map((c) => c.y * stage.cols + c.x));
  const crumbleAt = (col: number, row: number): boolean => crumbles.has(row * stage.cols + col);
  const ground = (col: number, row: number): boolean => cellAt(stage, col, row) !== 'pit' && !crumbleAt(col, row);

  /** Jagged 3-5 px rock edge growing from x toward `step` (+1 right, -1 left). */
  const rim = (x: number, y: number, step: 1 | -1, h: number): void => {
    for (let dy = 0; dy < t; dy++) {
      const w = 3 + (((h >>> dy % 24) + dy) % 3 === 0 ? 2 : 0);
      for (let dx = 0; dx < w; dx++) {
        ctx.fillStyle = look.rim[dx === w - 1 ? 2 : dx === 0 ? 0 : 1];
        ctx.fillRect(x + dx * step, y + dy, 1, 1);
      }
    }
  };

  for (let row = 0; row < stage.rows; row++) {
    for (let col = 0; col < stage.cols; col++) {
      const cell = cellAt(stage, col, row);
      const h = hash(col, row);
      if (crumbleAt(col, row)) continue;
      if (cell === 'pit') {
        // The first two pit rows below a ledge show the cliff face; deeper rows stay transparent: the parallax
        // layers (ParallaxView) show the land far below through them (docs/tech/R9-parallax.md)
        const above1 = ground(col, row - 1);
        const above2 = ground(col, row - 2) && !crumbleAt(col, row - 1);
        const voidBelow = cellAt(stage, col, row + 1) === 'pit';
        if (above1) draw(h % 5 === 0 ? TILE.cliff1Cracked : TILE.cliff1, col, row);
        else if (above2) draw(voidBelow ? TILE.cliffBottom : TILE.cliff2, col, row);
        // The side of a ledge: a thin rocky rim along ground that borders the void left or right
        if (ground(col - 1, row)) rim(col * t, row * t, 1, h);
        if (ground(col + 1, row)) rim((col + 1) * t - 1, row * t, -1, h);
        continue;
      }
      // Floor under everything; a floor cell right above a pit gets the ledge lip
      const n = h % 20;
      const grass = TILE.grass[n < 9 ? 0 : n < 17 ? 1 : n < 19 ? 2 : 3] ?? 0;
      draw(cell === 'floor' && isBridge(stage, col, row) ? TILE.bridge : cellAt(stage, col, row + 1) === 'pit' ? TILE.ledge : grass, col, row);
    }
  }

  // Low decoration lies on the ground: baked in, so it costs nothing per frame
  const decor = scene.textures.get(look.decor).getSourceImage() as CanvasImageSource;
  ctx.imageSmoothingEnabled = (decor as HTMLImageElement).width / 4 > t;
  const f = (decor as HTMLImageElement).width / 4; // frame size in texture pixels (4 variants; larger for the illustrated art)
  ctx.globalAlpha = 0.6; // sunk into the floor, never louder than the items and enemies
  for (const d of placeDecor(stage)) ctx.drawImage(decor, d.variant * f, 0, f, f, d.col * t, d.row * t, t, t);
  ctx.globalAlpha = 1;
  // Standing props (PropsView) cast a shadow to the lower right, only onto ground that is there
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(10, 10, 30, 0.38)';
  for (let row = 0; row < stage.rows; row++) {
    for (let col = 0; col < stage.cols; col++) {
      if (cellAt(stage, col, row) !== 'wall') continue;
      ctx.beginPath();
      ctx.ellipse(col * t + t / 2 + 6, (row + 1) * t - 2, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cut into strips: one very tall texture would be refused by older phones
  const strips: Phaser.GameObjects.Image[] = [];
  for (let y0 = 0, i = 0; y0 < canvas.height; y0 += STRIP, i++) {
    const h = Math.min(STRIP, canvas.height - y0);
    const part = document.createElement('canvas');
    part.width = canvas.width;
    part.height = h;
    part.getContext('2d')?.drawImage(canvas, 0, y0, canvas.width, h, 0, 0, canvas.width, h);
    const name = `${key}-${i}`;
    if (scene.textures.exists(name)) scene.textures.remove(name);
    scene.textures.addCanvas(name, part);
    strips.push(scene.add.image(0, y0 / K, name).setOrigin(0, 0).setScale(1 / K).setDepth(-10)); // above the parallax layers
  }
  return strips;
}
