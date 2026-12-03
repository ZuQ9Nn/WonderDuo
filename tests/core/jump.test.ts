import { describe, expect, it } from 'vitest';
import { initialJump, stepJump, type JumpInput, type JumpParams, type JumpState } from '../../src/core/jump';
import { damage, initialHealth, tickHealth } from '../../src/core/health';

const P: JumpParams = { airTime: 0.6, height: 24, buffer: 0.1, landLock: 0.1, coyote: 0.08, fallTime: 0.5, assistMax: 1.3 };
const DT = 1 / 60;
const base: JumpInput = { jumpPressed: false, moveDir: null, speed: 100, feet: { x: 50, y: 50 }, overPit: false, safe: true };

function run(state: JumpState, input: Partial<JumpInput>, seconds: number) {
  let s = state;
  const events: string[] = [];
  let last = stepJump(s, { ...base, ...input }, 0, P);
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    last = stepJump(s, { ...base, ...input }, DT, P);
    s = last.state;
    events.push(...last.events);
  }
  return { s, events, last };
}

describe('jump assist', () => {
  const east = { x: 1, y: 0 };
  const press = (isPit: (p: { x: number; y: number }) => boolean) =>
    stepJump(initialJump(), { ...base, speed: 120, feet: { x: 0, y: 0 }, jumpPressed: true, moveDir: east, isPit }, DT, P);

  it('does nothing when the normal jump already lands on floor', () => {
    expect(press(() => false).fixedVelocity).toEqual({ x: 120, y: 0 });
  });
  it('stretches the jump just enough to clear a pit', () => {
    // normal landing x=72 is inside the pit [60,80); x = 72*1.15 = 82.8 clears it
    const v = press((p) => p.x >= 60 && p.x < 80).fixedVelocity;
    expect(v?.x).toBeCloseTo(120 * 1.15);
  });
  it('gives up when the pit is too wide for the maximum stretch', () => {
    expect(press((p) => p.x >= 60 && p.x < 200).fixedVelocity).toEqual({ x: 120, y: 0 });
  });
});

describe('jump', () => {
  it('starts on a press, peaks at mid-air, lands after airTime', () => {
    let out = stepJump(initialJump(), { ...base, jumpPressed: true, moveDir: { x: 0, y: -1 } }, DT, P);
    expect(out.events).toEqual(['jumped']);
    expect(out.fixedVelocity).toEqual({ x: 0, y: -100 });
    expect(out.canMove).toBe(false);
    const mid = run(out.state, {}, 0.3 - DT);
    expect(mid.s.z).toBeGreaterThan(23);
    const end = run(mid.s, {}, 0.35);
    expect(end.events).toContain('landed');
    expect(end.s.mode).toBe('ground');
    expect(end.s.z).toBe(0);
  });

  it('jumps on the spot when there is no direction', () => {
    const out = stepJump(initialJump(), { ...base, jumpPressed: true }, DT, P);
    expect(out.fixedVelocity).toEqual({ x: 0, y: 0 });
  });

  it('falls after the coyote time over a pit, and respawns at the last safe spot', () => {
    let out = stepJump(initialJump(), base, DT, P); // records a safe spot
    expect(out.state.lastSafe).toEqual({ x: 50, y: 50 });
    const pit = { ...base, overPit: true, safe: false, feet: { x: 50, y: 70 } };
    const early = run(out.state, pit, 0.05);
    expect(early.s.mode).toBe('ground');
    const fall = run(out.state, pit, 0.12);
    expect(fall.events).toContain('fell');
    // The respawn happens at the fall's end; afterwards the player stands on floor again
    let s = fall.s;
    let respawnAt: unknown = null;
    for (let t = 0; t < 0.6; t += DT) {
      const o = stepJump(s, { ...base, overPit: s.mode === 'fall' }, DT, P);
      s = o.state;
      if (o.respawnAt) respawnAt = o.respawnAt;
    }
    expect(respawnAt).toEqual({ x: 50, y: 50 });
    expect(s.mode).toBe('ground');
  });

  it('can jump during the coyote time over a pit', () => {
    const pit = { ...base, overPit: true, safe: false };
    const start = run(initialJump(), pit, 0.04).s;
    const out = stepJump(start, { ...pit, jumpPressed: true }, DT, P);
    expect(out.events).toEqual(['jumped']);
  });

  it('falls if it lands over a pit, and does not fall mid-air over a pit', () => {
    const pit = { ...base, overPit: true, safe: false };
    const air = stepJump(initialJump(), { ...base, jumpPressed: true }, DT, P).state;
    expect(run(air, pit, 0.5).s.mode).toBe('air');
    expect(run(air, pit, 0.7).events).toContain('fell');
  });

  it('jumps again at once when pressed just before landing, but not a long time before', () => {
    const air = stepJump(initialJump(), { ...base, jumpPressed: true }, DT, P).state;
    const nearEnd = run(air, {}, 0.5).s;
    const pressed = stepJump(nearEnd, { ...base, jumpPressed: true }, DT, P).state; // 0.5s in: 0.1s before landing
    const out = run(pressed, {}, 0.12);
    expect(out.events.filter((e) => e === 'jumped').length).toBe(1);
    const early = stepJump(air, { ...base, jumpPressed: true }, DT, P).state; // right after takeoff
    expect(run(early, {}, 0.7).events.filter((e) => e === 'jumped').length).toBe(0);
  });

  it('blocks a new jump during the landing lock', () => {
    const air = stepJump(initialJump(), { ...base, jumpPressed: true }, DT, P).state;
    const landed = run(air, {}, 0.62).s;
    expect(landed.landLock).toBeGreaterThan(0);
    expect(stepJump(landed, { ...base, jumpPressed: true }, DT, P).events).toEqual([]);
  });
});

describe('health', () => {
  it('counts halves, blinks invincible, and ignores hits while invincible', () => {
    const h = initialHealth(10);
    const hit = damage(h, 1, 0.8);
    expect(hit.health.halfHearts).toBe(9);
    expect(hit.applied).toBe(true);
    expect(damage(hit.health, 1, 0.8).applied).toBe(false);
    expect(tickHealth(hit.health, 1).invincibleLeft).toBe(0);
  });

  it('falls ignore invincibility and report death', () => {
    let h = initialHealth(1);
    h = { ...h, invincibleLeft: 1 };
    const r = damage(h, 1, 1.5, true);
    expect(r.applied).toBe(true);
    expect(r.dead).toBe(true);
    expect(r.health.halfHearts).toBe(0);
  });
});
