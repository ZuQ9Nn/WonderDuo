import { BALANCE } from '../data/balance';

/** An enemy appears when its spawn point is within `spawnAhead` px above the screen top, or already on screen. */
export function shouldSpawn(spawnY: number, camTop: number, viewHeight: number): boolean {
  const e = BALANCE.enemy;
  return spawnY >= camTop - e.spawnAhead && spawnY <= camTop + viewHeight;
}

/** Enemies 1+ screens below the bottom edge vanish (not counted as kills). */
export function shouldDespawn(y: number, camTop: number, viewHeight: number): boolean {
  return y > camTop + viewHeight * BALANCE.enemy.despawnScreens;
}
