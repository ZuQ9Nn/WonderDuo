import Phaser from 'phaser';
import type { CharacterId, StageId } from '../core/types';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { goTo } from '../game/navigation';
import { BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addLabel } from '../ui/text';
import type { CharacterSelectData, GameData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';
import { artScale } from '../game/art';

// Placeholder portrait colors (ART_BIBLE 3.2)
const PORTRAIT: Record<CharacterId, { color: number; x: number }> = {
  dragon: { color: 0x2a9d8f, x: 95 },
  tiger: { color: 0xeeeeee, x: 265 },
};

export class CharacterSelectScene extends Phaser.Scene {
  private stage: StageId = 1;

  constructor() {
    super(SceneKey.CharacterSelect);
  }

  init(data: CharacterSelectData): void {
    this.stage = data.stage;
  }

  create(): void {
    setupWorldCamera(this, true);
    getAudio(this).playBgm('characterSelect');
    addLabel(this, BASE_WIDTH / 2, 48, tr(this, 'character_select'), { size: 'heading' });
    addLabel(this, BASE_WIDTH / 2, 96, `${tr(this, 'stage_label', { n: this.stage })} ${tr(this, `stage_name_${this.stage}`)}`, {
      color: UI.goldText,
    });

    for (const id of ['dragon', 'tiger'] as const) this.addCard(id);

    addButton(this, BASE_WIDTH / 2, 600, tr(this, 'back'), () => goTo(this, SceneKey.StageSelect), { width: 160 });
  }

  private addCard(id: CharacterId): void {
    const { color, x } = PORTRAIT[id];
    const y = 320;
    const card = this.add.rectangle(x, y, 156, 320, UI.button).setStrokeStyle(2, UI.gold);
    this.add.rectangle(x, y - 64, 104, 136, color, 0.35).setStrokeStyle(2, UI.outline);
    const portrait = id === 'dragon' ? 'portrait_dragon' : 'portrait_tiger'; // a front pose drawn for this card (not a walk frame)
    this.add.image(x, y - 64, portrait).setScale(artScale(portrait));
    addLabel(this, x, y + 32, tr(this, id === 'dragon' ? 'char_dragon' : 'char_tiger'), { color: UI.goldText });
    addLabel(this, x, y + 96, tr(this, id === 'dragon' ? 'char_dragon_desc' : 'char_tiger_desc'));

    const data: GameData = { stage: this.stage, character: id };
    card.setInteractive({ useHandCursor: true });
    card.on('pointerup', () => goTo(this, SceneKey.Game, data));
  }
}
