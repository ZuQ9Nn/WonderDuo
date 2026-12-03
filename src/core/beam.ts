import { normalize, turnToward } from './combat';
import type { Vec2 } from './types';

export type BeamState = { pos: Vec2; dir: Vec2; travelled: number; targetId: number | null };
export type BeamParams = { speed: number; range: number; turnRate: number };

export function newBeam(pos: Vec2, facing: Vec2, targetId: number | null): BeamState {
  return { pos: { ...pos }, dir: normalize(facing), travelled: 0, targetId };
}

/** One frame: steer toward the live target (if any), then advance. `expired` when the range is used up. */
export function stepBeam(b: BeamState, targetPos: Vec2 | null, dt: number, p: BeamParams): { state: BeamState; expired: boolean } {
  let dir = b.dir;
  if (targetPos) dir = turnToward(dir, { x: targetPos.x - b.pos.x, y: targetPos.y - b.pos.y }, p.turnRate * dt);
  const step = p.speed * dt;
  const state: BeamState = {
    pos: { x: b.pos.x + dir.x * step, y: b.pos.y + dir.y * step },
    dir,
    travelled: b.travelled + step,
    targetId: b.targetId,
  };
  return { state, expired: state.travelled >= p.range };
}
