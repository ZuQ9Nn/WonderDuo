import { describe, expect, it } from 'vitest';
import { initialPose, LOOK_BASE, POSE_FRAME, stepPose, type PoseInput } from '../../src/core/pose';

const idle: PoseInput = { pull: null, slashDir: null, volley: false, moving: false, facing: { x: 1, y: 0 } };

describe('attack pose', () => {
  it('shows the pull level while pulling, flipped toward the aim', () => {
    const out = stepPose(initialPose(), { ...idle, pull: { dir: { x: -1, y: 0 }, level: 2 } }, 0.016);
    expect(out.frame).toBe(LOOK_BASE.side + POSE_FRAME.pull + 2);
    expect(out.flip).toBe(true);
    expect(out.focus).toBe(2);
  });
  it('plays the release then the recovery after a slash, then returns to normal', () => {
    let s = stepPose(initialPose(), { ...idle, slashDir: { x: 1, y: 0 } }, 0.016);
    expect(s.frame).toBe(LOOK_BASE.side + POSE_FRAME.release);
    s = stepPose(s.state, idle, 0.15);
    expect(s.frame).toBe(LOOK_BASE.side + POSE_FRAME.recover);
    s = stepPose(s.state, idle, 0.2);
    expect(s.frame).toBeNull();
  });
  it('swings on a volley only while standing still', () => {
    expect(stepPose(initialPose(), { ...idle, volley: true }, 0.016).frame).toBe(LOOK_BASE.side + POSE_FRAME.windup);
    expect(stepPose(initialPose(), { ...idle, volley: true, moving: true }, 0.016).frame).toBeNull();
  });
  it('keeps the side on a vertical aim', () => {
    const left = stepPose(initialPose(), { ...idle, pull: { dir: { x: -1, y: 0 }, level: 1 } }, 0.016);
    const up = stepPose(left.state, { ...idle, pull: { dir: { x: 0, y: -1 }, level: 1 } }, 0.016);
    expect(up.flip).toBe(true);
  });

  it('faces the way it shoots: down = front rows, up = back rows', () => {
    expect(stepPose(initialPose(), { ...idle, pull: { dir: { x: 0, y: 1 }, level: 1 } }, 0.016).frame).toBe(LOOK_BASE.down + POSE_FRAME.pull + 1);
    expect(stepPose(initialPose(), { ...idle, pull: { dir: { x: 0.1, y: -1 }, level: 3 } }, 0.016).frame).toBe(LOOK_BASE.up + POSE_FRAME.pull + 3);
  });
});
