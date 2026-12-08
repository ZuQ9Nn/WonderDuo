import { describe, expect, it } from 'vitest';
import { initialAi, stepAi, type AiOutput } from '../../src/core/ai';
import { initialBoss, stepBoss, type BossState } from '../../src/core/boss';
import { carAt } from '../../src/core/cars';
import { BALANCE } from '../../src/data/balance';
import { BOSSES } from '../../src/data/bosses';
import { stage4Map } from '../../src/data/stages/stage4';
import type { EnemyId } from '../../src/data/enemies';

const dt = 1 / 60;
function run(kind: EnemyId, seconds: number, distance = 100): AiOutput[] {
  let s = initialAi(kind, 1);
  return Array.from({ length: seconds * 60 }, () => {
    const r = stepAi(kind, s, { self: { x: 0, y: 0 }, target: { x: 0, y: distance }, dt, contact: false });
    s = r.state;
    return r.out;
  });
}

describe('runaway cars', () => {
  it('is quiet, warns, then crosses the whole road', () => {
    const p = BALANCE.cars;
    expect(carAt(0, 0, 260, p)).toEqual({ warn: false, progress: null });
    expect(carAt(p.idle + 0.1, 0, 260, p).warn).toBe(true);
    expect(carAt(p.idle + p.warn + 0.5, 0, 260, p).progress).toBeCloseTo((0.5 * p.speed) / 260);
  });
});

describe('stage 4 roads', () => {
  it('is wide enough to step out of the car\'s way', () => {
    const narrow = stage4Map.flatMap((row) => row.match(/-+/g) ?? []).filter((r) => r.length < 8);
    expect(narrow).toEqual([]);
  });
});

describe('stage 4 grunts', () => {
  it('a gargoyle is untouchable stone until the player is near, then turns back', () => {
    expect(run('gargoyle', 3, 400).every((o) => o.stone && o.intangible)).toBe(true);
    const near = run('gargoyle', 5); // 0.4 s waking + 3.5 s awake, then stone again
    expect(near.some((o) => !o.intangible && (o.velocity.y > 0))).toBe(true);
    expect(near.at(-1)?.stone).toBe(true);
  });

  it('a poison slime leaves a puddle once per hop', () => {
    const drops = run('poisonSlime', 4).filter((o) => o.drop).length;
    expect(drops).toBeGreaterThanOrEqual(4);
    expect(drops).toBeLessThanOrEqual(6);
  });
});

describe('stage 4 bosses', () => {
  it.each(['giant', 'reaper'] as const)('%s goes through its whole sequence', (id) => {
    let s: BossState = initialBoss(id);
    const used = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      const r = stepBoss(s, id, dt);
      s = r.state;
      for (const a of r.out.actions) used.add(a.attack);
    }
    expect([...used].sort()).toEqual([...new Set(BOSSES[id].sequence)].sort());
  });
});
