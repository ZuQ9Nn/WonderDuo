import Phaser from 'phaser';
import { FONT_FAMILY, FONT_SIZE } from '../game/fonts';
import { RENDER_SCALE } from '../game/render-scale';

export type TextOptions = { size?: keyof typeof FONT_SIZE; color?: string; align?: 'left' | 'center' | 'right' };

/** Text in the pixel font, rendered at canvas resolution so it stays sharp under camera zoom. */
export function addLabel(scene: Phaser.Scene, x: number, y: number, text: string, options: TextOptions = {}): Phaser.GameObjects.Text {
  return scene.add
    .text(Math.round(x), Math.round(y), text, {
      fontFamily: FONT_FAMILY,
      fontSize: `${FONT_SIZE[options.size ?? 'body']}px`,
      color: options.color ?? '#ffffff',
      align: options.align ?? 'center',
    })
    .setResolution(RENDER_SCALE)
    .setOrigin(0.5);
}
