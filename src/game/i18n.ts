import Phaser from 'phaser';
import { translate, type TextKey } from '../data/i18n';
import { getSave } from './save-store';

export function tr(scene: Phaser.Scene, key: TextKey, vars?: Record<string, string | number>): string {
  return translate(getSave(scene).settings.lang, key, vars);
}
