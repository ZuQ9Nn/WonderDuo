import { describe, expect, it } from 'vitest';
import { keysToDir, mergeIntents, NO_INTENT } from '../../../src/core/input/intent';
import { clampTilt, stickDirection } from '../../../src/core/input/stick';

const c = { x: 100, y: 100 };

describe('stickDirection', () => {
  it('ignores the dead zone', () => {
    expect(stickDirection(c, { x: 104, y: 104 }, 8)).toBeNull();
  });
  it('rounds to 8 directions, 0 = up clockwise', () => {
    expect(stickDirection(c, { x: 100, y: 60 }, 8)).toBe(0);
    expect(stickDirection(c, { x: 140, y: 60 }, 8)).toBe(1);
    expect(stickDirection(c, { x: 140, y: 100 }, 8)).toBe(2);
    expect(stickDirection(c, { x: 100, y: 140 }, 8)).toBe(4);
    expect(stickDirection(c, { x: 60, y: 100 }, 8)).toBe(6);
    expect(stickDirection(c, { x: 60, y: 60 }, 8)).toBe(7);
    expect(stickDirection(c, { x: 105, y: 60 }, 8)).toBe(0); // slightly right of up stays up
  });
});

describe('clampTilt', () => {
  it('limits the knob distance', () => {
    expect(clampTilt(c, { x: 300, y: 100 }, 40)).toEqual({ x: 40, y: 0 });
    expect(clampTilt(c, { x: 110, y: 100 }, 40)).toEqual({ x: 10, y: 0 });
  });
});

describe('keysToDir / mergeIntents', () => {
  it('maps keys and cancels opposites', () => {
    expect(keysToDir({ up: true, down: false, left: false, right: false })).toBe(0);
    expect(keysToDir({ up: true, down: false, left: false, right: true })).toBe(1);
    expect(keysToDir({ up: true, down: true, left: false, right: false })).toBeNull();
    expect(keysToDir({ up: false, down: false, left: false, right: false })).toBeNull();
  });
  it('takes the first direction and ORs the buttons', () => {
    const merged = mergeIntents([NO_INTENT, { ...NO_INTENT, move: 3 }, { ...NO_INTENT, move: 5, jumpPressed: true }]);
    expect(merged).toEqual({ move: 3, jumpPressed: true, specialPressed: false, slashLevel: 0 });
  });
});
