import { cellAt, type ParsedStage } from './stage-parser';

export type Decor = { col: number; row: number; variant: number };

const BRIDGE_MAX = 4; // a floor strip this narrow, with void on both sides, is drawn as a bridge

export function isBridge(stage: ParsedStage, col: number, row: number): boolean {
  let left = col;
  let right = col;
  while (right - left < BRIDGE_MAX && cellAt(stage, left - 1, row) === 'floor') left--;
  while (right - left < BRIDGE_MAX && cellAt(stage, right + 1, row) === 'floor') right++;
  return right - left < BRIDGE_MAX && cellAt(stage, left - 1, row) === 'pit' && cellAt(stage, right + 1, row) === 'pit';
}

const ONE_IN = 11; // about one floor tile in this many gets a decoration
const KEEP_CLEAR = new Set(['S', 'd']); // the shop pad and the blueprints are wider than their cell

/**
 * Where the low decoration lies (docs/tech/R15-depth.md). It is only a picture, so it stays off anything the player has
 * to read: hazards, ledge lips, narrow bridges and markers. Deterministic: a stage looks the same every run.
 */
export function placeDecor(stage: ParsedStage): Decor[] {
  const taken = new Set<number>();
  const take = (col: number, row: number): void => void taken.add(row * stage.cols + col);
  for (const c of [...stage.crumbles, ...stage.spikes, ...stage.roads, ...stage.lasers]) take(c.x, c.y);
  for (const m of stage.markers) {
    const r = KEEP_CLEAR.has(m.char) ? 1 : 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) take(m.tile.x + dx, m.tile.y + dy);
  }
  const out: Decor[] = [];
  for (let row = 0; row < stage.rows; row++) {
    for (let col = 0; col < stage.cols; col++) {
      if (cellAt(stage, col, row) !== 'floor' || taken.has(row * stage.cols + col) || isBridge(stage, col, row)) continue;
      if ([cellAt(stage, col, row + 1), cellAt(stage, col - 1, row), cellAt(stage, col + 1, row)].includes('pit')) continue;
      let h = Math.imul(col * 374761393 + row * 668265263, 1274126177) >>> 0;
      h = (h ^ (h >>> 15)) >>> 0;
      if (h % ONE_IN === 0) out.push({ col, row, variant: (h >>> 8) % 4 });
    }
  }
  return out;
}
