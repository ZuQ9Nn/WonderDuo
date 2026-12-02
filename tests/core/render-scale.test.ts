import { describe, expect, it } from 'vitest';
import { computeRenderScale } from '../../src/core/render-scale';

describe('computeRenderScale', () => {
  it('uses the smaller axis and rounds up', () => {
    // iPhone-like: 390x844 CSS px at DPR 3 -> width limits: 1170/360 = 3.25
    expect(computeRenderScale(390, 844, 3)).toBe(3);
    // PC 1280x720 at DPR 1 -> height limits: 720/640 = 1.125 -> 2
    expect(computeRenderScale(1280, 720, 1)).toBe(2);
  });

  it('is clamped to 1..3', () => {
    expect(computeRenderScale(200, 300, 1)).toBe(1);
    expect(computeRenderScale(3840, 2160, 2)).toBe(3);
  });

  it('falls back to 1 for invalid input', () => {
    expect(computeRenderScale(0, 0, 1)).toBe(1);
    expect(computeRenderScale(390, 844, Number.NaN)).toBe(1);
  });
});
