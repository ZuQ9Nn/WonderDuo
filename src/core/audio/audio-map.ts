import { SFX_IDS, type SfxId } from './sfx';

// public/audio/audio.json: which audio file replaces which generated sound (docs/AUDIO.md).
export const MUSIC_SLOTS = ['title', 'stageSelect', 'characterSelect', 'settings', 'stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'boss', 'result'] as const;
export type MusicSlot = (typeof MUSIC_SLOTS)[number];

export type AudioEntry = { file: string; volume?: number }; // file: path under public/audio/, volume: 0..1
export type AudioMap = { bgm: Partial<Record<MusicSlot, AudioEntry>>; sfx: Partial<Record<SfxId, AudioEntry>> };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The file is edited by hand: bad entries are reported and skipped, never thrown. An empty string means "not replaced". */
export function parseAudioMap(text: string): { map: AudioMap; errors: string[] } {
  const map: AudioMap = { bgm: {}, sfx: {} };
  const errors: string[] = [];
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return { map, errors: [`not valid JSON (${String(e)})`] };
  }
  const read = <K extends string>(group: 'bgm' | 'sfx', ids: readonly K[], out: Partial<Record<K, AudioEntry>>): void => {
    const section = isRecord(json) ? json[group] : undefined;
    if (!isRecord(section)) return;
    for (const [name, value] of Object.entries(section)) {
      const id = ids.find((i) => i === name);
      const file = isRecord(value) ? value.file : value;
      const volume = isRecord(value) ? value.volume : undefined;
      if (!id) errors.push(`unknown name "${group}.${name}"`);
      else if (typeof file !== 'string') errors.push(`"${group}.${name}" needs a file name`);
      else if (file) out[id] = typeof volume === 'number' && volume >= 0 && volume <= 1 ? { file, volume } : { file };
    }
  };
  read('bgm', MUSIC_SLOTS, map.bgm);
  read('sfx', SFX_IDS, map.sfx);
  return { map, errors };
}
