// Numbers from docs/GAME_FEEL.md. Keep names in sync with that document.
export const TILE = 16;

export const BALANCE = {
  player: {
    baseSpeed: 120, // px/s, female (reference = 1.0)
    maleSpeedFactor: 0.85,
    accelTime: 0.05, // s to reach full speed
    decelTime: 0.04, // s to stop
    bodyWidth: 12,
    bodyHeight: 10,
    spriteWidth: 24,
    spriteHeight: 32,
  },
  stick: {
    deadZone: 8, // px (screen space)
    maxTilt: 40, // px, for the knob display only
  },
  camera: {
    playerScreenRatio: 0.6, // player sits at 60% of the screen height
    followRate: 12, // 1/s, exponential smoothing (~0.15 lag)
    maxBackScreens: 1, // can scroll back one screen from the furthest point
  },
  jump: {
    airTime: 0.6, // s
    height: 24, // px, visual only
    buffer: 0.1, // s: a press this early before landing jumps on landing
    landLock: 0.1, // s after landing before a new press can jump
    coyote: 0.08, // s over a pit before falling
    fallTime: 0.5, // s of the fall animation
    respawnInvincible: 1.5, // s
  },
  flick: {
    maxDuration: 0.2, // s
    minUp: 30, // px (screen space)
    minSpeed: 0.5, // px/ms
    // |dx| <= dy means within 45 degrees of straight up
  },
  health: {
    startHalfHearts: 10, // 5 hearts, counted in halves
    fallDamage: 1, // half a heart
    hitInvincible: 0.8, // s
  },
  hud: { height: 40 },
} as const;
