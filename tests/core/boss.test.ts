import { describe, expect, it } from 'vitest';
import { arenaFromMarker, clampToArena, lockCameraY, shouldLock } from '../../src/core/arena';
import { attackDef, hitBoss, initialBoss, stepBoss, type BossAction, type BossState } from '../../src/core/boss';
import { buy, refusal, type ShopState } from '../../src/core/shop';
import { freeze, initialTime, slow, stepTime } from '../../src/core/time-scale';
import { BOSSES, type BossId } from '../../src/data/bosses';

/** Runs the machine for `seconds` and collects what it asked for. */
function run(id: BossId, from: BossState, seconds: number, dt = 0.05): { state: BossState; actions: BossAction[]; windups: string[] } {
  let state = from;
  const actions: BossAction[] = [];
  const windups: string[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const r = stepBoss(state, id, dt);
    state = r.state;
    actions.push(...r.out.actions);
    if (r.out.windupStarted) windups.push(r.out.windupStarted);
  }
  return { state, actions, windups };
}

describe('boss state machine', () => {
  it('is invulnerable for the 2 s intro, then fights', () => {
    const s0 = initialBoss('spider');
    expect(hitBoss(s0, 'spider', 100).state.hp).toBe(450);
    const r = run('spider', s0, 2.2);
    expect(r.state.phase).not.toBe('intro');
    expect(hitBoss(r.state, 'spider', 100).state.hp).toBe(350);
  });

  it('telegraphs every attack first and then stays stiff (GDD 7.2)', () => {
    for (const id of ['spider', 'witch'] as const) {
      const def = BOSSES[id];
      for (const [name, a] of Object.entries(def.attacks)) {
        expect(a.windup, `${id}.${name} windup`).toBeGreaterThanOrEqual(0.5);
        expect(a.recover, `${id}.${name} recover`).toBeGreaterThanOrEqual(0.8);
      }
    }
  });

  it('walks through the attack sequence in order', () => {
    const r = run('spider', initialBoss('spider'), 14);
    expect(r.windups.slice(0, 5)).toEqual(['thread', 'leap', 'thread', 'brood', 'thread']);
    // The effect fires only after the windup of the same attack
    expect(r.actions[0]?.attack).toBe('thread');
  });

  it('fires repeated waves with a gap (witch ring: 2 waves, 3 when enraged)', () => {
    const base = { ...initialBoss('witch'), phase: 'windup' as const, attack: 'ring' as const, t: 0 };
    const normal = run('witch', base, 3).actions.filter((a) => a.attack === 'ring');
    expect(normal.map((a) => a.n)).toEqual([0, 1]);
    const enraged = run('witch', { ...base, enraged: true }, 3).actions.filter((a) => a.attack === 'ring');
    expect(enraged.map((a) => a.n)).toEqual([0, 1, 2]);
  });

  it('becomes enraged exactly once at half HP; the spider then leaps twice in a row', () => {
    const s = { ...initialBoss('spider'), phase: 'idle' as const, hp: 227 };
    const a = hitBoss(s, 'spider', 1);
    expect(a.enragedNow).toBe(false);
    const b = hitBoss(a.state, 'spider', 1);
    expect(b.enragedNow).toBe(true);
    expect(hitBoss(b.state, 'spider', 1).enragedNow).toBe(false);
    const r = run('spider', { ...b.state, attackIdx: 0 }, 12);
    expect(r.windups.slice(0, 5)).toEqual(['thread', 'leap', 'leap', 'thread', 'brood']);
  });

  it('the witch calls her wolves once, right when she becomes enraged', () => {
    const s = { ...initialBoss('witch'), phase: 'idle' as const, hp: 377 };
    const hit = hitBoss(s, 'witch', 5);
    expect(hit.state.callPending).toBe(true);
    const r = run('witch', hit.state, 20);
    expect(r.windups.filter((w) => w === 'call')).toHaveLength(1);
    expect(r.windups[0]).toBe('call');
    expect(attackDef(BOSSES.witch, 'blink', true).windup).toBeLessThan(attackDef(BOSSES.witch, 'blink', false).windup);
  });

  it('dies at 0 HP and does nothing afterwards', () => {
    const s = { ...initialBoss('witch'), phase: 'idle' as const, hp: 10 };
    const r = hitBoss(s, 'witch', 10);
    expect(r.died).toBe(true);
    expect(run('witch', r.state, 3).actions).toEqual([]);
  });
});

