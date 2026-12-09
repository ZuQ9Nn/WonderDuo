import { describe, expect, it } from 'vitest';
import { shatterCells, shatterSites } from '../../src/core/shatter';

const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

describe('shatter', () => {
  it('makes one site per grid cell, inside the sprite', () => {
    const sites = shatterSites(64, 48, 4, 4, lcg(1));
    expect(sites).toHaveLength(16);
    for (const s of sites) {
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(64);
      expect(s.y).toBeGreaterThan(0);
      expect(s.y).toBeLessThan(48);
    }
  });

  it('gives every pixel to the nearest site, and every site owns some pixels', () => {
    const sites = shatterSites(64, 48, 4, 4, lcg(2));
    const cells = shatterCells(64, 48, sites);
    expect(cells).toHaveLength(64 * 48);
    const used = new Set(cells);
    expect(used.size).toBe(16);
    // a pixel at a site belongs to that site
    sites.forEach((s, i) => expect(cells[Math.floor(s.y) * 64 + Math.floor(s.x)]).toBe(i));
  });
});
