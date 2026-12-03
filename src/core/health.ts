// Hearts are counted in halves: 10 = 5 hearts (GDD 4.1)
export type Health = { halfHearts: number; maxHalfHearts: number; invincibleLeft: number };

export function initialHealth(startHalfHearts: number): Health {
  return { halfHearts: startHalfHearts, maxHalfHearts: startHalfHearts, invincibleLeft: 0 };
}

export function tickHealth(h: Health, dt: number): Health {
  return h.invincibleLeft > 0 ? { ...h, invincibleLeft: Math.max(0, h.invincibleLeft - dt) } : h;
}

export type DamageResult = { health: Health; applied: boolean; dead: boolean };

/**
 * `ignoreInvincible` is for falls: a pit costs half a heart even right after a respawn.
 * Invincibility then restarts for `invincibleTime`.
 */
export function damage(h: Health, halves: number, invincibleTime: number, ignoreInvincible = false): DamageResult {
  if (!ignoreInvincible && h.invincibleLeft > 0) return { health: h, applied: false, dead: h.halfHearts <= 0 };
  const halfHearts = Math.max(0, h.halfHearts - halves);
  return { health: { ...h, halfHearts, invincibleLeft: invincibleTime }, applied: true, dead: halfHearts <= 0 };
}

/** Restores half-hearts up to the max. Returns the same object when already full. */
export function heal(h: Health, halves: number): Health {
  return h.halfHearts >= h.maxHalfHearts ? h : { ...h, halfHearts: Math.min(h.maxHalfHearts, h.halfHearts + halves) };
}
