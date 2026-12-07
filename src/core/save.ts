import { isBetterRank } from './rating';
import { LAST_STAGE, isStageId, type Lang, type Rank, type StageId } from './types';

// 'flick' (swipe up) was dropped on 2026-12-05: swipes are now the slash. Old saves with it fall back to the default.
export type JumpControl = 'doubletap' | 'button';
export const JUMP_CONTROLS: readonly JumpControl[] = ['doubletap', 'button']; // settings cycle order
export type Settings = { bgm: boolean; sfx: boolean; lang: Lang; jumpControl: JumpControl; slowAim: boolean }; // slowAim: slow motion while pulling (R8)

export type SaveData = {
  version: 1;
  unlockedStage: StageId; // highest selectable stage
  bestRank: Partial<Record<StageId, Rank>>;
  settings: Settings;
};

export const SAVE_STORAGE_KEY = 'wonderduo.save';

export function defaultLang(browserLanguage: string | undefined): Lang {
  return browserLanguage?.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

export function defaultSave(lang: Lang): SaveData {
  return { version: 1, unlockedStage: 1, bestRank: {}, settings: { bgm: true, sfx: true, lang, jumpControl: 'doubletap', slowAim: false } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRank(value: unknown): value is Rank {
  return value === 'S' || value === 'A' || value === 'B';
}

/** Never throws: broken or foreign data falls back to defaults field by field. */
export function parseSave(raw: string | null, fallbackLang: Lang): SaveData {
  const save = defaultSave(fallbackLang);
  if (raw === null) return save;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return save;
  }
  if (!isObject(data) || data.version !== 1) return save;

  if (isStageId(data.unlockedStage)) save.unlockedStage = data.unlockedStage;

  if (isObject(data.bestRank)) {
    for (const [key, rank] of Object.entries(data.bestRank)) {
      const stage = Number(key);
      if (isStageId(stage) && isRank(rank)) save.bestRank[stage] = rank;
    }
  }

  if (isObject(data.settings)) {
    const s = data.settings;
    if (typeof s.bgm === 'boolean') save.settings.bgm = s.bgm;
    if (typeof s.sfx === 'boolean') save.settings.sfx = s.sfx;
    if (typeof s.slowAim === 'boolean') save.settings.slowAim = s.slowAim;
    if (s.lang === 'ja' || s.lang === 'en') save.settings.lang = s.lang;
    const control = JUMP_CONTROLS.find((c) => c === s.jumpControl);
    if (control) save.settings.jumpControl = control;
  }
  return save;
}

export type ClearOutcome = { save: SaveData; newlyUnlocked: StageId | null };

/** Unlocks the next stage and keeps the best rank (only overwritten when better). */
export function applyStageClear(save: SaveData, stage: StageId, rank: Rank): ClearOutcome {
  const bestRank = { ...save.bestRank };
  if (isBetterRank(rank, bestRank[stage])) bestRank[stage] = rank;

  const next = stage + 1;
  const newlyUnlocked = stage < LAST_STAGE && isStageId(next) && next > save.unlockedStage ? next : null;

  return {
    save: { ...save, bestRank, unlockedStage: newlyUnlocked ?? save.unlockedStage },
    newlyUnlocked,
  };
}
