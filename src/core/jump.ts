import type { Vec2 } from './types';

export type JumpParams = {
  airTime: number;
  height: number;
  buffer: number;
  landLock: number;
  coyote: number;
  fallTime: number;
  assistMax: number; // a jump may stretch up to this factor to clear a pit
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
  isPit?: (at: Vec2) => boolean; // lets a jump stretch to clear a pit (omit = no assist)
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

const ASSIST_STEP = 0.05;

/**
 * Jump assist: when a normal jump would land in a pit, stretch it a little (up to `assistMax`) so the
 * far edge is cleared. The player still chooses when and where to jump; this only forgives the take-off spot.
 */
function assistFactor(input: JumpInput, p: JumpParams): number {
  const dir = input.moveDir;
  if (!dir || !input.isPit) return 1;
  const reach = input.speed * p.airTime;
  const landing = (k: number): Vec2 => ({ x: input.feet.x + dir.x * reach * k, y: input.feet.y + dir.y * reach * k });
  if (!input.isPit(landing(1))) return 1;
  for (let k = 1 + ASSIST_STEP; k <= p.assistMax + 1e-9; k += ASSIST_STEP) if (!input.isPit(landing(k))) return k;
  return 1; // too wide to clear: no assist
}

function startAir(s: JumpState, input: JumpInput, p: JumpParams): void {
  s.mode = 'air';
  s.t = 0;
  s.buffer = 0;
  s.pitTime = 0;
  const k = assistFactor(input, p);
  s.velocity = input.moveDir ? { x: input.moveDir.x * input.speed * k, y: input.moveDir.y * input.speed * k } : { x: 0, y: 0 };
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
      startAir(s, input, p);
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
          startAir(s, input, p); // a press just before landing jumps again at once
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
