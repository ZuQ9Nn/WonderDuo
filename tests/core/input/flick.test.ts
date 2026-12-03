import { describe, expect, it } from 'vitest';
import { judgeFlick, type TouchPoint } from '../../../src/core/input/flick';

const P = { maxDuration: 0.2, minUp: 30, minSpeed: 0.5 };
const swipe = (dx: number, dy: number, ms: number): TouchPoint[] => [
  { x: 100, y: 300, t: 0 },
  { x: 100 + dx / 2, y: 300 - dy / 2, t: ms / 2 },
  { x: 100 + dx, y: 300 - dy, t: ms },
];

describe('judgeFlick', () => {
  it('accepts a fast upward flick', () => expect(judgeFlick(swipe(0, 60, 100), P)).toBe(true));

  it('respects the distance boundary (30 px)', () => {
    expect(judgeFlick(swipe(0, 30, 50), P)).toBe(true);
    expect(judgeFlick(swipe(0, 29, 50), P)).toBe(false);
  });

  it('respects the duration boundary (0.2 s)', () => {
    expect(judgeFlick(swipe(0, 120, 200), P)).toBe(true);
    expect(judgeFlick(swipe(0, 120, 201), P)).toBe(false);
  });

  it('respects the speed boundary (0.5 px/ms)', () => {
    expect(judgeFlick(swipe(0, 50, 100), P)).toBe(true); // 0.5 px/ms
    expect(judgeFlick(swipe(0, 49, 100), P)).toBe(false);
  });

  it('respects the 45 degree boundary', () => {
    expect(judgeFlick(swipe(40, 40, 50), P)).toBe(true);
    expect(judgeFlick(swipe(41, 40, 50), P)).toBe(false);
    expect(judgeFlick(swipe(-40, 40, 50), P)).toBe(true);
  });

  it('rejects downward, slow drags and degenerate input', () => {
    expect(judgeFlick(swipe(0, -80, 50), P)).toBe(false);
    expect(judgeFlick(swipe(0, 80, 800), P)).toBe(false);
    expect(judgeFlick([], P)).toBe(false);
    expect(judgeFlick([{ x: 0, y: 0, t: 0 }], P)).toBe(false);
    expect(judgeFlick([{ x: 0, y: 50, t: 5 }, { x: 0, y: 0, t: 5 }], P)).toBe(false); // zero duration
  });
});
