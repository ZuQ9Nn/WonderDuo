import { describe, expect, it } from 'vitest';
import { initialAi, stepAi, type AiOutput, type AiState } from '../../src/core/ai';
import type { EnemyId } from '../../src/data/enemies';

const dt = 1 / 60;
const self = { x: 0, y: 0 };

function run(kind: EnemyId, seconds: number, target: { x: number; y: number }, contactAt = (_t: number) => false) {
  let s: AiState = initialAi(kind, 0);
  const outs: AiOutput[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const r = stepAi(kind, s, { self, target, dt, contact: contactAt(i * dt) });
    s = r.state;
    outs.push(r.out);
  }
  return outs;
}

describe('slime', () => {
  it('hops toward the player after shrinking first', () => {
    const outs = run('slime', 1, { x: 100, y: 0 });
    const hop = outs.find((o) => o.velocity.x > 0);
    expect(hop?.velocity.x).toBeCloseTo(60);
    expect(outs.findIndex((o) => o.squish > 0)).toBeLessThan(outs.findIndex((o) => o.velocity.x > 0));
  });
});

describe('goblin / bee', () => {
  it('goblin walks straight at 70 px/s', () => {
    const o = run('goblin', 0.1, { x: 0, y: -100 })[0];
    expect(o?.velocity).toEqual({ x: 0, y: -70 });
  });
  it('bee heads toward the player while swaying', () => {
    const outs = run('bee', 1, { x: 0, y: -200 });
    expect(outs.every((o) => o.velocity.y < 0)).toBe(true);
    expect(new Set(outs.map((o) => Math.sign(o.velocity.x))).size).toBeGreaterThan(1);
  });
});

describe('kobold', () => {
  it('keeps its distance and telegraphs at least 0.4s before each stone', () => {
    const outs = run('kobold', 6.5, { x: 0, y: -140 }); // already inside 120-160: stands still
    expect(outs.find((o) => !o.telegraph && !o.fire)?.velocity).toEqual({ x: 0, y: 0 });
    const fires = outs.filter((o) => o.fire).length;
    expect(fires).toBeGreaterThanOrEqual(2);
    expect(fires).toBeLessThanOrEqual(3);
    const firstFire = outs.findIndex((o) => o.fire);
    const windupFrames = outs.slice(0, firstFire).filter((o) => o.telegraph).length;
    expect(windupFrames * dt).toBeGreaterThanOrEqual(0.39);
  });
  it('backs off when the player is too close and approaches when too far', () => {
    expect(run('kobold', 0.05, { x: 0, y: -50 })[0]?.velocity.y).toBeGreaterThan(0);
    expect(run('kobold', 0.05, { x: 0, y: -300 })[0]?.velocity.y).toBeLessThan(0);
  });
});

describe('wolf', () => {
  it('stalks, telegraphs 0.4s, charges at 140 px/s, then retreats for 0.6s on contact', () => {
    const outs = run('wolf', 3, { x: 100, y: 0 }, (t) => t > 0.9 && t < 1.0);
    const tele = outs.filter((o) => o.telegraph).length * dt;
    expect(tele).toBeGreaterThanOrEqual(0.39);
    expect(outs.some((o) => o.velocity.x === 140)).toBe(true);
    expect(outs.some((o) => o.velocity.x < -60)).toBe(true); // retreat
  });
});
