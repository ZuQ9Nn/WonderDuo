/** One place that slows or stops game time (transformation scene, boss death slow motion; hit stop). */
export type TimeState = { freezeLeft: number; slowLeft: number; slowScale: number };

export const initialTime = (): TimeState => ({ freezeLeft: 0, slowLeft: 0, slowScale: 1 });

/** Overlapping requests keep the longer one. */
export function freeze(t: TimeState, seconds: number): TimeState {
  return { ...t, freezeLeft: Math.max(t.freezeLeft, seconds) };
}

/** Game time runs at `scale` (< 1) for `seconds` of real time. The slowest request wins. */
export function slow(t: TimeState, seconds: number, scale: number): TimeState {
  return t.slowLeft > 0 && t.slowScale < scale ? { ...t, slowLeft: Math.max(t.slowLeft, seconds) } : { ...t, slowLeft: Math.max(t.slowLeft, seconds), slowScale: scale };
}

/** `dt` is the game time to simulate this frame: 0 while frozen. Real time is what runs freezes and slows down. */
export function stepTime(t: TimeState, realDt: number): { state: TimeState; dt: number; frozen: boolean } {
  if (t.freezeLeft > 0) return { state: { ...t, freezeLeft: Math.max(0, t.freezeLeft - realDt) }, dt: 0, frozen: true };
  if (t.slowLeft > 0) {
    const slowLeft = Math.max(0, t.slowLeft - realDt);
    return { state: { ...t, slowLeft, slowScale: slowLeft > 0 ? t.slowScale : 1 }, dt: realDt * t.slowScale, frozen: false };
  }
  return { state: t, dt: realDt, frozen: false };
}
