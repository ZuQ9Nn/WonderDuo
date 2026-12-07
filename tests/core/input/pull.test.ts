import { describe, expect, it } from 'vitest';
import { judgePull } from '../../../src/core/input/pull';

const P = { levels: [16, 48, 80] };
const from = { x: 180, y: 400 };

describe('judgePull', () => {
  it('shoots opposite to the pull', () => {
    expect(judgePull(from, { x: 180, y: 460 }, P).dir).toEqual({ x: 0, y: -1 }); // pulled down: shoots up
    expect(judgePull(from, { x: 120, y: 400 }, P).dir).toEqual({ x: 1, y: 0 });
  });
  it('levels by length: <16 cancels, then 16 / 48 / 80, capped at 3', () => {
    const at = (d: number) => judgePull(from, { x: 180, y: 400 + d }, P).level;
    expect([0, 15, 16, 47, 48, 79, 80, 300].map(at)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});
