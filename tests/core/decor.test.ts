import { describe, expect, it } from 'vitest';
import { isBridge, placeDecor } from '../../src/core/decor';
import { cellAt, parseStage } from '../../src/core/stage-parser';
import { STAGES } from '../../src/data/stages';

describe('low decoration', () => {
  it('lies only on plain floor in every stage', () => {
    for (const def of Object.values(STAGES)) {
      const stage = parseStage(def.map);
      const busy = [...stage.crumbles, ...stage.spikes, ...stage.roads, ...stage.lasers, ...stage.markers.map((m) => m.tile)];
      const list = placeDecor(stage);
      expect(list.length).toBeGreaterThan(60);
      for (const d of list) {
        expect(cellAt(stage, d.col, d.row)).toBe('floor');
        expect(isBridge(stage, d.col, d.row)).toBe(false);
        expect(busy.some((c) => c.x === d.col && c.y === d.row)).toBe(false);
      }
    }
  });
});
