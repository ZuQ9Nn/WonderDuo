import { describe, expect, it } from 'vitest';
import { stage1Map } from '../../src/data/stages/stage1';

// The stage must stay passable: from the start, walking and jumping straight over gaps of at most 3 tiles
// (48 px; the jump covers 72 px) reaches every marker (arenas, shop, chests, enemies). The tree gate counts as open.
const GAP = 3;

describe('stage 1 layout', () => {
  it('every marker is reachable from the start', () => {
    const at = (c: number, r: number): string => stage1Map[r]?.[c] ?? '#';
    const solid = (ch: string) => ch === '#' || ch === 'T' || ch === '~';
    const start = stage1Map.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === 'P' ? [[c, r] as const] : [])))[0];
    expect(start).toBeDefined();
    const seen = new Set<string>();
    const queue = start ? [start] : [];
    while (queue.length) {
      const [c, r] = queue.pop() as readonly [number, number];
      if (seen.has(`${c},${r}`)) continue;
      seen.add(`${c},${r}`);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        let n = 1;
        while (n <= GAP && at(c + dc * n, r + dr * n) === '~') n++;
        if (!solid(at(c + dc * n, r + dr * n))) queue.push([c + dc * n, r + dr * n]);
      }
    }
    const unreached = stage1Map.flatMap((row, r) => [...row].flatMap((ch, c) => ('#.T~X'.includes(ch) || seen.has(`${c},${r}`) ? [] : [`${ch}@${c},${r}`])));
    expect(unreached).toEqual([]);
  });
});
