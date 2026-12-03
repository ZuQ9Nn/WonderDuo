import { describe, expect, it } from 'vitest';
import { isSecondTap, isTap } from '../../../src/core/input/doubletap';
import { BALANCE } from '../../../src/data/balance';

const P = BALANCE.doubleTap;
const pt = (x: number, y: number, t: number) => ({ x, y, t });

describe('isTap', () => {
  it('accepts a short, still press', () => {
    expect(isTap([pt(100, 100, 0), pt(102, 101, 80)], P)).toBe(true);
  });
  it('rejects a long press and a drag', () => {
    expect(isTap([pt(100, 100, 0), pt(100, 100, 400)], P)).toBe(false);
    expect(isTap([pt(100, 100, 0), pt(100, 70, 100)], P)).toBe(false);
  });
  it('rejects an upward flick (so the two methods never mix)', () => {
    expect(isTap([pt(100, 100, 0), pt(100, 60, 100)], P)).toBe(false);
  });
});

describe('isSecondTap', () => {
  const release = pt(100, 100, 1000);
  it('accepts a close press soon after the first tap', () => {
    expect(isSecondTap(release, pt(110, 95, 1200), P)).toBe(true);
  });
  it('rejects a late, far or missing first tap', () => {
    expect(isSecondTap(release, pt(100, 100, 1400), P)).toBe(false);
    expect(isSecondTap(release, pt(200, 100, 1200), P)).toBe(false);
    expect(isSecondTap(null, pt(100, 100, 1200), P)).toBe(false);
  });
});
