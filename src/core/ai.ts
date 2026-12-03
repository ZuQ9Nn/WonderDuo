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
};

const ZERO: Vec2 = { x: 0, y: 0 };
const A = BALANCE.enemyAi;

export function initialAi(kind: EnemyId, seed: number): AiState {
  // Spread timers by seed so a group does not act in lockstep
  const offset = (seed * 0.37) % 1;
  const base: AiState = { phase: 'move', t: 0, dir: ZERO, clock: offset * 6, seed };
  if (kind === 'slime') return { ...base, phase: 'wait', t: offset * A.slime.wait };
  if (kind === 'kobold') return { ...base, t: offset * A.kobold.moveTime };
  if (kind === 'wolf') return { ...base, phase: 'stalk' };
  return base;
}

function toward(from: Vec2, to: Vec2): Vec2 {
  return normalize({ x: to.x - from.x, y: to.y - from.y });
}

function scale(v: Vec2, k: number): Vec2 {
  return { x: v.x * k, y: v.y * k };
}

function out(partial: Partial<AiOutput>): AiOutput {
  return { velocity: ZERO, telegraph: false, squish: 0, fire: null, ...partial };
}

export function stepAi(kind: EnemyId, prev: AiState, input: AiInput): { state: AiState; out: AiOutput } {
  const s: AiState = { ...prev, t: prev.t + input.dt, clock: prev.clock + input.dt };
  const speed = ENEMIES[kind].speed;
  const { self, target } = input;

  switch (kind) {
    case 'slime': {
      const p = A.slime;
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
      }
      if (s.phase === 'hop') return { state: s, out: out({ velocity: scale(s.dir, speed) }) };
      return { state: s, out: out({ squish: s.phase === 'shrink' ? 0.4 : 0 }) };
    }

    case 'goblin':
    case 'spiderling': // small and quick: plain chase
      return { state: s, out: out({ velocity: scale(toward(self, target), speed) }) };

    case 'kobold': {
      const p = A.kobold;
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

    case 'bee': {
      const p = A.bee;
      const dir = toward(self, target);
      const sway = Math.sin(s.clock * p.swayHz + s.seed) * p.swaySpeed;
      return { state: s, out: out({ velocity: { x: dir.x * speed - dir.y * sway, y: dir.y * speed + dir.x * sway } }) };
    }

    case 'wolf': {
      const p = A.wolf;
      const dist = Math.hypot(target.x - self.x, target.y - self.y);
      if (s.phase === 'stalk') {
        if (dist <= p.chargeRange) {
          s.phase = 'telegraph';
          s.t = 0;
        } else return { state: s, out: out({ velocity: scale(toward(self, target), p.stalkSpeed) }) };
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
