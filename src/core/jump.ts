import type { Vec2 } from './types';

export type JumpParams = {
  airTime: number;
  height: number;
  buffer: number;
  landLock: number;
  coyote: number;
  fallTime: number;
};

export type JumpState = {
  mode: 'ground' | 'air' | 'fall';
  t: number; // time in the current air/fall phase
  velocity: Vec2; // fixed horizontal velocity while in the air
  buffer: number; // remaining jump-buffer time
  landLock: number;
  pitTime: number; // time spent grounded over a pit
  lastSafe: Vec2 | null;
  z: number; // visual height
};

export type JumpInput = {
  jumpPressed: boolean;
  moveDir: Vec2 | null; // unit vector of the direction to jump toward; null = jump on the spot
  speed: number;
  feet: Vec2;
  overPit: boolean;
  safe: boolean; // standing on solid floor away from pit edges: a place to return to
};

export type JumpEvent = 'jumped' | 'landed' | 'fell' | 'respawned';

export type JumpOutput = {
  state: JumpState;
  events: JumpEvent[];
  respawnAt: Vec2 | null;
  fixedVelocity: Vec2 | null; // set while in the air: the player cannot steer
  canMove: boolean;
};

export function initialJump(): JumpState {
  return { mode: 'ground', t: 0, velocity: { x: 0, y: 0 }, buffer: 0, landLock: 0, pitTime: 0, lastSafe: null, z: 0 };
}

function startAir(s: JumpState, input: JumpInput): void {
  s.mode = 'air';
  s.t = 0;
  s.buffer = 0;
  s.pitTime = 0;
  s.velocity = input.moveDir ? { x: input.moveDir.x * input.speed, y: input.moveDir.y * input.speed } : { x: 0, y: 0 };
}

/** One frame of jump / pit / fall logic. Pure: takes the state, returns the next one. */
export function stepJump(prev: JumpState, input: JumpInput, dt: number, p: JumpParams): JumpOutput {
  const s: JumpState = { ...prev };
  const events: JumpEvent[] = [];
  let respawnAt: Vec2 | null = null;

  s.buffer = input.jumpPressed ? p.buffer : Math.max(0, s.buffer - dt);

  if (s.mode === 'ground') {
    s.landLock = Math.max(0, s.landLock - dt);
    if (input.overPit) s.pitTime += dt;
    else {
      s.pitTime = 0;
      if (input.safe) s.lastSafe = { ...input.feet };
    }
    if (s.buffer > 0 && s.landLock <= 0) {
      startAir(s, input);
      events.push('jumped');
    } else if (input.overPit && s.pitTime >= p.coyote) {
      s.mode = 'fall';
      s.t = 0;
      events.push('fell');
    }
  } else if (s.mode === 'air') {
    s.t += dt;
    if (s.t >= p.airTime) {
      s.z = 0;
      if (input.overPit) {
        s.mode = 'fall';
        s.t = 0;
        events.push('fell');
      } else {
        events.push('landed');
        if (s.buffer > 0) {
          startAir(s, input); // a press just before landing jumps again at once
          events.push('jumped');
        } else {
          s.mode = 'ground';
          s.landLock = p.landLock;
        }
      }
    }
  } else {
    s.t += dt;
    if (s.t >= p.fallTime) {
      respawnAt = s.lastSafe ?? input.feet;
      s.mode = 'ground';
      s.t = 0;
      s.pitTime = 0;
      s.landLock = 0;
      events.push('respawned');
    }
  }

  if (s.mode === 'air') {
    const progress = Math.min(1, s.t / p.airTime);
    s.z = 4 * p.height * progress * (1 - progress);
  } else s.z = 0;

  return {
    state: s,
    events,
    respawnAt,
    fixedVelocity: s.mode === 'air' ? s.velocity : s.mode === 'fall' ? { x: 0, y: 0 } : null,
    canMove: s.mode === 'ground',
  };
}
