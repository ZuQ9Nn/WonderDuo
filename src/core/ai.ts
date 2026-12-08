import { BALANCE } from '../data/balance';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { normalize } from './combat';
import type { Vec2 } from './types';

/** Every grunt is a pure function of (state, input) -> (state, output); Phaser objects are never touched here. */
export type AiState = { phase: string; t: number; dir: Vec2; clock: number; seed: number };
export type AiInput = { self: Vec2; target: Vec2; dt: number; contact: boolean };
export type AiOutput = {
  velocity: Vec2;
  telegraph: boolean; // red blink (GAME_FEEL 4.1)
  squish: number; // 0..1 flatten amount for the slime's pre-hop shrink
  fire: Vec2 | null; // unit direction of a stone to throw this frame
  guard: Vec2 | null; // the orc's shield: unit direction it covers, null = lowered / no shield
  warn: Area | null; // ground that is about to be struck
  slam: Area | null; // struck this frame
  intangible: boolean; // cannot be hit and does not hurt (a faded ghost, a zombie still lying)
  stone: boolean; // the gargoyle as a statue
  drop: boolean; // leaves a poison puddle here this frame
};
export type Area = { at: Vec2; radius: number };

const ZERO: Vec2 = { x: 0, y: 0 };
const A = BALANCE.enemyAi;

export function initialAi(kind: EnemyId, seed: number): AiState {
  // Spread timers by seed so a group does not act in lockstep
  const offset = (seed * 0.37) % 1;
  const base: AiState = { phase: 'move', t: 0, dir: ZERO, clock: offset * 6, seed };
  if (kind === 'slime' || kind === 'redSlime' || kind === 'miniSlime' || kind === 'poisonSlime' || kind === 'mechaSlime') return { ...base, phase: 'wait', t: offset * A.slime.wait };
  if (kind === 'kobold' || kind === 'archer' || kind === 'pumpkin' || kind === 'drone' || kind === 'trooper') return { ...base, t: offset * A[kind].moveTime };
  if (kind === 'wolf' || kind === 'blackWolf' || kind === 'crow' || kind === 'mechaWolf') return { ...base, phase: 'stalk' };
  if (kind === 'orc' || kind === 'armor') return { ...base, phase: 'guard', t: offset };
  if (kind === 'gargoyle') return { ...base, phase: 'stone', t: A.gargoyle.rest };
  if (kind === 'risen' || kind === 'clerkRisen') return { ...base, phase: 'down' };
  if (kind === 'ghost') return { ...base, phase: 'shown', t: offset };
  return base;
}

function toward(from: Vec2, to: Vec2): Vec2 {
  return normalize({ x: to.x - from.x, y: to.y - from.y });
}

function scale(v: Vec2, k: number): Vec2 {
  return { x: v.x * k, y: v.y * k };
}

function out(partial: Partial<AiOutput>): AiOutput {
  return { velocity: ZERO, telegraph: false, squish: 0, fire: null, guard: null, warn: null, slam: null, intangible: false, stone: false, drop: false, ...partial };
}

/** Turns the unit vector `from` toward `to` by at most `max` radians. */
function turn(from: Vec2, to: Vec2, max: number): Vec2 {
  const diff = Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y);
  const a = Math.atan2(from.y, from.x) + Math.max(-max, Math.min(max, diff));
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** A beam travelling along `beamDir` is stopped when it comes at the shield from the front. */
export function shieldBlocks(guard: Vec2, beamDir: Vec2): boolean {
  return guard.x * beamDir.x + guard.y * beamDir.y <= -A.orc.blockCos;
}