describe('arena', () => {
  const arena = arenaFromMarker('mid', 'spider', { x: 248, y: 104 }, 16, 480, 360, 640);

  it('puts the marker 6 tiles below the top and centers the screen on the world', () => {
    expect(arena.top).toBe(0);
    expect(arena.left).toBe(60);
    expect(arena.width).toBe(360);
  });

  it('locks when the player is inside the bottom margin, not before', () => {
    expect(shouldLock(arena, 700)).toBe(false);
    expect(shouldLock(arena, 590)).toBe(true);
    expect(shouldLock(arena, -20)).toBe(false); // already beyond the arena
  });

  it('keeps points inside', () => {
    expect(clampToArena(arena, { x: 0, y: -50 }, 10)).toEqual({ x: 70, y: 10 });
    expect(clampToArena(arena, { x: 999, y: 999 }, 10)).toEqual({ x: 410, y: 630 });
  });

  it('settles the camera on the arena top and keeps the back limit consistent', () => {
    let c = { y: 200, bestY: 200 };
    for (let i = 0; i < 120; i++) c = lockCameraY(c.y, c.bestY, 0, 1 / 60);
    expect(c.y).toBe(0);
    expect(c.bestY).toBe(0);
  });
});

describe('shop', () => {
  const base: ShopState = { coins: 200, tier: 1, armorBought: false, halfHearts: 6, maxHalfHearts: 10 };

  it('weapon: +1 tier for 110, not beyond the max', () => {
    const r = buy(base, 'weapon');
    expect(r.state).toMatchObject({ coins: 90, tier: 2 });
    expect(refusal({ ...base, tier: 3 }, 'weapon')).toBe('maxed');
  });

  it('armor: +1 heart (filled) for 80, only once', () => {
    const r = buy(base, 'armor');
    expect(r.state).toMatchObject({ coins: 120, armorBought: true, maxHalfHearts: 12, halfHearts: 8 });
    expect(refusal(r.state, 'armor')).toBe('owned');
  });

  it('heal: 2 hearts for 40, not when full; cannot overheal', () => {
    expect(buy(base, 'heal').state).toMatchObject({ coins: 160, halfHearts: 10 });
    expect(buy({ ...base, halfHearts: 9 }, 'heal').state.halfHearts).toBe(10);
    expect(refusal({ ...base, halfHearts: 10 }, 'heal')).toBe('full');
  });

  it('refuses without enough coins and changes nothing', () => {
    const poor = { ...base, coins: 100 };
    const r = buy(poor, 'weapon');
    expect(r).toEqual({ state: poor, ok: false, refusal: 'coins' });
    expect(buy(poor, 'armor').ok).toBe(true);
  });

  it('one weapon purchase leaves too little for the armor with the ~160 coins expected at the shop (GDD 5.5)', () => {
    const r = buy({ ...base, coins: 160 }, 'weapon');
    expect(refusal(r.state, 'armor')).toBe('coins');
  });
});

describe('time slow', () => {
  it('runs game time at the scale for the real duration, then resumes', () => {
    let t = slow(initialTime(), 0.6, 0.3);
    let game = 0;
    for (let i = 0; i < 60; i++) {
      const r = stepTime(t, 0.02);
      t = r.state;
      game += r.dt;
    }
    expect(game).toBeCloseTo(0.6 * 0.3 + 0.6, 5); // 0.6 s slowed, 0.6 s normal
  });

  it('a freeze beats a slow, and the slowest request wins', () => {
    const t = freeze(slow(initialTime(), 1, 0.5), 0.1);
    expect(stepTime(t, 0.02).dt).toBe(0);
    expect(slow(slow(initialTime(), 1, 0.5), 1, 0.3).slowScale).toBe(0.3);
    expect(slow(slow(initialTime(), 1, 0.3), 1, 0.5).slowScale).toBe(0.3);
  });
});
