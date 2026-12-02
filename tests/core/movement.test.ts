import { describe, expect, it } from 'vitest';
import { initialCamera, playerMaxY, stepCamera, type CameraParams } from '../../src/core/camera-limit';
import { dirToVector, stepVelocity } from '../../src/core/movement';

describe('dirToVector', () => {
  it('gives unit vectors, exact on the axes', () => {
    expect(dirToVector(0)).toEqual({ x: 0, y: -1 });
    expect(dirToVector(2)).toEqual({ x: 1, y: 0 });
    const d = dirToVector(1);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });
});

describe('stepVelocity', () => {
  it('reaches full speed in the acceleration time and stops in the deceleration time', () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 3; i++) v = stepVelocity(v, 0, 120, 0.05, 0.04, 1 / 60); // 3 frames = 0.05s
    expect(v.y).toBeCloseTo(-120);
    for (let i = 0; i < 3; i++) v = stepVelocity(v, null, 120, 0.05, 0.04, 1 / 60);
    expect(v).toEqual({ x: 0, y: 0 });
  });
  it('does not depend on frame rate', () => {
    const run = (dt: number) => {
      let v = { x: 0, y: 0 };
      for (let t = 0; t < 0.025; t += dt) v = stepVelocity(v, 2, 100, 0.05, 0.04, dt);
      return v.x;
    };
    expect(run(1 / 30)).toBeGreaterThan(0);
    expect(run(1 / 120)).toBeCloseTo(50, 0);
  });
});

const p: CameraParams = { viewHeight: 640, worldHeight: 1280, playerScreenRatio: 0.6, followRate: 12, maxBackScreens: 1 };

describe('camera', () => {
  it('starts with the player at 60% of the screen, clamped to the world', () => {
    expect(initialCamera(1200, p).y).toBe(640); // would be 816 -> clamped to worldHeight - viewHeight
    expect(initialCamera(100, p).y).toBe(0);
  });

  it('follows the player upward and keeps the furthest point', () => {
    let cam = initialCamera(1200, p);
    for (let i = 0; i < 300; i++) cam = stepCamera(cam, 700, 1 / 60, p);
    expect(cam.y).toBeCloseTo(700 - 384, 0);
    expect(cam.bestY).toBeCloseTo(cam.y, 0);
  });

  it('never scrolls back more than one screen from the furthest point', () => {
    let cam = initialCamera(300, p);
    for (let i = 0; i < 300; i++) cam = stepCamera(cam, 300, 1 / 60, p); // furthest = 0 (world top)
    for (let i = 0; i < 600; i++) cam = stepCamera(cam, 1270, 1 / 60, p); // player runs back down
    expect(cam.y).toBeLessThanOrEqual(cam.bestY + 640 + 1e-6);
  });

  it('blocks the player at the bottom edge of the screen', () => {
    expect(playerMaxY({ y: 100, bestY: 100 }, p, 16)).toBe(724);
  });
});
