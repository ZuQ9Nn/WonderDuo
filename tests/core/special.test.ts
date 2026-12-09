import { describe, expect, it } from 'vitest';
import { resolveChest } from '../../src/core/chest';
import { clawOrder, clawPlan, fanAngles, inSector, pickSpecial, rainDelays, ringRadius, tsunamiFrontY } from '../../src/core/special';
import { freeze, initialTime, stepTime } from '../../src/core/time-scale';
import { crescentCircles, fullStock, maxStock, slashWidth, tickStock, useStock } from '../../src/core/slash';
import { nextTier, pierces, weaponDamage } from '../../src/core/weapon';

describe('weapon tiers', () => {
  it('beams and slashes pierce only at tier 3', () => {
    expect([1, 2, 3].map((t) => pierces(t as 1 | 2 | 3))).toEqual([false, false, true]);
  });
  it('damage: 10/12/14, male x1.15, female transformed x1.5', () => {
    expect([1, 2, 3].map((t) => weaponDamage('tiger', t as 1 | 2 | 3, false))).toEqual([10, 12, 14]);
    expect(weaponDamage('dragon', 1, false)).toBeCloseTo(11.5);
    expect(weaponDamage('tiger', 1, true)).toBeCloseTo(15);
    expect(weaponDamage('dragon', 1, true)).toBeCloseTo(11.5); // the male bonus is speed, not damage
    expect(nextTier(3)).toBe(3);
  });
});

describe('slash stock (docs/tech/R7)', () => {
  it('starts full, spends one per slash and is empty-safe', () => {
    const s = fullStock(2);
    expect(s.stock).toBe(2);
    const one = useStock(s);
    expect(one?.stock).toBe(1);
    expect(useStock({ stock: 0, charge: 0 })).toBeNull();
  });
  it('refills one stock per recharge time up to the tier maximum', () => {
    // dragon tier 1: 3 s per stock, max 1
    expect(tickStock({ stock: 0, charge: 0 }, 2.9, 'dragon', 1).stock).toBe(0);
    expect(tickStock({ stock: 0, charge: 2.9 }, 0.2, 'dragon', 1)).toEqual({ stock: 1, charge: 0 });
    // tiger tier 3: 0.9 s per stock, max 3; one long step fills several but never past the max
    expect(tickStock({ stock: 0, charge: 0 }, 2, 'tiger', 3).stock).toBe(2);
    expect(tickStock({ stock: 0, charge: 0 }, 10, 'tiger', 3)).toEqual({ stock: 3, charge: 0 });
    expect(maxStock(1)).toBe(1);
  });
  it('widths: male 16/36/48, female 16/16/36', () => {
    expect([1, 2, 3].map((t) => slashWidth('dragon', t as 1 | 2 | 3))).toEqual([16, 36, 48]);
    expect([1, 2, 3].map((t) => slashWidth('tiger', t as 1 | 2 | 3))).toEqual([16, 16, 36]);
  });
  it('crescentCircles forms a symmetric arc of the given width', () => {
    const c = crescentCircles({ x: 0, y: 0 }, { x: 0, y: -1 }, 36);
    expect(c.length).toBeGreaterThanOrEqual(3);
    const xs = c.map((k) => k.pos.x);
    expect(Math.max(...xs)).toBeCloseTo(18);
    expect(Math.min(...xs)).toBeCloseTo(-18);
    expect(c[0]?.pos.y).toBeCloseTo(c[c.length - 1]?.pos.y ?? NaN);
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

describe('claws plan', () => {
  it('always fills the move time and gives a lone target about twice the damage', () => {
    const total = (n: number) => { const p = clawPlan(n); return { time: p.slot * Math.min(8, Math.max(1, n)), dmg: p.hits * p.damage }; };
    for (const n of [1, 2, 4, 8, 12]) expect(total(n).time).toBeCloseTo(2, 5);
    expect(total(8).dmg).toBeCloseTo(60, 5); // x1.5 for the transformed tiger = 90
    expect(total(1).dmg).toBeCloseTo(120, 5); // 180
    expect(total(4).dmg).toBeGreaterThan(total(8).dmg);
    expect(total(4).dmg).toBeLessThan(total(1).dmg);
  });
});
