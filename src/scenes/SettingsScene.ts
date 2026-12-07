import Phaser from 'phaser';
import { JUMP_CONTROLS, type JumpControl, type Settings } from '../core/save';
import { getAudio } from '../game/AudioPlayer';
import { tr } from '../game/i18n';
import { setupWorldCamera } from '../game/render-scale';
import { getSave, setSave } from '../game/save-store';
import { addButton } from '../ui/button';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import { SceneKey } from '../types/scene-keys';

const JUMP_LABEL = { doubletap: 'jump_doubletap', button: 'jump_option_button' } as const satisfies Record<JumpControl, string>;

function nextJumpControl(current: JumpControl): JumpControl {
  return JUMP_CONTROLS[(JUMP_CONTROLS.indexOf(current) + 1) % JUMP_CONTROLS.length] ?? 'doubletap';
}

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Settings);
  }

  create(): void {
    setupWorldCamera(this);
    getAudio(this).playBgm('settings');
    const panel = addModal(this, 300, 496);
    const { settings } = getSave(this);
    const onOff = (value: boolean) => tr(this, value ? 'on' : 'off');

    panel.add([
      addLabel(this, 0, -196, tr(this, 'settings'), { size: 'heading' }),
      addLabel(this, -80, -116, tr(this, 'bgm')),
      addButton(this, 70, -116, onOff(settings.bgm), () => this.applySettings({ bgm: !settings.bgm }), { width: 130 }),
      addLabel(this, -80, -60, tr(this, 'sfx')),
      addButton(this, 70, -60, onOff(settings.sfx), () => this.applySettings({ sfx: !settings.sfx }), { width: 130 }),
      addLabel(this, -80, -4, tr(this, 'language')),
      addButton(this, 70, -4, tr(this, 'lang_name'), () => this.changeLanguage(), { width: 130 }),
      addLabel(this, -80, 52, tr(this, 'jump_control')),
      addButton(this, 70, 52, tr(this, JUMP_LABEL[settings.jumpControl]), () => this.applySettings({ jumpControl: nextJumpControl(settings.jumpControl) }), { width: 130 }),
      addLabel(this, -80, 108, tr(this, 'slow_aim')),
      addButton(this, 70, 108, onOff(settings.slowAim), () => this.applySettings({ slowAim: !settings.slowAim }), { width: 130 }),
      addButton(this, 0, 172, tr(this, 'close'), () => this.close(), { width: 160 }),
      addLabel(this, 0, 222, tr(this, 'credits_font'), { color: '#888888' }),
    ]);
  }

  private applySettings(change: Partial<Settings>): void {
    const save = getSave(this);
    const next = { ...save, settings: { ...save.settings, ...change } };
    setSave(this, next);
    getAudio(this).apply(next.settings); // BGM / sound effects switch at once
    this.scene.restart();
  }

  private changeLanguage(): void {
    const save = getSave(this);
    setSave(this, { ...save, settings: { ...save.settings, lang: save.settings.lang === 'ja' ? 'en' : 'ja' } });
    // Restart Title so its text is redrawn in the new language; it reopens this modal
    this.scene.start(SceneKey.Title, { openSettings: true });
  }

  private close(): void {
    getAudio(this).playBgm('title');
    this.scene.resume(SceneKey.Title);
    this.scene.stop();
  }
}
