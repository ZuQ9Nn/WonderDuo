import { describe, expect, it } from 'vitest';
import { newBeam, stepBeam } from '../../src/core/beam';
import { circlesOverlap, pickTarget, turnToward } from '../../src/core/combat';
import { rollDrops } from '../../src/core/drops';
import { heal, initialHealth } from '../../src/core/health';
import { coinPhase, magnetStep } from '../../src/core/pickup';
import { shouldDespawn, shouldSpawn } from '../../src/core/spawn';
import { ENEMIES } from '../../src/data/enemies';

const up = { x: 0, y: -1 };
const R = 22.5 * (Math.PI / 180);

describe('pickTarget', () => {
  const origin = { x: 100, y: 100 };
  it('picks the nearest enemy inside the cone and range', () => {
    const list = [
      { id: 1, pos: { x: 100, y: 0 } }, // dist 100, straight up
      { id: 2, pos: { x: 100, y: 50 } }, // dist 50, straight up
      { id: 3, pos: { x: 100, y: 190 } }, // behind
    ];
    expect(pickTarget(origin, up, list, 320, R)).toBe(2);
  });
  it('ignores enemies outside the angle or the range', () => {
    expect(pickTarget(origin, up, [{ id: 1, pos: { x: 160, y: 80 } }], 320, R)).toBeNull(); // ~72deg off
    expect(pickTarget(origin, up, [{ id: 1, pos: { x: 100, y: -300 } }], 320, R)).toBeNull(); // dist 400
  });
});

describe('turnToward / stepBeam', () => {
  it('limits the turn per call', () => {
    const d = turnToward({ x: 1, y: 0 }, { x: 0, y: 1 }, 0.1);
    expect(Math.atan2(d.y, d.x)).toBeCloseTo(0.1);
  });
  it('flies straight without a target and expires at the range', () => {
    const p = { speed: 480, range: 320, turnRate: 2 };
    let b = newBeam({ x: 0, y: 0 }, up, null);
    let expired = false;
    for (let i = 0; i < 60 && !expired; i++) ({ state: b, expired } = stepBeam(b, null, 1 / 60, p));
    expect(expired).toBe(true);
    expect(b.pos.x).toBeCloseTo(0);
    expect(b.pos.y).toBeLessThan(-300);
  });
  it('bends toward a target', () => {
    const p = { speed: 480, range: 320, turnRate: 2 };
    const { state } = stepBeam(newBeam({ x: 0, y: 0 }, up, 1), { x: 100, y: -100 }, 0.1, p);
    expect(state.dir.x).toBeGreaterThan(0);
  });
});

describe('circlesOverlap', () => {
  it('touches at the sum of radii', () => {
    expect(circlesOverlap({ x: 0, y: 0 }, 3, { x: 10, y: 0 }, 7)).toBe(true);
    expect(circlesOverlap({ x: 0, y: 0 }, 3, { x: 10.1, y: 0 }, 7)).toBe(false);
  });
});

describe('drops', () => {
  it('always gives the coins; heart and crystal follow the rng', () => {
    expect(rollDrops(ENEMIES.wolf, () => 0.99)).toEqual({ coins: 20, heart: false, crystal: false });
    expect(rollDrops(ENEMIES.wolf, () => 0.0)).toEqual({ coins: 20, heart: true, crystal: true });
  });
});

describe('pickup', () => {
  it('coins blink in the last 2 seconds and vanish at 8', () => {
    expect([coinPhase(5.9), coinPhase(6), coinPhase(8)]).toEqual(['alive', 'blink', 'gone']);
  });
  it('magnet only pulls inside the radius', () => {
    const far = { x: 100, y: 0 };
    expect(magnetStep(far, { x: 0, y: 0 }, 0.1)).toBe(far);
    expect(magnetStep({ x: 20, y: 0 }, { x: 0, y: 0 }, 0.05).x).toBeCloseTo(8);
  });
  it('heal caps at max and leaves a full heart bar untouched', () => {
    const h = { ...initialHealth(10), halfHearts: 9 };
    expect(heal(h, 1).halfHearts).toBe(10);
    expect(heal(h, 5).halfHearts).toBe(10);
    const full = initialHealth(10);
    expect(heal(full, 1)).toBe(full);
  });
});

describe('spawn window', () => {
  it('appears 64px above the top, vanishes 2 screens below it', () => {
    expect(shouldSpawn(-70, 0, 640)).toBe(false);
    expect(shouldSpawn(-60, 0, 640)).toBe(true);
    expect(shouldSpawn(641, 0, 640)).toBe(false); // below the screen: not yet
    expect(shouldDespawn(1281, 0, 640)).toBe(true);
    expect(shouldDespawn(1200, 0, 640)).toBe(false);
  });
});
