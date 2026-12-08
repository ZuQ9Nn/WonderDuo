import type { CharacterId } from '../core/types';
import type { BossId } from './bosses';
import type { EnemyId } from './enemies';

// Size of every character, 1 = the size of the art. How to change: docs/SIZE_GUIDE.md.
// Enemies and bosses: the picture AND the hit circle grow. Heroes: the picture only.
export const SIZE: Record<CharacterId | EnemyId | BossId, number> = {
  // heroes
  tiger: 1,
  dragon: 1,
  // enemies
  slime: 1.5,
  goblin: 1.5,
  kobold: 1.5,
  bee: 1.5,
  spiderling: 1.5,
  wolf: 1,
  // stage 2
  redSlime: 1.5,
  miniSlime: 1,
  archer: 1.5,
  blackWolf: 1,
  orc: 1.5,
  ogre: 1.5,
  skeleton: 1.5,
  // stage 3
  zombie: 1.5,
  risen: 1.5,
  bat: 1.5,
  ghost: 1.5,
  armor: 1.5,
  pumpkin: 1.5,
  // bosses
  spider: 1,
  witch: 1,
  golem: 1,
  king: 1,
  clerk: 1.5,
  clerkRisen: 1.5,
  crow: 1.5,
  gargoyle: 1.5,
  poisonSlime: 1.5,
  stitched: 1.5,
  giant: 1,
  reaper: 1,
  knight: 1,
  count: 1,
  // stage 5
  mechaSlime: 1.5,
  mechaWolf: 1,
  mechaOgre: 1.5,
  drone: 1.5,
  trooper: 1.5,
  tank: 1,
  mecha: 1,
  brain: 1.5,
};
