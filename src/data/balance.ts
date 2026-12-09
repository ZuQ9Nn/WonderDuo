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
  crumble: { delay: 0.6, gone: 3 }, // s: stepped on -> falls away -> comes back (stage 2)
  spikes: { down: 1.6, warn: 0.6, up: 0.8, damage: 1 }, // s of each phase (stage 3)
  lasers: { down: 2.0, warn: 0.7, up: 1.2, damage: 2, stagger: 0.9, thickness: 5 }, // stage 5; jumping does not clear them
  // Depth under the ledges (docs/tech/R9-parallax.md): how fast each layer follows the camera (1 = with the ground)
  parallax: {
    far: 0.35, // the land far below
    clouds: 0.6, // clouds between the ledges and the land
    cloudDrift: 4, // px/s sideways (wind)
    cloudAlpha: 0.85,
  },
  // Pull-and-release slash (docs/tech/R8-pull-slash.md). Screen px (360x640).
  pull: {
    startRadius: 40, // a press this close to the player's centre starts a pull (not the stick)
    levels: [16, 48, 80], // pull length where levels 1 / 2 / 3 start; shorter than 16 = cancelled
    power: [1, 1.25, 1.5], // x the weapon tier's slash width and damage, per level
    keyLevelTime: [0.3, 0.6], // s the J key is held for levels 2 / 3
    slowScale: 0.5, // game time while pulling, when settings.slowAim is on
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
    archer: { moveTime: 2.4, windup: 0.5, keepMin: 100, keepMax: 150 },
    blackWolf: { stalkSpeed: 85, chargeRange: 110, windup: 0.4, chargeTime: 0.6, retreatTime: 0.7, retreatSpeed: 100 },
    flank: 70, // px to the side of the player the black wolf runs for
    orc: { guardTime: 2.2, openTime: 1.2, turnRate: (90 * Math.PI) / 180, blockCos: 0.5 }, // blocks beams within +-60 degrees
    ogre: { range: 40, windup: 1, recover: 1.2, reach: 24, radius: 28 },
    risen: { down: 1.5, blink: 0.6 }, // s a zombie lies before it gets up; it blinks red for the last `blink` s
    bat: { swayHz: 7, swaySpeed: 70 },
    ghost: { shown: 2.4, hidden: 1.4, hiddenSpeedFactor: 1.4 },
    pumpkin: { moveTime: 2.8, windup: 0.6, keepMin: 90, keepMax: 140 },
    crow: { stalkSpeed: 75, chargeRange: 130, windup: 0.5, chargeTime: 0.6, retreatTime: 0.8, retreatSpeed: 90 },
    gargoyle: { wakeRange: 130, wake: 0.4, awake: 3.5, rest: 1.8 }, // stone (cannot be hurt) until the player comes near
    stitched: { range: 44, windup: 0.8, recover: 1.1, reach: 26, radius: 30 },
    mechaWolf: { stalkSpeed: 95, chargeRange: 120, windup: 0.4, chargeTime: 0.6, retreatTime: 0.6, retreatSpeed: 110 },
    mechaOgre: { range: 48, windup: 0.8, recover: 1.0, reach: 28, radius: 32 },
    drone: { moveTime: 2.0, windup: 0.5, keepMin: 80, keepMax: 130 },
    trooper: { moveTime: 2.6, windup: 0.6, keepMin: 110, keepMax: 160 },
    spreadStep: 0.35, // rad between the shots of a spread
  },
  poison: { radius: 9, life: 4, slow: 0.3 }, // the poison slime's puddles
  // Runaway cars on '-' roads: quiet -> the road blinks -> a car crosses. A jump clears it
  cars: { idle: 2.4, warn: 0.9, speed: 260, length: 40, damage: 2, stagger: 1.3 },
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
  weapon: {
    tierDamage: [10, 12, 14], // one straight beam per shot at every tier (female base; male x maleFactor)
    maleFactor: 1.15,
    pierceTier: 3, // from this tier beams and slashes pass through enemies
    maxTier: 3,
  },
  // The crescent "slash": pull from the player and release (docs/tech/R8-pull-slash.md). Per tier 1..3.
  slash: {
    width: { dragon: [16, 36, 48], tiger: [16, 16, 36] }, // px; a grunt is 14-20 px wide, the hero 24
    maxStock: [1, 2, 3],
    recharge: { dragon: [3, 2, 1.2], tiger: [2, 1.4, 0.9] }, // s per stock: the male hits wider, the female more often
    damageFactor: 2, // x one beam's damage
    hitRadius: 4, // hit circles along the arc, px
    sag: 0.25, // how far the tips trail behind the centre, as a fraction of the width
  },
  gauge: {
    specialMax: 100,
    perBeamHit: 2,
    perKill: 4,
    crystalsToTransform: 3,
    transformTime: 20, // s
    transformFreeze: 1.8, // s, time stops during the transformation cut-in
    blinkWarning: 3, // s: the form blinks before it ends
    maleSpeedFactor: 1.35,
    femaleDamageFactor: 1.5,
    femaleGaugeFactor: 1.3, // the tiger fills the special gauge faster: her line is more specials
  },
  special: {
    // GAME_FEEL 3.3. `invincible` = seconds the player cannot be hurt while the move plays
    ring: { damage: 40, radius: 96, time: 0.4, push: 48, invincible: 1 },
    spear: { damage: 60, speed: 480, range: 320, strikeDamage: 30, strikeRadius: 32, strikes: 3, strikeGap: 0.15, invincible: 1 },
    tsunami: { damage: 80, time: 0.8, invincible: 1 },
    fan: { damage: 25, count: 7, spread: (90 * Math.PI) / 180, speed: 480, invincible: 1 },
    clones: { time: 5, offset: 24, invincible: 1 },
    rain: { damage: 70, time: 0.6, invincible: 1 },
    breath: { tickDamage: 8, tick: 0.1, time: 2, halfAngle: (30 * Math.PI) / 180, length: 160, invincible: 2 },
    // The move always lasts `time` s: the fewer enemies, the longer each is clawed. Damage per enemy rises from
    // hitsAtMax x hitDamage (maxEnemies targets) to soloFactor x that (one target, e.g. a boss).
    claws: { time: 2, maxEnemies: 8, hitRate: 16, hitDamage: 15, soloFactor: 2, invincible: 2 },
  },
  shop: { weapon: 110, armor: 80, heal: 40, healHalves: 4, armorHalves: 2, rearm: 40 }, // GDD 5.5; rearm = px to walk away before the shop can open again
  boss: {
    arenaMarkerRow: 6, // the boss marker sits this many tiles below the arena's top edge
    lockMargin: 48, // px above the arena's bottom edge where the arena locks
    cameraRate: 6, // how fast the camera settles onto the arena
    clampMargin: 10,
    intro: 2, // s of invulnerability (GDD 7.2)
    contactDamage: 2, // a boss body or attack costs a full heart
    maxMinions: 6, // of one kind at a time
    charge: { fraction: 0.4, margin: 22, shake: { px: 4, time: 0.3 } }, // the last part of the telegraph is the dash
    hitFlash: 0.06,
    enrageFlash: 0.5,
    enrageHitStop: 0.08,
    deathShake: { px: 6, time: 0.8 },
    deathSlow: { scale: 0.3, time: 0.6 },
    explosions: { count: 5, gap: 0.18 },
    resultDelay: 1,
    // The floor boss's death (R16): grey with cracks, then it breaks into cols x rows cells that fly apart
    // shake = px while it dies; crumbleTime = s from the first piece (bottom) to the last (top); flyTime = s one piece falls
    shatter: { greyTime: 0.9, crumbleTime: 1.2, flyTime: 0.9, fadeTime: 0.5, cols: 4, rows: 4, minPixels: 8, drift: 18, gravity: 220, spin: 1.2, shake: 1.2 },
    leapShake: { px: 4, time: 0.3 },
    bullet: { ringSpeed: 70, aimedSpeed: 60, radius: 3 },
    thread: { speed: 140, range: 140, radius: 5, slowTime: 2, webLife: 5, webRadius: 10 },
    leap: { landRadius: 18, flightFraction: 0.35 },
    thorn: { radius: 12, activeTime: 0.3 },
    head: { time: 0.9, range: 150, radius: 7 }, // the knight's head: s each way, px
    quake: { speed: 120, range: 190, width: 7 }, // the giant's shock wave: px/s, px, half thickness
    thrownSpread: 0.6, // rad between two scythes
    fanStep: 0.24, // rad between the bullets of a fan
    scatter: { bats: 8, spread: 70, spin: 3.5, batRadius: 6, reformGlow: 0.9 }, // the count as bats
    dive: { aim: 0.65, dash: 0.45, radius: 20, damage: 3 }, // the giant bat's slam: s, px, half hearts
  },
  fx: {
    hurt: { hitStop: 0.05, shakePx: 3, shakeTime: 0.25, edgeFlash: 0.2 }, // GAME_FEEL 2.6
    specialHitStop: 0.03, // GAME_FEEL 3.3
    // GAME_FEEL 3.3: screen shake of each special move [px, seconds]
    specialShake: { ring: [2, 0.2], spear: [3, 0.3], tsunami: [3, 0.8], fan: [2, 0.2], clones: [0, 0], rain: [3, 0.4], breath: [2, 2], claws: [1, 0.1] },
    debris: { count: 6, speedMin: 50, speedMax: 110, time: 0.35, size: 3 }, // GAME_FEEL 4.1
    sparkle: { time: 0.18, radius: 14 }, // GAME_FEEL 5
    heartbeatGap: 1.1, // s, GAME_FEEL 2.6
    lowHalfHearts: 2, // one heart or less
  },
  hud: { height: 40 },
} as const;
