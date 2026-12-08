import { SIZE } from './sizes';

// Grunts of stages 1 to 5 (GAME_FEEL 4.2). HP is in damage points: female tier-1 beam = 10 per hit.
export type EnemyId =
  | 'slime' | 'goblin' | 'kobold' | 'bee' | 'wolf' | 'spiderling' // stage 1
  | 'redSlime' | 'miniSlime' | 'archer' | 'blackWolf' | 'orc' | 'ogre' | 'skeleton' // stage 2 (docs/tech/R10-stage2.md)
  | 'zombie' | 'risen' | 'bat' | 'ghost' | 'armor' | 'pumpkin' // stage 3 (R11-stage3.md)
  | 'clerk' | 'clerkRisen' | 'crow' | 'gargoyle' | 'poisonSlime' | 'stitched' // stage 4 (R12-stage4.md)
  | 'mechaSlime' | 'mechaWolf' | 'mechaOgre' | 'drone' | 'trooper'; // stage 5 (R13-stage5.md)

export type EnemyDef = {
  id: EnemyId;
  hp: number;
  speed: number; // px/s
  contactDamage: number; // half-hearts
  coin: number;
  flying: boolean; // ignores pits
  radius: number; // hit circle, px (grows with SIZE)
  color: number;
  sheet?: string; // art, when it is not the id
  shot?: { speed: number; radius: number; spread?: number }; // bullets other than the kobold's stone
  split?: EnemyId; // dies into two of these
  revive?: EnemyId; // gets up again as this, once
};

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { id: 'slime', hp: 20, speed: 60, contactDamage: 1, coin: 8, flying: false, radius: 7 * SIZE.slime, color: 0x5ec26a },
  goblin: { id: 'goblin', hp: 30, speed: 70, contactDamage: 1, coin: 12, flying: false, radius: 8 * SIZE.goblin, color: 0x8a9a3a },
  kobold: { id: 'kobold', hp: 20, speed: 55, contactDamage: 1, coin: 12, flying: false, radius: 8 * SIZE.kobold, color: 0xb0703a },
  bee: { id: 'bee', hp: 10, speed: 85, contactDamage: 1, coin: 8, flying: true, radius: 6 * SIZE.bee, color: 0xf2c94c },
  spiderling: { id: 'spiderling', hp: 10, speed: 75, contactDamage: 1, coin: 0, flying: false, radius: 5 * SIZE.spiderling, color: 0x3a1a4a },
  wolf: { id: 'wolf', hp: 30, speed: 140, contactDamage: 1, coin: 20, flying: false, radius: 10 * SIZE.wolf, color: 0x8a8f9a },
  // Stage 2: about 1.3x the HP of stage 1
  redSlime: { id: 'redSlime', hp: 26, speed: 65, contactDamage: 1, coin: 8, flying: false, radius: 7 * SIZE.redSlime, color: 0xd8584a, split: 'miniSlime' },
  miniSlime: { id: 'miniSlime', hp: 10, speed: 85, contactDamage: 1, coin: 0, flying: false, radius: 5 * SIZE.miniSlime, color: 0xd8584a, sheet: 'redSlime' },
  archer: { id: 'archer', hp: 26, speed: 55, contactDamage: 1, coin: 12, flying: false, radius: 8 * SIZE.archer, color: 0x8a9a3a, shot: { speed: 170, radius: 2.5 } },
  blackWolf: { id: 'blackWolf', hp: 40, speed: 150, contactDamage: 1, coin: 18, flying: false, radius: 10 * SIZE.blackWolf, color: 0x3a3a48 },
  orc: { id: 'orc', hp: 52, speed: 40, contactDamage: 1, coin: 18, flying: false, radius: 8 * SIZE.orc, color: 0x5a8a5a },
  ogre: { id: 'ogre', hp: 80, speed: 35, contactDamage: 1, coin: 30, flying: false, radius: 10 * SIZE.ogre, color: 0xb0503a },
  skeleton: { id: 'skeleton', hp: 14, speed: 60, contactDamage: 1, coin: 0, flying: false, radius: 7 * SIZE.skeleton, color: 0xe8e2d4 },
  // Stage 3: a little above stage 2
  zombie: { id: 'zombie', hp: 36, speed: 38, contactDamage: 1, coin: 12, flying: false, radius: 8 * SIZE.zombie, color: 0x7aa07a, revive: 'risen' },
  risen: { id: 'risen', hp: 18, speed: 55, contactDamage: 1, coin: 0, flying: false, radius: 8 * SIZE.risen, color: 0x7aa07a, sheet: 'zombie' },
  bat: { id: 'bat', hp: 14, speed: 100, contactDamage: 1, coin: 8, flying: true, radius: 6 * SIZE.bat, color: 0x6a3a8a },
  ghost: { id: 'ghost', hp: 32, speed: 50, contactDamage: 1, coin: 14, flying: true, radius: 7 * SIZE.ghost, color: 0xd8f0ff },
  armor: { id: 'armor', hp: 60, speed: 42, contactDamage: 1, coin: 18, flying: false, radius: 8 * SIZE.armor, color: 0x9aa4b8 },
  pumpkin: { id: 'pumpkin', hp: 32, speed: 50, contactDamage: 1, coin: 16, flying: false, radius: 8 * SIZE.pumpkin, color: 0xff8a2a, shot: { speed: 95, radius: 3.5, spread: 3 } },
  // Stage 4: a little above stage 3
  clerk: { id: 'clerk', hp: 44, speed: 55, contactDamage: 1, coin: 12, flying: false, radius: 8 * SIZE.clerk, color: 0x8a9a8a, revive: 'clerkRisen' },
  clerkRisen: { id: 'clerkRisen', hp: 22, speed: 72, contactDamage: 1, coin: 0, flying: false, radius: 8 * SIZE.clerkRisen, color: 0x8a9a8a, sheet: 'clerk' },
  crow: { id: 'crow', hp: 22, speed: 170, contactDamage: 1, coin: 10, flying: true, radius: 6 * SIZE.crow, color: 0x2a2a40 },
  gargoyle: { id: 'gargoyle', hp: 56, speed: 75, contactDamage: 1, coin: 18, flying: true, radius: 7 * SIZE.gargoyle, color: 0x8a8a9a },
  poisonSlime: { id: 'poisonSlime', hp: 40, speed: 65, contactDamage: 1, coin: 12, flying: false, radius: 7 * SIZE.poisonSlime, color: 0x9ad83a },
  stitched: { id: 'stitched', hp: 96, speed: 40, contactDamage: 1, coin: 28, flying: false, radius: 10 * SIZE.stitched, color: 0x6a9a7a },
  // Stage 5: a little above stage 4
  mechaSlime: { id: 'mechaSlime', hp: 48, speed: 70, contactDamage: 1, coin: 12, flying: false, radius: 7 * SIZE.mechaSlime, color: 0x8ac8d8, shot: { speed: 130, radius: 3 } },
  mechaWolf: { id: 'mechaWolf', hp: 56, speed: 165, contactDamage: 1, coin: 18, flying: false, radius: 10 * SIZE.mechaWolf, color: 0x9aa4b8 },
  mechaOgre: { id: 'mechaOgre', hp: 115, speed: 38, contactDamage: 1, coin: 30, flying: false, radius: 10 * SIZE.mechaOgre, color: 0x7a8498 },
  drone: { id: 'drone', hp: 28, speed: 70, contactDamage: 1, coin: 12, flying: true, radius: 6 * SIZE.drone, color: 0x6ae8ff, shot: { speed: 130, radius: 3 } },
  trooper: { id: 'trooper', hp: 56, speed: 50, contactDamage: 1, coin: 18, flying: false, radius: 8 * SIZE.trooper, color: 0x5a6a8a, shot: { speed: 140, radius: 3, spread: 3 } },
};

// Marker letters used in stage maps (DETAILED_DESIGN 7.1)
export const STAGE1_LEGEND: Record<string, EnemyId> = { s: 'slime', g: 'goblin', k: 'kobold', b: 'bee', w: 'wolf' };
export const STAGE2_LEGEND: Record<string, EnemyId> = { r: 'redSlime', a: 'archer', v: 'blackWolf', o: 'orc', G: 'ogre' };
export const STAGE3_LEGEND: Record<string, EnemyId> = { z: 'zombie', t: 'bat', h: 'ghost', m: 'armor', p: 'pumpkin' };
export const STAGE4_LEGEND: Record<string, EnemyId> = { c: 'clerk', k: 'crow', y: 'gargoyle', q: 'poisonSlime', n: 'stitched' };
export const STAGE5_LEGEND: Record<string, EnemyId> = { u: 'mechaSlime', v: 'mechaWolf', o: 'mechaOgre', f: 'drone', t: 'trooper' };
