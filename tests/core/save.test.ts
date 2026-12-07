import { describe, expect, it } from 'vitest';
import { applyStageClear, defaultLang, defaultSave, parseSave } from '../../src/core/save';

describe('parseSave', () => {
  it('returns defaults for missing, broken or foreign data', () => {
    expect(parseSave(null, 'ja')).toEqual(defaultSave('ja'));
    expect(parseSave('{not json', 'en')).toEqual(defaultSave('en'));
    expect(parseSave('[1,2]', 'ja')).toEqual(defaultSave('ja'));
    expect(parseSave('{"version":2,"unlockedStage":3}', 'ja')).toEqual(defaultSave('ja'));
  });

  it('keeps valid fields and drops invalid ones', () => {
    const raw = JSON.stringify({
      version: 1,
      unlockedStage: 9,
      bestRank: { 1: 'S', 2: 'Z', 7: 'A' },
      settings: { bgm: false, sfx: 'no', lang: 'en' },
    });
    const save = parseSave(raw, 'ja');
    expect(save.unlockedStage).toBe(1);
    expect(save.bestRank).toEqual({ 1: 'S' });
    expect(save.settings).toEqual({ bgm: false, sfx: true, lang: 'en', jumpControl: 'doubletap', slowAim: false });
  });

  it('keeps a valid jump control and ignores an invalid one', () => {
    const make = (jumpControl: unknown) => JSON.stringify({ version: 1, settings: { jumpControl } });
    expect(parseSave(make('flick'), 'ja').settings.jumpControl).toBe('doubletap'); // the flick jump was dropped
    expect(parseSave(make('button'), 'ja').settings.jumpControl).toBe('button');
    expect(parseSave(make('swipe'), 'ja').settings.jumpControl).toBe('doubletap');
    expect(parseSave(JSON.stringify({ version: 1, settings: { slowAim: true } }), 'ja').settings.slowAim).toBe(true);
    expect(parseSave(JSON.stringify({ version: 1, settings: { slowAim: 'yes' } }), 'ja').settings.slowAim).toBe(false);
  });

  it('round-trips a saved value', () => {
    const save = { ...defaultSave('ja'), unlockedStage: 3 as const, bestRank: { 1: 'A' as const } };
    expect(parseSave(JSON.stringify(save), 'en')).toEqual(save);
  });
});

describe('applyStageClear', () => {
  it('unlocks the next stage once', () => {
    const first = applyStageClear(defaultSave('ja'), 1, 'B');
    expect(first.newlyUnlocked).toBe(2);
    expect(first.save.unlockedStage).toBe(2);
    const again = applyStageClear(first.save, 1, 'B');
    expect(again.newlyUnlocked).toBeNull();
  });

  it('only overwrites the best rank when better', () => {
    let save = applyStageClear(defaultSave('ja'), 1, 'A').save;
    save = applyStageClear(save, 1, 'B').save;
    expect(save.bestRank[1]).toBe('A');
    save = applyStageClear(save, 1, 'S').save;
    expect(save.bestRank[1]).toBe('S');
  });

  it('does not unlock past the last stage', () => {
    const save = { ...defaultSave('ja'), unlockedStage: 5 as const };
    expect(applyStageClear(save, 5, 'S').newlyUnlocked).toBeNull();
  });
});

describe('defaultLang', () => {
  it('uses Japanese only for ja-* browsers', () => {
    expect(defaultLang('ja-JP')).toBe('ja');
    expect(defaultLang('en-US')).toBe('en');
    expect(defaultLang(undefined)).toBe('en');
  });
});
