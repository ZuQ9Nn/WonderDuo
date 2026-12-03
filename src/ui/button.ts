import Phaser from 'phaser';
import { getAudio } from '../game/AudioPlayer';
import { UI } from './colors';
import { addLabel } from './text';

export type ButtonOptions = { width?: number; height?: number; enabled?: boolean };

/** Rectangle button; hit area is at least 44x44 (ART_BIBLE 5). Press feedback: GAME_FEEL 7. */
export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  options: ButtonOptions = {},
): Phaser.GameObjects.Container {
  const width = Math.max(44, options.width ?? 200);
  const height = Math.max(44, options.height ?? 44);
  const enabled = options.enabled ?? true;

  const bg = scene.add
    .rectangle(0, 0, width, height, enabled ? UI.button : UI.buttonDisabled)
    .setStrokeStyle(2, enabled ? UI.gold : UI.outline);
  const text = addLabel(scene, 0, 0, label, { color: enabled ? '#ffffff' : '#888888' });
  // Buttons are screen-fixed UI: children need their own scrollFactor for hit testing under a scrolling camera
  const button = scene.add.container(Math.round(x), Math.round(y), [bg, text]);
  for (const part of [button, bg, text]) part.setScrollFactor(0);

  if (enabled) {
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => button.setScale(0.95));
    bg.on('pointerout', () => button.setScale(1));
    bg.on('pointerup', () => {
      button.setScale(1);
      getAudio(scene).playSfx('click');
      onClick();
    });
  }
  return button;
}
