import type { MusicSlot } from '../../core/audio/audio-map';
import type { ArenaKind } from '../../core/arena';
import type { ChestContent } from '../../core/chest';
import type { StageId } from '../../core/types';
import type { BossId } from '../bosses';
import { STAGE1_LEGEND, STAGE2_LEGEND, STAGE3_LEGEND, STAGE4_LEGEND, STAGE5_LEGEND, type EnemyId } from '../enemies';
import { STAGE1_ARENAS, STAGE1_CHESTS, STAGE1_GATE, stage1Map } from './stage1';
import { stage2Map } from './stage2';
import { stage3Map } from './stage3';
import { stage4Map } from './stage4';
import { stage5Map } from './stage5';

/** Everything that differs between stages (docs/tech/R10-stage2.md). A stage without an entry cannot be played yet. */
export type StageDef = {
  map: readonly string[];
  legend: Record<string, EnemyId>;
  arenas: readonly { marker: string; kind: ArenaKind; boss: BossId }[];
  gate: { marker: string; opensAfter: ArenaKind };
  chests: Record<string, readonly ChestContent[]>;
  tiles: string; // texture: same tile order for every stage (src/game/art.ts TILE)
  far: string; // texture of the land far below
  thumb: string; // stage select picture
  rim: readonly [lit: string, body: string, edge: string]; // the rocky side of a ledge
  music: MusicSlot;
  props: string; // texture of the standing scenery on the wall cells (docs/tech/R15-depth.md)
  decor: string; // texture of the low decoration on the floor (no collision)
};

export const STAGES: Partial<Record<StageId, StageDef>> = {
  1: {
    map: stage1Map, legend: STAGE1_LEGEND, arenas: STAGE1_ARENAS, gate: STAGE1_GATE, chests: STAGE1_CHESTS,
    tiles: 'tiles_forest', far: 'far_forest', thumb: 'thumb_forest', rim: ['#6b4a2e', '#4d351f', '#2a1c10'], music: 'stage1', props: 'props_forest', decor: 'decor_forest',
  },
  2: {
    map: stage2Map, legend: STAGE2_LEGEND,
    arenas: [{ marker: 'M', kind: 'mid', boss: 'golem' }, { marker: 'B', kind: 'boss', boss: 'king' }],
    gate: STAGE1_GATE, chests: STAGE1_CHESTS, // same chest letters and contents
    tiles: 'tiles_ruins', far: 'far_ruins', thumb: 'thumb_ruins', rim: ['#8a8070', '#625a4e', '#332e28'], music: 'stage2', props: 'props_ruins', decor: 'decor_ruins',
  },
  3: {
    map: stage3Map, legend: STAGE3_LEGEND,
    arenas: [{ marker: 'M', kind: 'mid', boss: 'knight' }, { marker: 'B', kind: 'boss', boss: 'count' }],
    gate: STAGE1_GATE, chests: STAGE1_CHESTS,
    tiles: 'tiles_town', far: 'far_town', thumb: 'thumb_town', rim: ['#7a7488', '#524e64', '#26222f'], music: 'stage3', props: 'props_town', decor: 'decor_town',
  },
  4: {
    map: stage4Map, legend: STAGE4_LEGEND,
    arenas: [{ marker: 'M', kind: 'mid', boss: 'giant' }, { marker: 'B', kind: 'boss', boss: 'reaper' }],
    gate: STAGE1_GATE, chests: STAGE1_CHESTS,
    tiles: 'tiles_city', far: 'far_city', thumb: 'thumb_city', rim: ['#8a8c90', '#5c5e64', '#2a2c32'], music: 'stage4', props: 'props_city', decor: 'decor_city',
  },
  5: {
    map: stage5Map, legend: STAGE5_LEGEND,
    arenas: [{ marker: 'M', kind: 'mid', boss: 'tank' }, { marker: 'B', kind: 'boss', boss: 'mecha' }],
    gate: STAGE1_GATE, chests: STAGE1_CHESTS,
    tiles: 'tiles_cyber', far: 'far_cyber', thumb: 'thumb_cyber', rim: ['#5a6a9a', '#33406a', '#161a30'], music: 'stage5', props: 'props_cyber', decor: 'decor_cyber',
  },
};
