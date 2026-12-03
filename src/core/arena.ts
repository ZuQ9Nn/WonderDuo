import type { BossId } from '../data/bosses';
import { BALANCE } from '../data/balance';
import type { Vec2 } from './types';

// A boss arena: one screen where the camera and the player are held (GDD 6.1, DETAILED_DESIGN 7.4).
export type ArenaKind = 'mid' | 'boss';
export type ArenaDef = { kind: ArenaKind; boss: BossId; left: number; top: number; width: number; height: number; bossAt: Vec2 };
export type ArenaPhase = 'waiting' | 'locked' | 'cleared';

/** The arena closes once the player is this far inside its bottom edge (a player already past its top never triggers it). */
export function shouldLock(arena: ArenaDef, playerY: number): boolean {
  return playerY >= arena.top && playerY <= arena.top + arena.height - BALANCE.boss.lockMargin;
}

/** Keeps a point inside the arena (the closed "walls"). */
export function clampToArena(arena: ArenaDef, p: Vec2, margin: number): Vec2 {
  return {
    x: Math.min(arena.left + arena.width - margin, Math.max(arena.left + margin, p.x)),
    y: Math.min(arena.top + arena.height - margin, Math.max(arena.top + margin, p.y)),
  };
}

/** Camera y glides to the arena's top edge. `bestY` follows so the back-limit stays valid afterwards. */
export function lockCameraY(y: number, bestY: number, arenaTop: number, dt: number): { y: number; bestY: number } {
  const next = y + (arenaTop - y) * (1 - Math.exp(-BALANCE.boss.cameraRate * dt));
  const settled = Math.abs(next - arenaTop) < 0.5 ? arenaTop : next;
  return { y: settled, bestY: Math.min(bestY, settled) };
}

/** Builds the arena of a boss marker: the marker sits `arenaMarkerRow` tiles below the arena's top. */
export function arenaFromMarker(kind: ArenaKind, boss: BossId, marker: Vec2, tile: number, worldWidth: number, viewWidth: number, viewHeight: number): ArenaDef {
  return {
    kind,
    boss,
    left: Math.max(0, (worldWidth - viewWidth) / 2),
    top: marker.y - tile / 2 - BALANCE.boss.arenaMarkerRow * tile,
    width: viewWidth,
    height: viewHeight,
    bossAt: marker,
  };
}
