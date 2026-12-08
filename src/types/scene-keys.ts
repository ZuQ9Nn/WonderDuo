export const SceneKey = {
  Boot: 'Boot',
  Title: 'Title',
  Settings: 'Settings',
  StageSelect: 'StageSelect',
  CharacterSelect: 'CharacterSelect',
  Game: 'Game',
  Hud: 'Hud',
  Cutin: 'Cutin',
  Pause: 'Pause',
  Shop: 'Shop',
  Debug: 'Debug',
  GameOver: 'GameOver',
  Ending: 'Ending',
  Result: 'Result',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];
