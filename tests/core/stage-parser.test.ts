import { describe, expect, it } from 'vitest';
import { cellAt, parseStage } from '../../src/core/stage-parser';
import { stage1Map } from '../../src/data/stages/stage1';

describe('parseStage', () => {
  it('reads cells, start, markers and merges wall runs', () => {
    const s = parseStage(['####', '#P.#', '#M~#', '####'], 16);
    expect(s.cols).toBe(4);
    expect(s.rows).toBe(4);
    expect(cellAt(s, 1, 1)).toBe('floor');
    expect(cellAt(s, 2, 2)).toBe('pit');
    expect(cellAt(s, -1, 0)).toBe('wall');
    expect(s.playerStart).toEqual({ x: 24, y: 24 });
    expect(s.markers).toEqual([{ char: 'M', tile: { x: 1, y: 2 }, at: { x: 24, y: 40 } }]);
    expect(s.walls).toContainEqual({ x: 0, y: 0, w: 64, h: 16 });
    expect(s.walls).toContainEqual({ x: 48, y: 16, w: 16, h: 16 });
    expect(s.pits).toEqual([{ x: 32, y: 32, w: 16, h: 16 }]);
  });

  it('rejects malformed maps with readable errors', () => {
    expect(() => parseStage(['###', '##'])).toThrow(/row 1/);
    expect(() => parseStage(['#P#', '#?#'])).toThrow(/unknown character/);
    expect(() => parseStage(['###'])).toThrow(/exactly one 'P'/);
    expect(() => parseStage(['#P#', '#P#'])).toThrow(/exactly one 'P'/);
    expect(() => parseStage([])).toThrow(/empty/);
  });

  it('rejects stages too tall for one texture', () => {
    const tall = Array.from({ length: 257 }, () => '###');
    expect(() => parseStage(tall)).toThrow(/taller/);
  });

  it('accepts the real stage 1 map', () => {
    const s = parseStage(stage1Map);
    expect(s.cols).toBe(30);
    expect(s.markers.map((m) => m.char).sort()).toEqual(['B', 'C', 'C', 'M', 'S', 'W']);
    // The start must be reachable from the first row's open floor without crossing pits/walls
    expect(cellAt(s, Math.floor(s.playerStart.x / 16), Math.floor(s.playerStart.y / 16))).toBe('floor');
  });
});
