import type { Vec2 } from './types';

/** Break points for a sprite of `w` x `h` px: one jittered point per cell of a `cols` x `rows` grid. */
export function shatterSites(w: number, h: number, cols: number, rows: number, rnd: () => number): Vec2[] {
  const out: Vec2[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) out.push({ x: ((c + 0.2 + rnd() * 0.6) / cols) * w, y: ((r + 0.2 + rnd() * 0.6) / rows) * h });
  }
  return out;
}

/** For every pixel the index of the nearest break point: the shards are these cells (a Voronoi picture). */
export function shatterCells(w: number, h: number, sites: readonly Vec2[]): Uint8Array {
  const cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = 0;
      let bestD = Infinity;
      sites.forEach((s, i) => {
        const d = (s.x - x - 0.5) ** 2 + (s.y - y - 0.5) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      cells[y * w + x] = best;
    }
  }
  return cells;
}
