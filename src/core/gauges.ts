import { BALANCE } from '../data/balance';

/** Special-move gauge, beast crystals and the transformation timer (GDD 4.3). */
export type Gauges = { special: number; crystals: number; transformLeft: number }; // transformLeft 0 = human form

const G = BALANCE.gauge;

export function initialGauges(): Gauges {
  return { special: 0, crystals: 0, transformLeft: 0 };
}

export const isTransformed = (g: Gauges): boolean => g.transformLeft > 0;
export const isSpecialReady = (g: Gauges): boolean => g.special >= G.specialMax;

/** `locked` = a special move is playing: the gauge does not grow meanwhile. */
export function addSpecial(g: Gauges, amount: number, locked: boolean): Gauges {
  if (locked || g.special >= G.specialMax) return g;
  return { ...g, special: Math.min(G.specialMax, g.special + amount) };
}

export function useSpecial(g: Gauges): Gauges {
  return { ...g, special: 0 };
}

/**
 * Crystals count up to 3. In human form the third one transforms at once (crystals reset, 20 s).
 * While transformed they are only counted, to be spent on an extension (see tickTransform).
 */
export function pickCrystal(g: Gauges): { gauges: Gauges; transformStarted: boolean } {
  const crystals = Math.min(G.crystalsToTransform, g.crystals + 1);
  if (!isTransformed(g) && crystals >= G.crystalsToTransform) {
    return { gauges: { ...g, crystals: 0, transformLeft: G.transformTime }, transformStarted: true };
  }
  return { gauges: { ...g, crystals }, transformStarted: false };
}

/** At time-out with 3 crystals stored, the form is kept: they are spent and 20 s are added. */
export function tickTransform(g: Gauges, dt: number): { gauges: Gauges; ended: boolean; extended: boolean } {
  if (!isTransformed(g)) return { gauges: g, ended: false, extended: false };
  const left = g.transformLeft - dt;
  if (left > 0) return { gauges: { ...g, transformLeft: left }, ended: false, extended: false };
  if (g.crystals >= G.crystalsToTransform) {
    return { gauges: { ...g, crystals: 0, transformLeft: G.transformTime + left }, ended: false, extended: true };
  }
  return { gauges: { ...g, transformLeft: 0 }, ended: true, extended: false };
}

/** The form blinks in the last 3 s, unless an extension is already secured. */
export function isEndingSoon(g: Gauges): boolean {
  return isTransformed(g) && g.transformLeft <= G.blinkWarning && g.crystals < G.crystalsToTransform;
}
