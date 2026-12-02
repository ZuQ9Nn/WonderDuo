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
  hud: { height: 40 },
} as const;
