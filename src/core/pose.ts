import type { Vec2 } from './types';

// Attack poses of the human form (the extra frames after the 12 walk frames of hero_* sheets):
// Per look, 8 frames: ready, wind-up, swing, recover, pull level 1-3, release. Side starts at 12 (after the walk
// frames); down and up follow (art for them may not exist yet: the view then keeps the walk art).
export type Look = 'down' | 'up' | 'side';
export const LOOK_BASE: Record<Look, number> = { side: 12, down: 20, up: 28 };
export const POSE_FRAME = { windup: 1, swing: 2, recover: 3, pull: 3, release: 7 } as const; // pull level n = 3 + n

type Step = { frame: number; time: number };
const RELEASE: readonly Step[] = [{ frame: POSE_FRAME.release, time: 0.14 }, { frame: POSE_FRAME.recover, time: 0.12 }];
const SWING: readonly Step[] = [{ frame: POSE_FRAME.windup, time: 0.06 }, { frame: POSE_FRAME.swing, time: 0.08 }, { frame: POSE_FRAME.recover, time: 0.06 }];

export type PoseState = { seq: readonly Step[] | null; t: number; flip: boolean; look: Look };
export const initialPose = (): PoseState => ({ seq: null, t: 0, flip: false, look: 'side' });

export type PoseInput = {
  pull: { dir: Vec2; level: number } | null; // a pull being held
  slashDir: Vec2 | null; // a slash was fired this frame
  volley: boolean; // the auto beam fired this frame
  moving: boolean;
  facing: Vec2;
};
export type PoseOut = { state: PoseState; frame: number | null; flip: boolean; focus: 0 | 1 | 2 | 3 };

/** The hero faces the way it shoots: up = back view, down = front view. */
const lookFor = (dir: Vec2): Look => (Math.abs(dir.x) >= Math.abs(dir.y) ? 'side' : dir.y > 0 ? 'down' : 'up');

/** Side art faces right: flip when aiming left; a mostly vertical aim keeps the last side. */
const flipFor = (dir: Vec2, prev: boolean): boolean => (Math.abs(dir.x) < 0.25 ? prev : dir.x < 0);

/** Which attack frame the hero shows (null = the normal walk/stand art) and how many focus-line levels glow. */
export function stepPose(prev: PoseState, input: PoseInput, dt: number): PoseOut {
  const level = Math.min(3, Math.max(0, input.pull?.level ?? 0));
  if (input.pull && level > 0) {
    const flip = flipFor(input.pull.dir, prev.flip);
    const look = lookFor(input.pull.dir);
    return { state: { seq: null, t: 0, flip, look }, frame: LOOK_BASE[look] + POSE_FRAME.pull + level, flip, focus: level as 1 | 2 | 3 };
  }
  let { seq, t, flip, look } = prev;
  if (input.slashDir) {
    flip = flipFor(input.slashDir, flip);
    look = lookFor(input.slashDir);
    seq = RELEASE;
    t = 0;
  } else if (input.volley && !input.moving && seq !== RELEASE) {
    flip = flipFor(input.facing, flip);
    look = lookFor(input.facing);
    seq = SWING;
    t = 0;
  } else if (seq) {
    t += dt;
  }
  if (input.moving && seq === SWING) seq = null; // walking cancels the small swing
  let frame: number | null = null;
  if (seq) {
    let left = t;
    for (const s of seq) {
      if (left < s.time) {
        frame = LOOK_BASE[look] + s.frame;
        break;
      }
      left -= s.time;
    }
    if (frame === null) seq = null;
  }
  return { state: { seq, t, flip, look }, frame, flip, focus: 0 };
}
