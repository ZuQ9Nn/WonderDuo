import type { CharacterId } from '../core/types';
import { BALANCE } from './balance';

export const CHARACTER_SPEED: Record<CharacterId, number> = {
  dragon: BALANCE.player.baseSpeed * BALANCE.player.maleSpeedFactor,
  tiger: BALANCE.player.baseSpeed,
};
