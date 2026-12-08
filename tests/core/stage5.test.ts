import { describe, expect, it } from 'vitest';
import { initialAi, stepAi, type AiOutput } from '../../src/core/ai';
import { hitBoss, initialBoss, stepBoss, type BossState } from '../../src/core/boss';
import { BOSSES, type BossId } from '../../src/data/bosses';
import type { EnemyId } from '../../src/data/enemies';
import { stage5Map } from '../../src/data/stages/stage5';

const dt = 1 / 60;
function run(kind: EnemyId, seconds: number): AiOutput[] {
  let s = initialAi(kind, 1);
  return Array.from({ length: seconds * 60 }, () => {
    const r = stepAi(kind, s, { self: { x: 0, y: 0 }, target: { x: 0, y: 100 }, dt, contact: false });
    s = r.state;
    return r.out;
  });
}

describe('stage 5 grunts', () => {
  it.each(['mechaSlime', 'drone', 'trooper'] as const)('%s shoots', (kind) => {
    expect(run(kind, 8).some((o) => o.fire)).toBe(true);
  });
});

describe('stage 5 bosses', () => {
  it.each(['tank', 'mecha', 'brain'] as const)('%s goes through its whole sequence', (id) => {
    let s: BossState = initialBoss(id);
    const used = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      const r = stepBoss(s, id, dt);
      s = r.state;
      for (const a of r.out.actions) used.add(a.attack);
    }
    expect([...used].sort()).toEqual([...new Set(BOSSES[id].sequence)].sort());
  });

  it('the eye can only be hurt while it attacks', () => {
    const at = (phase: BossState['phase'], id: BossId = 'brain') => hitBoss({ ...initialBoss(id), phase }, id, 10).state.hp;
    expect(at('idle')).toBe(BOSSES.brain.hp);
    expect(at('windup')).toBe(BOSSES.brain.hp - 10);
    expect(at('idle', 'mecha')).toBe(BOSSES.mecha.hp - 10);
    expect(BOSSES.mecha.then).toBe('brain');
  });
});

describe('stage 5 lasers', () => {
  it('spans its whole passage, with room to stand between two fences', () => {
    const rows = stage5Map.flatMap((row, y) => (row.includes('!') ? [{ row, y }] : []));
    for (const { row } of rows) expect(row).toMatch(/~!+~/);
    rows.slice(1).forEach(({ y }, i) => expect(y - (rows[i]?.y ?? 0)).toBeGreaterThanOrEqual(4));
  });
});
