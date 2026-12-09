import type { EnemyId } from './enemies';
import { SIZE } from './sizes';

// Mid-bosses and bosses of stages 1 to 5 (GDD 7.2-7.5, GAME_FEEL 4.3). Times in seconds; HP is in damage points.
export type BossId = 'spider' | 'witch' | 'golem' | 'king' | 'knight' | 'count' | 'giant' | 'reaper' | 'tank' | 'mecha' | 'brain';
export type BossAttackId = 'thread' | 'leap' | 'brood' | 'blink' | 'ring' | 'aimed' | 'thorns' | 'call' | 'charge' | 'throw' | 'fan' | 'scatter' | 'dive' | 'quake';

export type AttackDef = {
  windup: number; // telegraph (GAME_FEEL: boss >= 0.6 s, except where GDD gives a longer or shorter one)
  recover: number; // stiffness after the attack: the chance to hit back
  repeats: number; // how many times the effect fires (ring waves, aimed shots)
  gap: number; // s between repeats
  hold?: number; // s the attack itself lasts (the count flying as bats)
  next?: BossAttackId; // follows right after the recover, without going back to idle
};

export type BossDef = {
  id: BossId;
  hp: number;
  radius: number;
  speed: number; // px/s while walking between attacks (0 = hovers)
  idle: number; // s between attacks
  color: number;
  sequence: readonly BossAttackId[];
  enragedSequence: readonly BossAttackId[]; // used once HP is half or less
  attacks: Partial<Record<BossAttackId, AttackDef>>;
  enragedAttacks: Partial<Record<BossAttackId, Partial<AttackDef>>>; // overrides in the second half
  enrageCall?: BossAttackId; // done once, right when the boss becomes enraged
  minion?: { kind: EnemyId; count: number }; // 'brood' (default: BOSS_COUNTS.brood spiderlings)
  ringBullets?: readonly [number, number]; // [normal, enraged]
  zones?: readonly [number, number]; // floor marks of 'thorns' [normal, enraged]
  zoneColor?: number; // what comes out of the marks
  fanBullets?: readonly [number, number];
  thrown?: { sheet: string; radius: number; range: number; count: readonly [number, number] }; // 'throw' (default: the knight's head)
  then?: BossId; // on death this form appears on the spot; only the last form ends the fight
  eyeOnly?: boolean; // the eye is shut while idle: it can be hurt only while attacking
  surge?: 'half' | 'appear'; // lets the hero use a super special: crystals come out at half HP / when this form appears
};

