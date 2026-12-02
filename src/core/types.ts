export type Vec2 = { x: number; y: number };
export type CharacterId = 'dragon' | 'tiger'; // male / female
export type StageId = 1 | 2 | 3 | 4 | 5;
export type Rank = 'S' | 'A' | 'B';
export type Lang = 'ja' | 'en';

export const STAGE_IDS: readonly StageId[] = [1, 2, 3, 4, 5];
export const LAST_STAGE: StageId = 5;

export function isStageId(value: unknown): value is StageId {
  return typeof value === 'number' && (STAGE_IDS as readonly number[]).includes(value);
}

/** 8 directions, 0 = up, clockwise. */
export type Dir8 = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
