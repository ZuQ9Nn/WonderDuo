import { describe, expect, it } from 'vitest';
import { initialAi, stepAi, type AiOutput } from '../../src/core/ai';
import { attackDef, hitBoss, initialBoss, stepBoss, type BossState } from '../../src/core/boss';
import { spikePhase } from '../../src/core/spikes';
import { BALANCE } from '../../src/data/balance';
import { BOSSES } from '../../src/data/bosses';
import type { EnemyId } from '../../src/data/enemies';

const dt = 1 / 60;
function run(kind: EnemyId, seconds: number): AiOutput[] {
  let s = initialAi(kind, 0);
  return Array.from({ length: seconds * 60 }, () => {
    const r = stepAi(kind, s, { self: { x: 0, y: 0 }, target: { x: 0, y: 100 }, dt, contact: false });
    s = r.state;
    return r.out;
  });
}

describe('floor spears', () => {
  it('goes down, warns, then rises, and repeats', () => {
    const p = BALANCE.spikes;
    expect(spikePhase(0, 0, p)).toBe('down');
    expect(spikePhase(p.down + 0.01, 0, p)).toBe('warn');
    expect(spikePhase(p.down + p.warn + 0.01, 0, p)).toBe('up');
    expect(spikePhase(p.down + p.warn + p.up + 0.01, 0, p)).toBe('down');
  });
});

describe('stage 3 grunts', () => {
  it('a risen zombie cannot be touched until it is up', () => {
    const outs = run('risen', 3);
    expect(outs[0]?.intangible).toBe(true);
    expect(outs[0]?.velocity).toEqual({ x: 0, y: 0 });
    expect(outs.at(-1)?.intangible).toBe(false);
    expect(outs.some((o) => o.intangible && o.telegraph)).toBe(true); // blinks before it gets up
  });

  it('a ghost fades in and out', () => {
    const outs = run('ghost', 8);
    expect(outs.some((o) => o.intangible)).toBe(true);
    expect(outs.some((o) => !o.intangible)).toBe(true);
  });
});

describe('vampire count', () => {
  it('warns, then flies as bats for a while during which nothing hurts it', () => {
    let s: BossState = initialBoss('count');
    let warned = 0;
    let flying = 0;
    for (let i = 0; i < 60 * 40; i++) {
      s = stepBoss(s, 'count', dt).state;
      if (s.attack !== 'scatter') continue;
      if (s.phase === 'windup') warned += dt;
      if (s.phase === 'act') {
        flying += dt;
        expect(hitBoss(s, 'count', 100).state.hp).toBe(s.hp);
      }
      if (s.phase === 'recover') break;
    }
    const a = attackDef(BOSSES.count, 'scatter', false);
    expect(warned).toBeGreaterThan(a.windup - 0.1);
    expect(flying).toBeGreaterThan((a.hold ?? 0) - 0.1);
    expect(hitBoss(s, 'count', 100).state.hp).toBe(s.hp - 100); // open again afterwards
  });

  it('turns from the swarm straight into a giant bat that slams three times, then is itself again', () => {
    let s: BossState = initialBoss('count');
    const seen: string[] = [];
    let slams = 0;
    for (let i = 0; i < 60 * 60; i++) {
      const r = stepBoss(s, 'count', dt);
      s = r.state;
      slams += r.out.actions.filter((a) => a.attack === 'dive').length;
      const step = `${s.phase}:${s.attack}`;
      if (seen.at(-1) !== step) seen.push(step);
      if (slams > 0 && s.phase === 'idle') break;
    }
    expect(seen.slice(seen.indexOf('act:scatter'))).toEqual(['act:scatter', 'recover:scatter', 'windup:dive', 'act:dive', 'recover:dive', 'idle:null']);
    expect(slams).toBe(3);
  });
});
