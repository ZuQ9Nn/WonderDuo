import { describe, expect, it } from 'vitest';
import { initialAi, shieldBlocks, stepAi, type AiOutput } from '../../src/core/ai';
import { initialBoss, stepBoss } from '../../src/core/boss';
import { SOLID, stepCrumble } from '../../src/core/crumble';
import { BALANCE } from '../../src/data/balance';
import type { EnemyId } from '../../src/data/enemies';

const dt = 1 / 60;
function run(kind: EnemyId, seconds: number, target: { x: number; y: number }): AiOutput[] {
  let s = initialAi(kind, 1);
  return Array.from({ length: seconds * 60 }, () => {
    const r = stepAi(kind, s, { self: { x: 0, y: 0 }, target, dt, contact: false });
    s = r.state;
    return r.out;
  });
}

describe('crumbling floor', () => {
  it('shakes, falls, then comes back', () => {
    const p = BALANCE.crumble;
    let c = stepCrumble(SOLID, true, dt, p);
    expect(c.phase).toBe('shaking');
    c = stepCrumble(c, false, p.delay, p); // stepping off does not save it
    expect(c.phase).toBe('gone');
    expect(stepCrumble(c, false, p.gone, p)).toEqual(SOLID);
  });
});

describe('stage 2 grunts', () => {
  it('the orc shield stops beams from the front only, and is lowered now and then', () => {
    expect(shieldBlocks({ x: 0, y: 1 }, { x: 0, y: -1 })).toBe(true);
    expect(shieldBlocks({ x: 0, y: 1 }, { x: 1, y: 0 })).toBe(false); // from the side
    expect(shieldBlocks({ x: 0, y: 1 }, { x: 0, y: 1 })).toBe(false); // from behind
    const outs = run('orc', 5, { x: 0, y: 100 });
    expect(outs.some((o) => o.guard)).toBe(true);
    expect(outs.some((o) => !o.guard)).toBe(true);
  });

  it('the ogre warns for a second before it strikes the same spot', () => {
    const outs = run('ogre', 2, { x: 20, y: 0 });
    const warned = outs.findIndex((o) => o.warn);
    const hit = outs.findIndex((o) => o.slam);
    expect((hit - warned) * dt).toBeGreaterThanOrEqual(BALANCE.enemyAi.ogre.windup - 2 * dt);
    expect(outs[hit]?.slam?.at).toEqual(outs[warned]?.warn?.at);
  });
});

describe('stage 2 bosses', () => {
  it.each(['golem', 'king'] as const)('%s runs its whole sequence', (id) => {
    let s = initialBoss(id);
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      const r = stepBoss(s, id, dt);
      s = r.state;
      for (const a of r.out.actions) seen.add(a.attack);
    }
    expect([...seen].sort()).toEqual(id === 'golem' ? ['charge', 'ring'] : ['aimed', 'brood', 'ring', 'thorns']);
  });
});
