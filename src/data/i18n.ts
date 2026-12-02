import type { Lang } from '../core/types';

// All on-screen text lives here (DETAILED_DESIGN 15). `ja` defines the keys.
const ja = {
  title_tap: '画面をタップしてスタート',
  settings: '設定',
  bgm: 'BGM',
  sfx: '効果音',
  language: '言語',
  on: 'ON',
  off: 'OFF',
  lang_name: '日本語',
  close: '閉じる',
  credits_font: 'フォント: DotGothic16 (OFL 1.1)',
  stage_select: 'ステージ選択',
  stage_label: 'ステージ{n}',
  stage_name_1: '森の奥',
  stage_name_2: '荒廃した村',
  stage_name_3: '荒廃した街',
  stage_name_4: '荒廃したビル街',
  stage_name_5: '荒廃した未来の街',
  best_rank: '最高評価 {rank}',
  unlocked: 'ロック解除!',
  character_select: 'キャラクター選択',
  char_dragon: '竜人',
  char_dragon_desc: '攻撃力が高い\n移動が遅い',
  char_tiger: '白虎',
  char_tiger_desc: '攻撃力が低い\n移動が速い',
  back: '戻る',
  pause: 'ポーズ',
  resume: '続ける',
  quit: 'ゲームをやめる',
  to_stage_select: 'ステージ選択へ',
  to_character_select: 'キャラ選択へ',
  retry: 'もう一度',
  game_over: 'ゲームオーバー',
  result: 'ステージクリア',
  result_hearts: '残りのハート',
  result_kills: '倒した敵',
  result_coins: '取ったコイン',
  rank: '評価',
  next: '次へ',
  hint_hearts: 'ハートを3個以上残そう',
  hint_kills: '敵を7割以上倒そう',
  hint_coins: 'コインを7割以上取ろう',
  debug_clear: '[DEBUG] クリア',
  debug_game_over: '[DEBUG] ゲームオーバー',
} as const;

export type TextKey = keyof typeof ja;

const en: Record<TextKey, string> = {
  title_tap: 'Tap to start',
  settings: 'Settings',
  bgm: 'Music',
  sfx: 'Sound',
  language: 'Language',
  on: 'ON',
  off: 'OFF',
  lang_name: 'English',
  close: 'Close',
  credits_font: 'Font: DotGothic16 (OFL 1.1)',
  stage_select: 'Select Stage',
  stage_label: 'Stage {n}',
  stage_name_1: 'Deep Forest',
  stage_name_2: 'Ruined Village',
  stage_name_3: 'Ruined Town',
  stage_name_4: 'Ruined City',
  stage_name_5: 'Ruined Future City',
  best_rank: 'Best {rank}',
  unlocked: 'Unlocked!',
  character_select: 'Select Character',
  char_dragon: 'Dragonkin',
  char_dragon_desc: 'Strong attack\nSlow movement',
  char_tiger: 'White Tiger',
  char_tiger_desc: 'Weak attack\nFast movement',
  back: 'Back',
  pause: 'Pause',
  resume: 'Resume',
  quit: 'Quit',
  to_stage_select: 'Stage Select',
  to_character_select: 'Character Select',
  retry: 'Retry',
  game_over: 'Game Over',
  result: 'Stage Clear',
  result_hearts: 'Hearts left',
  result_kills: 'Enemies defeated',
  result_coins: 'Coins collected',
  rank: 'Rank',
  next: 'Next',
  hint_hearts: 'Keep 3 or more hearts',
  hint_kills: 'Defeat 70% of enemies',
  hint_coins: 'Collect 70% of coins',
  debug_clear: '[DEBUG] Clear',
  debug_game_over: '[DEBUG] Game Over',
};

export const TEXT: Record<Lang, Record<TextKey, string>> = { ja, en };

export function translate(lang: Lang, key: TextKey, vars: Record<string, string | number> = {}): string {
  return TEXT[lang][key].replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match));
}

/** Every character the game can display, used to preload font subsets. */
export function allText(): string {
  return Object.values(TEXT).flatMap((table) => Object.values(table)).join('') + '0123456789/%×SAB';
}
