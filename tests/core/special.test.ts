import { describe, expect, it } from 'vitest';
import { resolveChest } from '../../src/core/chest';
import { clawOrder, fanAngles, inSector, pickSpecial, rainDelays, ringRadius, tsunamiFrontY } from '../../src/core/special';
import { freeze, initialTime, stepTime } from '../../src/core/time-scale';
import { crescentCircles, nextTier, weaponDamage, weaponShots } from '../../src/core/weapon';

describe('weapon tiers', () => {
  it('one aimed beam per volley; the crescent replaces every Nth volley (male 5th/3rd/every, female from tier 2)', () => {
    const run = (c: 'dragon' | 'tiger', t: 1 | 2 | 3) => Array.from({ length: 6 }, (_, v) => weaponShots(c, t, v)).map((s) => (s.length === 1 && (s[0]?.crescent ?? 0) > 0 ? 'C' : '-')).join('');
    expect(run('dragon', 1)).toBe('----C-');
    expect(run('dragon', 2)).toBe('--C--C');
    expect(run('dragon', 3)).toBe('CCCCCC');
    expect(run('tiger', 1)).toBe('------');
    expect(run('tiger', 2)).toBe('CCCCCC');
    expect(weaponShots('dragon', 3)[0]?.crescent).toBe(48);
    expect([1, 2, 3].map((t) => weaponShots('dragon', t as 1 | 2 | 3)[0]?.pierce)).toEqual([false, false, true]);
  });
  it('crescentCircles forms a symmetric arc of the given width', () => {
    const c = crescentCircles({ x: 0, y: 0 }, { x: 0, y: -1 }, 36);
    expect(c.length).toBeGreaterThanOrEqual(3);
    const xs = c.map((k) => k.pos.x);
    expect(Math.max(...xs)).toBeCloseTo(18);
    expect(Math.min(...xs)).toBeCloseTo(-18);
    expect(c[0]?.pos.y).toBeCloseTo(c[c.length - 1]?.pos.y ?? NaN);
  });
  it('damage: 10/12/14, male x1.15, female transformed x1.5', () => {
    expect([1, 2, 3].map((t) => weaponDamage('tiger', t as 1 | 2 | 3, false))).toEqual([10, 12, 14]);
    expect(weaponDamage('dragon', 1, false)).toBeCloseTo(11.5);
    expect(weaponDamage('tiger', 1, true)).toBeCloseTo(15);
    expect(weaponDamage('dragon', 1, true)).toBeCloseTo(11.5); // the male bonus is speed, not damage
    expect(nextTier(3)).toBe(3);
  });
});

describe('special selection', () => {
  it('follows the weapon tier, and the ultra move while transformed', () => {
    expect([1, 2, 3].map((t) => pickSpecial('dragon', t as 1 | 2 | 3, false))).toEqual(['ring', 'spear', 'tsunami']);
    expect([1, 2, 3].map((t) => pickSpecial('tiger', t as 1 | 2 | 3, false))).toEqual(['fan', 'clones', 'rain']);
    expect(pickSpecial('dragon', 2, true)).toBe('breath');
    expect(pickSpecial('tiger', 3, true)).toBe('claws');
  });
});

describe('special geometry', () => {
  it('ring grows to 96 px in 0.4 s', () => {
    expect(ringRadius(0)).toBe(0);
    expect(ringRadius(0.2)).toBeCloseTo(48);
    expect(ringRadius(1)).toBe(96);
  });
  it('sector: inside the cone and length, outside the angle, beyond the length', () => {
    const o = { x: 0, y: 0 };
    const up = { x: 0, y: -1 };
    const half = (30 * Math.PI) / 180;
    expect(inSector(o, up, half, 160, { x: 0, y: -100 }, 6)).toBe(true);
    expect(inSector(o, up, half, 160, { x: 40, y: -100 }, 6)).toBe(true); // ~22deg
    expect(inSector(o, up, half, 160, { x: 100, y: -100 }, 6)).toBe(false); // 45deg
    expect(inSector(o, up, half, 160, { x: 0, y: -200 }, 6)).toBe(false);
  });
  it('fan: 7 beams across 90 degrees; rain: spread over the time; tsunami: bottom to top', () => {
    const a = fanAngles(7, (90 * Math.PI) / 180);
    expect(a).toHaveLength(7);
    expect(a[0]).toBeCloseTo(-Math.PI / 4);
    expect(a[3]).toBeCloseTo(0);
    expect(rainDelays(3, 0.6).map((v) => Math.round(v * 100) / 100)).toEqual([0, 0.2, 0.4]);
    expect(tsunamiFrontY(0, 100, 640)).toBe(740);
    expect(tsunamiFrontY(0.4, 100, 640)).toBeCloseTo(420);
    expect(tsunamiFrontY(2, 100, 640)).toBe(100);
  });
  it('claws visit the nearest enemy next, up to the limit', () => {
    const es = [
      { id: 1, pos: { x: 100, y: 0 } },
      { id: 2, pos: { x: 10, y: 0 } },
      { id: 3, pos: { x: 50, y: 0 } },
    ];
    expect(clawOrder({ x: 0, y: 0 }, es, 8)).toEqual([2, 3, 1]);
    expect(clawOrder({ x: 0, y: 0 }, es, 2)).toEqual([2, 3]);
  });
});

describe('chest', () => {
  it('always gives a crystal; weapon +1 tier; coin30; heart2; maxed weapon pays coins', () => {
    expect(resolveChest('weapon', 1)).toEqual({ tier: 2, coins: 0, healHalves: 0, crystals: 1 });
    expect(resolveChest('coin30', 2)).toEqual({ tier: 2, coins: 30, healHalves: 0, crystals: 1 });
    expect(resolveChest('heart2', 1).healHalves).toBe(2);
    expect(resolveChest('weapon', 3)).toMatchObject({ tier: 3, coins: 30 });
  });
});

describe('time scale', () => {
  it('stops game time for the freeze duration of real time, then resumes', () => {
    let t = freeze(initialTime(), 0.6);
    let frozenFrames = 0;
    for (let i = 0; i < 60; i++) {
      const r = stepTime(t, 0.02);
      t = r.state;
      if (r.frozen) {
        frozenFrames++;
        expect(r.dt).toBe(0);
      }
    }
    expect(frozenFrames).toBe(30);
    expect(stepTime(t, 0.02).dt).toBe(0.02);
  });
  it('keeps the longer of overlapping freezes', () => {
    expect(freeze({ ...initialTime(), freezeLeft: 0.5 }, 0.2).freezeLeft).toBe(0.5);
  });
});
