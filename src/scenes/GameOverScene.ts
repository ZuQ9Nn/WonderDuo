import Phaser from 'phaser';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { leaveGame } from '../game/navigation';
import { setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import type { CharacterSelectData, GameData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

export class GameOverScene extends Phaser.Scene {
  private session!: GameData;

  constructor() {
    super(SceneKey.GameOver);
  }

  init(data: GameData): void {
    this.session = data;
  }

  create(): void {
    setupWorldCamera(this);
    getAudio(this).stopBgm();
    getAudio(this).playSfx('gameOver');
    const toCharacter: CharacterSelectData = { stage: this.session.stage };
    const panel = addModal(this, 280, 340);
    panel.add([
      addLabel(this, 0, -124, tr(this, 'game_over'), { size: 'heading', color: '#ff4d4d' }),
      addButton(this, 0, -52, tr(this, 'retry'), () => leaveGame(this, SceneKey.Game, this.session), { width: 220 }),
      addButton(this, 0, 8, tr(this, 'to_character_select'), () => leaveGame(this, SceneKey.CharacterSelect, toCharacter), { width: 220 }),
      addButton(this, 0, 68, tr(this, 'to_stage_select'), () => leaveGame(this, SceneKey.StageSelect), { width: 220 }),
      addButton(this, 0, 128, tr(this, 'quit'), () => leaveGame(this, SceneKey.Title), { width: 220 }),
    ]);
  }
}
