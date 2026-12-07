import type { Dir8 } from '../types';

// What the game logic reads each frame; input devices never reach core directly
export type PlayerIntent = {
  move: Dir8 | null;
  jumpPressed: boolean; // true only on the frame it was triggered (phase 3)
  specialPressed: boolean; // (phase 5)
  slashLevel: number; // the J key was released this frame: pull level 1..3 by how long it was held (0 = none). R8
};

export const NO_INTENT: PlayerIntent = { move: null, jumpPressed: false, specialPressed: false, slashLevel: 0 };

export type Keys = { up: boolean; down: boolean; left: boolean; right: boolean };

/** Opposite keys cancel out. */
export function keysToDir(keys: Keys): Dir8 | null {
  const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (x === 0 && y === 0) return null;
  const table: Record<string, Dir8> = { '0,-1': 0, '1,-1': 1, '1,0': 2, '1,1': 3, '0,1': 4, '-1,1': 5, '-1,0': 6, '-1,-1': 7 };
  return table[`${x},${y}`] ?? null;
}

/** First source with a direction wins. */
export function mergeIntents(sources: readonly PlayerIntent[]): PlayerIntent {
  return {
    move: sources.map((s) => s.move).find((m) => m !== null) ?? null,
    jumpPressed: sources.some((s) => s.jumpPressed),
    specialPressed: sources.some((s) => s.specialPressed),
    slashLevel: Math.max(...sources.map((s) => s.slashLevel), 0),
  };
}
