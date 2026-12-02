import { describe, expect, it } from 'vitest';
import { TEXT, translate } from '../../src/data/i18n';

describe('i18n', () => {
  it('has the same keys and no empty strings in every language', () => {
    const jaKeys = Object.keys(TEXT.ja).sort();
    expect(Object.keys(TEXT.en).sort()).toEqual(jaKeys);
    for (const table of Object.values(TEXT)) {
      for (const value of Object.values(table)) expect(value.length).toBeGreaterThan(0);
    }
  });

  it('fills placeholders and leaves unknown ones', () => {
    expect(translate('ja', 'stage_label', { n: 2 })).toBe('ステージ2');
    expect(translate('en', 'best_rank')).toBe('Best {rank}');
  });
});
