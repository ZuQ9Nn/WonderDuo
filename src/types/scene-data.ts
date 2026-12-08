import type { TypedEmitter, GameEvents } from '../core/events';
import type { ShopItem, ShopResult, ShopState } from '../core/shop';
import type { RatingResult, RunStats } from '../core/rating';
import type { CharacterId, StageId } from '../core/types';

// Data passed between scenes with scene.start / scene.launch
export type TitleData = { openSettings?: boolean };
export type StageSelectData = { unlockAnimation?: StageId };
export type CharacterSelectData = { stage: StageId };
export type GameData = { stage: StageId; character: CharacterId };
export type HudData = { bus: TypedEmitter<GameEvents>; hearts: { half: number; max: number }; coins: number; jumpButton: boolean; character: CharacterId };
export type ResultData = GameData & { stats: RunStats; rating: RatingResult; newlyUnlocked: StageId | null };
export type EndingData = ResultData | { preview: true }; // preview: from the debug menu, nothing was cleared
export type CutinData = { character: CharacterId; left: () => number }; // left: s of frozen time remaining
export type ShopData = { state: ShopState; buy: (item: ShopItem) => ShopResult };
export type DebugData = { actions: { label: string; run: () => void }[] };
