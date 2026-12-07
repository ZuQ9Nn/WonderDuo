import { SIZE } from './sizes';

// Stage 1 mid-boss and boss (GDD 7.2-7.4, GAME_FEEL 4.3). Times in seconds; HP is in damage points.
export type BossId = 'spider' | 'witch';
export type BossAttackId = 'thread' | 'leap' | 'brood' | 'blink' | 'ring' | 'aimed' | 'thorns' | 'call';

export type AttackDef = {
  windup: number; // telegraph (GAME_FEEL: boss >= 0.6 s, except where GDD gives a longer or shorter one)
  recover: number; // stiffness after the attack: the chance to hit back
  repeats: number; // how many times the effect fires (ring waves, aimed shots)
  gap: number; // s between repeats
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
