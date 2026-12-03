import { BALANCE } from '../data/balance';

// SHOP (GDD 5.5): three goods. Nothing carries over to the next stage, so the state lives for one play.
export type ShopItem = 'weapon' | 'armor' | 'heal';
export type ShopState = { coins: number; tier: number; armorBought: boolean; halfHearts: number; maxHalfHearts: number };
export type ShopRefusal = 'coins' | 'maxed' | 'owned' | 'full';
export type ShopResult = { state: ShopState; ok: boolean; refusal?: ShopRefusal };

export const SHOP_ITEMS: readonly ShopItem[] = ['weapon', 'armor', 'heal'];

export function price(item: ShopItem): number {
  return BALANCE.shop[item];
}

/** Why the item cannot be bought right now, or null when it can. */
export function refusal(state: ShopState, item: ShopItem): ShopRefusal | null {
  if (item === 'weapon' && state.tier >= BALANCE.weapon.maxTier) return 'maxed';
  if (item === 'armor' && state.armorBought) return 'owned';
  if (item === 'heal' && state.halfHearts >= state.maxHalfHearts) return 'full';
  return state.coins < price(item) ? 'coins' : null;
}

export function buy(state: ShopState, item: ShopItem): ShopResult {
  const why = refusal(state, item);
  if (why) return { state, ok: false, refusal: why };
  const paid = { ...state, coins: state.coins - price(item) };
  if (item === 'weapon') return { state: { ...paid, tier: state.tier + 1 }, ok: true };
  if (item === 'armor') {
    // One more heart: the max rises and the new heart comes filled
    const max = state.maxHalfHearts + BALANCE.shop.armorHalves;
    return { state: { ...paid, armorBought: true, maxHalfHearts: max, halfHearts: Math.min(max, state.halfHearts + BALANCE.shop.armorHalves) }, ok: true };
  }
  return { state: { ...paid, halfHearts: Math.min(state.maxHalfHearts, state.halfHearts + BALANCE.shop.healHalves) }, ok: true };
}
