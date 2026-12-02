import Phaser from 'phaser';
import type { Settings } from '../core/save';
import { tr } from '../game/i18n';
import { setupWorldCamera } from '../game/render-scale';
import { getSave, setSave } from '../game/save-store';
import { addButton } from '../ui/button';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import { SceneKey } from '../types/scene-keys';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Settings);
  }

  create(): void {
    setupWorldCamera(this);
    const panel = addModal(this, 300, 380);
    const { settings } = getSave(this);
    const onOff = (value: boolean) => tr(this, value ? 'on' : 'off');

    panel.add([
      addLabel(this, 0, -150, tr(this, 'settings'), { size: 'heading' }),
      addLabel(this, -70, -84, tr(this, 'bgm')),
      addButton(this, 70, -84, onOff(settings.bgm), () => this.applySettings({ bgm: !settings.bgm }), { width: 120 }),
      addLabel(this, -70, -28, tr(this, 'sfx')),
      addButton(this, 70, -28, onOff(settings.sfx), () => this.applySettings({ sfx: !settings.sfx }), { width: 120 }),
      addLabel(this, -70, 28, tr(this, 'language')),
      addButton(this, 70, 28, tr(this, 'lang_name'), () => this.changeLanguage(), { width: 120 }),
      addButton(this, 0, 104, tr(this, 'close'), () => this.close(), { width: 160 }),
      addLabel(this, 0, 160, tr(this, 'credits_font'), { color: '#888888' }),
    ]);
  }

  private applySettings(change: Partial<Settings>): void {
    const save = getSave(this);
    setSave(this, { ...save, settings: { ...save.settings, ...change } });
    this.scene.restart();
  }

  private changeLanguage(): void {
    const save = getSave(this);
    setSave(this, { ...save, settings: { ...save.settings, lang: save.settings.lang === 'ja' ? 'en' : 'ja' } });
    // Restart Title so its text is redrawn in the new language; it reopens this modal
    this.scene.start(SceneKey.Title, { openSettings: true });
  }

  private close(): void {
    this.scene.resume(SceneKey.Title);
    this.scene.stop();
  }
}
