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
    assistMax: 1.3, // a jump stretches up to this factor to clear a pit
  },
  flick: {
    maxDuration: 0.2, // s
    minUp: 30, // px (screen space)
    minSpeed: 0.5, // px/ms
    // |dx| <= dy means within 45 degrees of straight up
  },
  doubleTap: {
    maxTapTime: 0.25, // s: a press shorter than this counts as a tap
    maxTapMove: 12, // px (screen space): moving more makes it a drag, not a tap
    window: 0.3, // s between the first release and the second press
    maxDistance: 48, // px between the two taps
  },
  health: {
    startHalfHearts: 10, // 5 hearts, counted in halves
    fallDamage: 1, // half a heart
    hitInvincible: 0.8, // s
  },
  beam: {
    interval: 0.25, // s (4 shots per second)
    range: 320, // px
    speed: 480, // px/s
    turnRate: (120 * Math.PI) / 180, // rad/s toward the locked target
    aimHalfAngle: (22.5 * Math.PI) / 180,
    maxActive: 40,
    damage: { tiger: 10, dragon: 13 }, // tier 1
    radius: { tiger: 3, dragon: 4 }, // hit circle, px
  },
  enemy: {
    maxActive: 20,
    hitFlash: 0.06, // s
    knockback: 2, // px
    playerRadius: 6, // contact circle of the player's feet
    spawnAhead: 64, // px above the screen top where an enemy appears
    despawnScreens: 2, // enemies this many screens below the top edge vanish
    contactShove: 6, // px the player is pushed when hit
  },
  enemyAi: {
    slime: { wait: 0.25, shrink: 0.15, hop: 0.4 },
    kobold: { moveTime: 2.2, windup: 0.4, keepMin: 120, keepMax: 160, stoneSpeed: 120, stoneRadius: 3, maxStones: 60 },
    bee: { swayHz: 5, swaySpeed: 45 },
    wolf: { stalkSpeed: 60, chargeRange: 150, windup: 0.4, chargeTime: 0.7, retreatTime: 0.6, retreatSpeed: 90 },
  },
  pickup: {
    coinLife: 8, // s
    coinBlinkFrom: 6, // s: the last 2 seconds blink
    magnetRadius: 28,
    magnetSpeed: 240,
    heartDrop: 0.05,
    crystalDrop: 0.03,
    heal: 1, // half-hearts
    pickRadius: 8,
  },
  hud: { height: 40 },
} as const;
