import { describe, expect, it } from 'vitest';
import { addSpecial, initialGauges, isEndingSoon, isSpecialReady, pickCrystal, tickTransform, useSpecial } from '../../src/core/gauges';

describe('special gauge', () => {
  it('fills up to 100, stays put while a move plays, resets on use', () => {
    let g = initialGauges();
    g = addSpecial(g, 98, false);
    g = addSpecial(g, 5, false);
    expect(g.special).toBe(100);
    expect(isSpecialReady(g)).toBe(true);
    expect(addSpecial(useSpecial(g), 2, true).special).toBe(0);
    expect(addSpecial(useSpecial(g), 2, false).special).toBe(2);
  });
});

describe('crystals and transformation', () => {
  it('the third crystal transforms for 20 s and resets the count', () => {
    let g = initialGauges();
    g = pickCrystal(g).gauges;
    g = pickCrystal(g).gauges;
    const r = pickCrystal(g);
    expect(r.transformStarted).toBe(true);
    expect(r.gauges).toMatchObject({ crystals: 0, transformLeft: 20 });
  });
  it('returns to human form when time is up with fewer than 3 crystals', () => {
    let g = { special: 0, crystals: 2, transformLeft: 0.05 };
    const r = tickTransform(g, 0.1);
    expect(r.ended).toBe(true);
    expect(r.gauges.transformLeft).toBe(0);
    g = r.gauges;
  });
  it('3 crystals stored during the form extend it by 20 s instead of ending it', () => {
    const g = { special: 0, crystals: 0, transformLeft: 5 };
    let s = g;
    for (let i = 0; i < 3; i++) s = pickCrystal(s).gauges; // counted only: still transformed
    expect(s).toMatchObject({ crystals: 3, transformLeft: 5 });
    expect(isEndingSoon({ ...s, transformLeft: 2 })).toBe(false); // extension secured: no warning blink
    const r = tickTransform({ ...s, transformLeft: 0.01 }, 0.02);
    expect(r.extended).toBe(true);
    expect(r.ended).toBe(false);
    expect(r.gauges.crystals).toBe(0);
    expect(r.gauges.transformLeft).toBeCloseTo(19.99);
  });
  it('warns in the last 3 seconds', () => {
    expect(isEndingSoon({ special: 0, crystals: 0, transformLeft: 2.5 })).toBe(true);
    expect(isEndingSoon({ special: 0, crystals: 0, transformLeft: 10 })).toBe(false);
    expect(isEndingSoon({ special: 0, crystals: 0, transformLeft: 0 })).toBe(false);
  });
});
