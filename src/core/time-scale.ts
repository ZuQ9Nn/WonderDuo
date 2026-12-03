/** One place that stops game time (transformation scene; hit stop and slow motion join in phase 7). */
export type TimeState = { freezeLeft: number };

export const initialTime = (): TimeState => ({ freezeLeft: 0 });

/** Overlapping requests keep the longer one. */
export function freeze(t: TimeState, seconds: number): TimeState {
  return { freezeLeft: Math.max(t.freezeLeft, seconds) };
}

/** `dt` is the game time to simulate this frame: 0 while frozen. Real time is what runs the freeze down. */
export function stepTime(t: TimeState, realDt: number): { state: TimeState; dt: number; frozen: boolean } {
  if (t.freezeLeft <= 0) return { state: t, dt: realDt, frozen: false };
  return { state: { freezeLeft: Math.max(0, t.freezeLeft - realDt) }, dt: 0, frozen: true };
}
