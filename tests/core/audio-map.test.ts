import { describe, expect, it } from 'vitest';
import { MUSIC_SLOTS, parseAudioMap } from '../../src/core/audio/audio-map';
import { SFX_IDS } from '../../src/core/audio/sfx';
import shipped from '../../public/audio/audio.json?raw';

describe('audio.json', () => {
  it('shipped file is valid and lists every replaceable sound', () => {
    expect(parseAudioMap(shipped).errors).toEqual([]);
    const json = JSON.parse(shipped) as { bgm: object; sfx: object };
    expect(Object.keys(json.bgm).sort()).toEqual([...MUSIC_SLOTS].sort());
    expect(Object.keys(json.sfx).sort()).toEqual([...SFX_IDS].sort());
  });

  it('reads names and volumes, skips empty and bad entries', () => {
    const { map, errors } = parseAudioMap('{"bgm":{"title":"bgm/a.mp3","boss":"","tittle":"x.mp3"},"sfx":{"coin":{"file":"se/c.wav","volume":0.3},"hit":5}}');
    expect(map).toEqual({ bgm: { title: { file: 'bgm/a.mp3' } }, sfx: { coin: { file: 'se/c.wav', volume: 0.3 } } });
    expect(errors).toHaveLength(2);
  });

  it('broken JSON is reported, not thrown', () => {
    expect(parseAudioMap('{"bgm":{},}').errors).toHaveLength(1);
  });
});