export function stepAi(kind: EnemyId, prev: AiState, input: AiInput): { state: AiState; out: AiOutput } {
  const s: AiState = { ...prev, t: prev.t + input.dt, clock: prev.clock + input.dt };
  const speed = ENEMIES[kind].speed;
  const { self, target } = input;

  switch (kind) {
    case 'slime':
    case 'redSlime':
    case 'miniSlime':
    case 'poisonSlime':
    case 'mechaSlime': {
      const p = A.slime;
      let landed = false;
      if (s.phase === 'wait' && s.t >= p.wait) {
        s.phase = 'shrink';
        s.t = 0;
      } else if (s.phase === 'shrink' && s.t >= p.shrink) {
        s.phase = 'hop';
        s.t = 0;
        s.dir = toward(self, target); // aimed when the hop starts
      } else if (s.phase === 'hop' && s.t >= p.hop) {
        s.phase = 'wait';
        s.t = 0;
        landed = true;
      }
      if (s.phase === 'hop') return { state: s, out: out({ velocity: scale(s.dir, speed) }) };
      return { state: s, out: out({ squish: s.phase === 'shrink' ? 0.4 : 0, drop: landed && kind === 'poisonSlime', fire: landed && kind === 'mechaSlime' ? toward(self, target) : null }) };
    }

    case 'goblin':
    case 'skeleton':
    case 'zombie':
    case 'clerk':
    case 'spiderling': // small and quick: plain chase
      return { state: s, out: out({ velocity: scale(toward(self, target), speed) }) };

    case 'gargoyle': {
      const p = A.gargoyle;
      if (s.phase === 'stone') {
        if (s.t < p.rest || Math.hypot(target.x - self.x, target.y - self.y) > p.wakeRange) return { state: s, out: out({ intangible: true, stone: true }) };
        s.phase = 'wake';
        s.t = 0;
      }
      if (s.phase === 'wake') {
        if (s.t < p.wake) return { state: s, out: out({ telegraph: true }) };
        s.phase = 'awake';
        s.t = 0;
      }
      if (s.t >= p.awake) {
        s.phase = 'stone';
        s.t = 0;
        return { state: s, out: out({ intangible: true, stone: true }) };
      }
      return { state: s, out: out({ velocity: scale(toward(self, target), speed) }) };
    }

    case 'clerkRisen':
    case 'risen':
      if (s.phase === 'down') {
        if (s.t < A.risen.down) return { state: s, out: out({ intangible: true, squish: 0.6, telegraph: s.t >= A.risen.down - A.risen.blink }) };
        s.phase = 'move';
      }
      return { state: s, out: out({ velocity: scale(toward(self, target), speed) }) };

    case 'ghost': {
      const p = A.ghost;
      if (s.t >= (s.phase === 'shown' ? p.shown : p.hidden)) {
        s.phase = s.phase === 'shown' ? 'hidden' : 'shown';
        s.t = 0;
      }
      const hidden = s.phase === 'hidden';
      return { state: s, out: out({ velocity: scale(toward(self, target), speed * (hidden ? p.hiddenSpeedFactor : 1)), intangible: hidden }) };
    }

    case 'kobold':
    case 'pumpkin':
    case 'archer':
    case 'drone':
    case 'trooper': {
      const p = A[kind];
      if (s.phase === 'move' && s.t >= p.moveTime) {
        s.phase = 'windup';
        s.t = 0;
      }
      if (s.phase === 'windup') {
        if (s.t < p.windup) return { state: s, out: out({ telegraph: true }) };
        s.phase = 'move';
        s.t = 0;
        return { state: s, out: out({ fire: toward(self, target) }) }; // aim fixed at the end of the windup
      }
      const dist = Math.hypot(target.x - self.x, target.y - self.y);
      const dir = toward(self, target);
      if (dist < p.keepMin) return { state: s, out: out({ velocity: scale(dir, -speed) }) };
      if (dist > p.keepMax) return { state: s, out: out({ velocity: scale(dir, speed) }) };
      return { state: s, out: out({}) };
    }

    case 'bee':
    case 'bat': {
      const p = A[kind];
      const dir = toward(self, target);
      const sway = Math.sin(s.clock * p.swayHz + s.seed) * p.swaySpeed;
      return { state: s, out: out({ velocity: { x: dir.x * speed - dir.y * sway, y: dir.y * speed + dir.x * sway } }) };
    }

    case 'orc':
    case 'armor': {
      const p = A.orc;
      const want = toward(self, target);
      if (s.phase === 'open') {
        if (s.t < p.openTime) return { state: s, out: out({}) };
        s.phase = 'guard';
        s.t = 0;
        s.dir = want;
      } else if (s.t >= p.guardTime) {
        s.phase = 'open';
        s.t = 0;
        return { state: s, out: out({}) };
      }
      s.dir = turn(s.dir.x || s.dir.y ? s.dir : want, want, p.turnRate * input.dt);
      return { state: s, out: out({ velocity: scale(want, speed), guard: s.dir }) };
    }

    case 'ogre':
    case 'stitched':
    case 'mechaOgre': {
      const p = A[kind];
      const area: Area = { at: s.dir, radius: p.radius }; // while winding up, `dir` holds the target spot
      if (s.phase === 'windup') {
        if (s.t < p.windup) return { state: s, out: out({ telegraph: true, warn: area }) };
        s.phase = 'recover';
        s.t = 0;
        return { state: s, out: out({ slam: area }) };
      }
      if (s.phase === 'recover') {
        if (s.t < p.recover) return { state: s, out: out({}) };
        s.phase = 'move';
        s.t = 0;
      }
      const dir = toward(self, target);
      if (Math.hypot(target.x - self.x, target.y - self.y) <= p.range) {
        s.phase = 'windup';
        s.t = 0;
        s.dir = { x: self.x + dir.x * p.reach, y: self.y + dir.y * p.reach }; // fixed now, so it can be dodged
        return { state: s, out: out({ telegraph: true, warn: { at: s.dir, radius: p.radius } }) };
      }
      return { state: s, out: out({ velocity: scale(dir, speed) }) };
    }

    case 'wolf':
    case 'blackWolf':
    case 'crow':
    case 'mechaWolf': {
      const p = A[kind];
      const dist = Math.hypot(target.x - self.x, target.y - self.y);
      if (s.phase === 'stalk') {
        if (dist <= p.chargeRange) {
          s.phase = 'telegraph';
          s.t = 0;
        } else {
          // The black wolf runs for a spot beside the player, left or right by its seed
          const d = toward(self, target);
          const side = kind === 'blackWolf' || kind === 'mechaWolf' ? (s.seed % 2 ? A.flank : -A.flank) : 0;
          return { state: s, out: out({ velocity: scale(toward(self, { x: target.x - d.y * side, y: target.y + d.x * side }), p.stalkSpeed) }) };
        }
      }
      if (s.phase === 'telegraph') {
        if (s.t < p.windup) return { state: s, out: out({ telegraph: true }) };
        s.phase = 'charge';
        s.t = 0;
        s.dir = toward(self, target); // direction decided at the end of the telegraph
      }
      if (s.phase === 'charge') {
        if (input.contact || s.t >= p.chargeTime) {
          s.phase = 'retreat';
          s.t = 0;
        } else return { state: s, out: out({ velocity: scale(s.dir, speed) }) };
      }
      // retreat
      if (s.t >= p.retreatTime) {
        s.phase = 'stalk';
        s.t = 0;
        return { state: s, out: out({}) };
      }
      return { state: s, out: out({ velocity: scale(toward(self, target), -p.retreatSpeed) }) };
    }
  }
}
