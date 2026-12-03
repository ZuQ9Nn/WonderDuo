// Stage 1 grunts (GAME_FEEL 4.2). HP is in damage points: female tier-1 beam = 10 per hit.
export type EnemyId = 'slime' | 'goblin' | 'kobold' | 'bee' | 'wolf' | 'spiderling';

export type EnemyDef = {
  id: EnemyId;
  hp: number;
  speed: number; // px/s
  contactDamage: number; // half-hearts
  coin: number;
  flying: boolean; // ignores pits
  radius: number; // hit circle, px
  color: number;
};

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { id: 'slime', hp: 20, speed: 60, contactDamage: 1, coin: 8, flying: false, radius: 7, color: 0x5ec26a },
  goblin: { id: 'goblin', hp: 30, speed: 70, contactDamage: 1, coin: 12, flying: false, radius: 8, color: 0x8a9a3a },
  kobold: { id: 'kobold', hp: 20, speed: 55, contactDamage: 1, coin: 12, flying: false, radius: 8, color: 0xb0703a },
  bee: { id: 'bee', hp: 10, speed: 85, contactDamage: 1, coin: 8, flying: true, radius: 6, color: 0xf2c94c },
  spiderling: { id: 'spiderling', hp: 10, speed: 75, contactDamage: 1, coin: 0, flying: false, radius: 5, color: 0x3a1a4a },
  wolf: { id: 'wolf', hp: 30, speed: 140, contactDamage: 1, coin: 20, flying: false, radius: 10, color: 0x8a8f9a },
};

// Marker letters used in stage maps (DETAILED_DESIGN 7.1)
export const STAGE1_LEGEND: Record<string, EnemyId> = { s: 'slime', g: 'goblin', k: 'kobold', b: 'bee', w: 'wolf' };