export const BOSSES: Record<BossId, BossDef> = {
  spider: {
    id: 'spider',
    hp: 450,
    radius: 18 * SIZE.spider,
    speed: 35,
    idle: 1.0,
    color: 0x5a2a6a,
    sequence: ['thread', 'leap', 'thread', 'brood'], // DETAILED_DESIGN 6.3: a fixed order, no dice
    enragedSequence: ['thread', 'leap', 'leap', 'thread', 'brood'], // GDD: the leap comes twice in a row
    attacks: {
      thread: { windup: 0.6, recover: 0.8, repeats: 1, gap: 0 },
      leap: { windup: 0.7, recover: 1.0, repeats: 1, gap: 0 },
      brood: { windup: 0.6, recover: 1.2, repeats: 1, gap: 0 },
    },
    enragedAttacks: {},
  },
  witch: {
    id: 'witch',
    hp: 750,
    radius: 12 * SIZE.witch,
    speed: 0,
    idle: 0.9,
    color: 0x7a3aa8,
    sequence: ['blink', 'ring', 'blink', 'aimed', 'blink', 'thorns'],
    enragedSequence: ['blink', 'ring', 'blink', 'aimed', 'blink', 'thorns'],
    attacks: {
      blink: { windup: 0.9, recover: 1.0, repeats: 1, gap: 0 },
      ring: { windup: 0.7, recover: 1.0, repeats: 2, gap: 0.35 },
      aimed: { windup: 0.8, recover: 1.0, repeats: 3, gap: 0.4 },
      thorns: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
      call: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
    },
    enragedAttacks: { blink: { windup: 0.6 }, ring: { repeats: 3 } },
    enrageCall: 'call',
  },
  // Stage 2 mid-boss: it charges until it hits a wall, then it is stunned (the long recover)
  golem: {
    id: 'golem',
    hp: 600,
    radius: 18 * SIZE.golem,
    speed: 20,
    idle: 1.0,
    color: 0x8a8678,
    sequence: ['charge', 'charge', 'ring'],
    enragedSequence: ['charge', 'charge', 'charge', 'ring'],
    attacks: {
      charge: { windup: 1.2, recover: 2.0, repeats: 1, gap: 0 },
      ring: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
    },
    enragedAttacks: { charge: { windup: 1.0, recover: 1.6 } },
    ringBullets: [8, 12],
  },
  // Stage 2 boss: calls skeletons and raises pillars of light
  king: {
    id: 'king',
    hp: 1000,
    radius: 13 * SIZE.king,
    speed: 20,
    idle: 0.9,
    color: 0xd8d0b0,
    sequence: ['brood', 'thorns', 'aimed', 'thorns', 'ring'],
    enragedSequence: ['brood', 'thorns', 'aimed', 'thorns', 'ring'],
    attacks: {
      brood: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
      thorns: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
      aimed: { windup: 0.8, recover: 1.0, repeats: 3, gap: 0.35 },
      ring: { windup: 0.7, recover: 1.0, repeats: 1, gap: 0.35 },
    },
    enragedAttacks: { aimed: { repeats: 4 }, ring: { repeats: 2 } },
    minion: { kind: 'skeleton', count: 2 },
    ringBullets: [14, 18],
    zones: [5, 7],
    zoneColor: 0xfff1a8,
  },
  // Stage 3 mid-boss: charges like the golem, and throws its head (it flies out and comes back)
  knight: {
    id: 'knight',
    hp: 700,
    radius: 15 * SIZE.knight,
    speed: 35,
    idle: 0.9,
    color: 0x5a6a8a,
    sequence: ['charge', 'throw', 'throw', 'charge'],
    enragedSequence: ['charge', 'throw', 'charge', 'throw'],
    attacks: {
      charge: { windup: 1.1, recover: 1.6, repeats: 1, gap: 0 },
      throw: { windup: 0.8, recover: 1.8, repeats: 1, gap: 0 }, // open while the head is away
    },
    enragedAttacks: { charge: { windup: 0.9 }, throw: { repeats: 2, gap: 0.5 } },
  },
  // Stage 3 boss: blinks, calls bats, fires fans, and now and then scatters into bats (nothing can hurt it then)
  count: {
    id: 'count',
    hp: 1200,
    radius: 12 * SIZE.count,
    speed: 0,
    idle: 0.9,
    color: 0x8a1f3a,
    sequence: ['blink', 'fan', 'brood', 'blink', 'fan', 'scatter'],
    enragedSequence: ['blink', 'fan', 'scatter', 'brood', 'blink', 'fan', 'scatter'],
    attacks: {
      blink: { windup: 0.9, recover: 0.8, repeats: 1, gap: 0 },
      fan: { windup: 0.7, recover: 1.0, repeats: 2, gap: 0.5 },
      brood: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
      scatter: { windup: 1.2, recover: 0, repeats: 1, gap: 0, hold: 3.2, next: 'dive' },
      dive: { windup: 0.8, recover: 1.2, repeats: 3, gap: 1.35, hold: 4.05 }, // the giant bat: three body slams, then the count again
    },
    enragedAttacks: { blink: { windup: 0.6 }, fan: { repeats: 3 } },
    minion: { kind: 'bat', count: 3 },
    fanBullets: [5, 7],
  },
  // Stage 4 mid-boss: charges, and pounds the ground so a ring runs outward (jump over it)
  giant: {
    id: 'giant',
    hp: 850,
    radius: 18 * SIZE.giant,
    speed: 25,
    idle: 1.0,
    color: 0x6a9a7a,
    sequence: ['charge', 'quake', 'quake'],
    enragedSequence: ['charge', 'quake', 'charge', 'quake'],
    attacks: {
      charge: { windup: 1.1, recover: 1.8, repeats: 1, gap: 0 },
      quake: { windup: 1.0, recover: 1.4, repeats: 1, gap: 0 },
    },
    enragedAttacks: { charge: { windup: 0.9 }, quake: { repeats: 2, gap: 0.8 } },
  },
  // Stage 4 boss: blinks, throws a scythe that comes back, and raises shadow hands from marks on the floor
  reaper: {
    id: 'reaper',
    surge: 'half',
    hp: 1400,
    radius: 12 * SIZE.reaper,
    speed: 0,
    idle: 0.8,
    color: 0x2a1a3a,
    sequence: ['blink', 'throw', 'thorns', 'blink', 'throw', 'throw', 'thorns'],
    enragedSequence: ['blink', 'throw', 'thorns', 'blink', 'throw', 'throw', 'thorns'],
    attacks: {
      blink: { windup: 0.8, recover: 0.8, repeats: 1, gap: 0 },
      throw: { windup: 0.8, recover: 1.2, repeats: 1, gap: 0 },
      thorns: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
    },
    enragedAttacks: { blink: { windup: 0.6 } },
    thrown: { sheet: 'scythe', radius: 10, range: 180, count: [1, 2] },
    zones: [6, 8],
    zoneColor: 0x6a2a8a,
  },
  // Stage 5 mid-boss: a walking tank that charges, shells marked spots and sprays fans
  tank: {
    id: 'tank',
    hp: 1000,
    radius: 22 * SIZE.tank,
    speed: 25,
    idle: 1.0,
    color: 0x5a7a5a,
    sequence: ['charge', 'thorns', 'fan', 'thorns'],
    enragedSequence: ['charge', 'thorns', 'fan', 'thorns'],
    attacks: {
      charge: { windup: 1.1, recover: 1.8, repeats: 1, gap: 0 },
      thorns: { windup: 1.0, recover: 1.0, repeats: 1, gap: 0 },
      fan: { windup: 0.8, recover: 1.0, repeats: 2, gap: 0.5 },
    },
    enragedAttacks: { fan: { repeats: 3 } },
    zones: [5, 8],
    zoneColor: 0xff8a2a,
    fanBullets: [5, 7],
  },
  // Last boss, first form: the armour. The eye behind it cannot be reached until the armour is broken
  mecha: {
    id: 'mecha',
    hp: 1200,
    radius: 26 * SIZE.mecha,
    speed: 25,
    idle: 0.9,
    color: 0x6a7488,
    sequence: ['aimed', 'thorns', 'brood', 'fan', 'charge'],
    enragedSequence: ['aimed', 'thorns', 'charge', 'brood', 'fan', 'charge'],
    attacks: {
      aimed: { windup: 0.8, recover: 1.0, repeats: 3, gap: 0.35 },
      thorns: { windup: 0.9, recover: 1.0, repeats: 1, gap: 0 },
      brood: { windup: 0.8, recover: 1.0, repeats: 1, gap: 0 },
      fan: { windup: 0.7, recover: 1.0, repeats: 2, gap: 0.5 },
      charge: { windup: 1.1, recover: 1.6, repeats: 1, gap: 0 },
    },
    enragedAttacks: { aimed: { repeats: 4 }, fan: { repeats: 3 } },
    minion: { kind: 'drone', count: 2 },
    zones: [5, 7],
    zoneColor: 0x4ae8ff,
    fanBullets: [5, 7],
    then: 'brain',
  },
  // Last boss, second form: a huge brain and eye
  brain: {
    id: 'brain',
    surge: 'appear',
    hp: 900,
    radius: 24 * SIZE.brain,
    speed: 15,
    idle: 1.6,
    color: 0xd87a9a,
    sequence: ['ring', 'aimed', 'thorns', 'fan'],
    enragedSequence: ['ring', 'thorns', 'fan', 'ring', 'aimed', 'thorns'],
    attacks: {
      ring: { windup: 0.8, recover: 1.4, repeats: 2, gap: 0.4 },
      aimed: { windup: 0.8, recover: 1.4, repeats: 4, gap: 0.3 },
      thorns: { windup: 0.9, recover: 1.4, repeats: 1, gap: 0 },
      fan: { windup: 0.8, recover: 1.4, repeats: 2, gap: 0.5 },
    },
    enragedAttacks: { ring: { repeats: 3 }, fan: { repeats: 3 } },
    eyeOnly: true,
    ringBullets: [12, 16],
    zones: [6, 9],
    zoneColor: 0xff4ad0,
    fanBullets: [7, 9],
  },
};

/** Spider/witch counts that change in the second half (GDD 7.3, 7.4). */
export const BOSS_COUNTS = {
  threadDirs: [3, 5], // [normal, enraged]
  threadSpread: (22 * Math.PI) / 180,
  ringBullets: [12, 16],
  brood: 3,
  callWolves: 2,
  thornMarks: 4,
} as const;
