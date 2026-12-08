import { BootScene } from './BootScene';
import { CharacterSelectScene } from './CharacterSelectScene';
import { CutinScene } from './CutinScene';
import { DebugScene } from './DebugScene';
import { EndingScene } from './EndingScene';
import { GameOverScene } from './GameOverScene';
import { GameScene } from './GameScene';
import { HudScene } from './HudScene';
import { PauseScene } from './PauseScene';
import { ResultScene } from './ResultScene';
import { ShopScene } from './ShopScene';
import { SettingsScene } from './SettingsScene';
import { StageSelectScene } from './StageSelectScene';
import { TitleScene } from './TitleScene';

// Order = draw order: overlays must come after the scenes they cover
export const SCENES = [
  BootScene,
  TitleScene,
  SettingsScene,
  StageSelectScene,
  CharacterSelectScene,
  GameScene,
  HudScene,
  CutinScene,
  PauseScene,
  ShopScene,
  DebugScene,
  GameOverScene,
  EndingScene,
  ResultScene,
];
