import { describe, expect, it } from 'vitest';
import { isBetterRank, rate } from '../../src/core/rating';

const base = { halfHearts: 10, kills: 10, enemiesTotal: 10, coinsPicked: 10, coinsTotal: 10 };

describe('rate', () => {
  it('gives S when all three conditions are met (boundaries inclusive)', () => {
    expect(rate({ ...base, halfHearts: 6, kills: 7, coinsPicked: 7 })).toEqual({ rank: 'S', unmet: [] });
  });

  it('gives A with one unmet condition and reports it', () => {
    expect(rate({ ...base, coinsPicked: 6 })).toEqual({ rank: 'A', unmet: ['coins'] });
  });

  it('gives B with two or more unmet', () => {
    expect(rate({ ...base, halfHearts: 5, kills: 0 }).rank).toBe('B');
    expect(rate({ ...base, halfHearts: 1, kills: 0, coinsPicked: 0 }).unmet).toEqual(['hearts', 'kills', 'coins']);
  });

  it('treats empty totals as achieved', () => {
    expect(rate({ ...base, enemiesTotal: 0, kills: 0, coinsTotal: 0, coinsPicked: 0 }).rank).toBe('S');
  });
});

describe('isBetterRank', () => {
  it('orders S > A > B and accepts anything over no record', () => {
    expect(isBetterRank('B', undefined)).toBe(true);
    expect(isBetterRank('S', 'A')).toBe(true);
    expect(isBetterRank('A', 'A')).toBe(false);
    expect(isBetterRank('B', 'A')).toBe(false);
  });
});
