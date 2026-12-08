import { describe, expect, it } from 'vitest';
import { parseStage } from '../../src/core/stage-parser';
import { STAGES } from '../../src/data/stages';

// A stage must stay passable: from the start, walking (crumbling floor '=' included, it comes back) and jumping straight
// over gaps of at most 3 tiles (48 px; the jump covers 72 px) reaches every marker. The gate counts as open.
const GAP = 3;

describe.each(Object.entries(STAGES))('stage %s layout', (_id, def) => {
  const map = def.map;

  it('has both arenas, a shop, three chests and only known letters', () => {
    const letters = parseStage(map).markers.map((m) => m.char);
    const known = ['d', /* decoration */ ...Object.keys(def.legend), ...Object.keys(def.chests), ...def.arenas.map((a) => a.marker), def.gate.marker, 'S'];
    expect(letters.filter((c) => !known.includes(c))).toEqual([]);
    for (const a of def.arenas) expect(letters.filter((c) => c === a.marker)).toHaveLength(1);
    expect(letters.filter((c) => c === 'S')).toHaveLength(1);
    expect(letters.filter((c) => c in def.chests)).toHaveLength(3);
  });

  it('every marker is reachable from the start', () => {
    const at = (c: number, r: number): string => map[r]?.[c] ?? '#';
    const solid = (ch: string) => ch === '#' || ch === 'T' || ch === '~';
    const start = map.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === 'P' ? [[c, r] as const] : [])))[0];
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
    const unreached = map.flatMap((row, r) => [...row].flatMap((ch, c) => ('#.T~=^-!dX'.includes(ch) || seen.has(`${c},${r}`) ? [] : [`${ch}@${c},${r}`])));
    expect(unreached).toEqual([]);
  });
});
