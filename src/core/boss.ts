import { BOSSES, type AttackDef, type BossAttackId, type BossDef, type BossId } from '../data/bosses';
import { BALANCE } from '../data/balance';

// Pure boss state machine. The game layer turns `actions` into bullets, summons and so on.
export type BossPhase = 'intro' | 'idle' | 'windup' | 'act' | 'recover' | 'dead';

export type BossState = {
  phase: BossPhase;
  t: number; // s in the current phase
  hp: number;
  attackIdx: number;
  attack: BossAttackId | null;
  repeat: number; // repeats already fired in `act`
  enraged: boolean;
  callPending: boolean;
};

export type BossAction = { attack: BossAttackId; n: number; enraged: boolean };

export type BossOut = {
  actions: BossAction[];
  windupStarted: BossAttackId | null;
  /** 0..1 progress of the telegraph, while winding up. */
  telegraph: { attack: BossAttackId; progress: number } | null;
  walking: boolean; // the boss may move on its own (spider between attacks)
  vulnerable: boolean;
  enragedNow: boolean;
};

export function initialBoss(id: BossId): BossState {
  return { phase: 'intro', t: 0, hp: BOSSES[id].hp, attackIdx: 0, attack: null, repeat: 0, enraged: false, callPending: false };
}

export function attackDef(def: BossDef, id: BossAttackId, enraged: boolean): AttackDef {
  const base = def.attacks[id];
  if (!base) throw new Error(`boss ${def.id} has no attack ${id}`);
  return enraged ? { ...base, ...def.enragedAttacks[id] } : base;
}

const QUIET: BossOut = { actions: [], windupStarted: null, telegraph: null, walking: false, vulnerable: true, enragedNow: false };

/** Damage from the player. Entering the second half is reported once by the next step (`enragedNow`) via `hit`'s result. */
export function hitBoss(prev: BossState, id: BossId, amount: number): { state: BossState; enragedNow: boolean; died: boolean } {
  if (prev.phase === 'intro' || prev.phase === 'dead') return { state: prev, enragedNow: false, died: false };
  if (prev.phase === 'act' && prev.attack === 'scatter') return { state: prev, enragedNow: false, died: false }; // flying as bats
  const def = BOSSES[id];
  if (def.eyeOnly && prev.phase === 'idle') return { state: prev, enragedNow: false, died: false }; // the eye is shut
  const hp = Math.max(0, prev.hp - amount);
  if (hp <= 0) return { state: { ...prev, hp, phase: 'dead', t: 0, attack: null }, enragedNow: false, died: true };
  const enragedNow = !prev.enraged && hp <= def.hp / 2;
  return { state: enragedNow ? { ...prev, hp, enraged: true, callPending: def.enrageCall !== undefined } : { ...prev, hp }, enragedNow, died: false };
}

export function stepBoss(prev: BossState, id: BossId, dt: number): { state: BossState; out: BossOut } {
  const def = BOSSES[id];
  const s: BossState = { ...prev, t: prev.t + dt };
  if (s.phase === 'dead') return { state: s, out: { ...QUIET, vulnerable: false } };

  if (s.phase === 'intro') {
    if (s.t >= BALANCE.boss.intro) {
      s.phase = 'idle';
      s.t = 0;
    } else return { state: s, out: { ...QUIET, vulnerable: false } };
  }

  if (s.phase === 'idle') {
    if (s.t >= def.idle) {
      // The one-time call (witch summons wolves) comes before the normal sequence
      const seq = s.enraged ? def.enragedSequence : def.sequence;
      const next: BossAttackId | undefined = s.callPending && def.enrageCall ? def.enrageCall : seq[s.attackIdx % seq.length];
      if (next) {
        if (s.callPending) s.callPending = false;
        else s.attackIdx++;
        s.attack = next;
        s.phase = 'windup';
        s.t = 0;
        s.repeat = 0;
        return { state: s, out: { ...QUIET, windupStarted: next, telegraph: { attack: next, progress: 0 } } };
      }
    }
    return { state: s, out: { ...QUIET, walking: def.speed > 0 } };
  }

  const attack = s.attack;
  if (!attack) {
    s.phase = 'idle';
    s.t = 0;
    return { state: s, out: QUIET };
  }
  const a = attackDef(def, attack, s.enraged);

  if (s.phase === 'windup') {
    if (s.t < a.windup) return { state: s, out: { ...QUIET, telegraph: { attack, progress: s.t / a.windup } } };
    s.phase = 'act';
    s.t = 0;
    s.repeat = 1;
    return { state: s, out: { ...QUIET, actions: [{ attack, n: 0, enraged: s.enraged }] } };
  }

  if (s.phase === 'act') {
    if (s.repeat < a.repeats && s.t >= a.gap * s.repeat) {
      const n = s.repeat++;
      return { state: s, out: { ...QUIET, actions: [{ attack, n, enraged: s.enraged }] } };
    }
    if (s.repeat >= a.repeats && s.t >= (a.hold ?? 0)) {
      s.phase = 'recover';
      s.t = 0;
    }
    return { state: s, out: QUIET };
  }

  // recover: stiff, the player's chance
  if (s.t >= a.recover) {
    if (a.next) {
      s.attack = a.next;
      s.phase = 'windup';
      s.t = 0;
      s.repeat = 0;
      return { state: s, out: { ...QUIET, windupStarted: a.next, telegraph: { attack: a.next, progress: 0 } } };
    }
    s.phase = 'idle';
    s.t = 0;
    s.attack = null;
  }
  return { state: s, out: QUIET };
}
