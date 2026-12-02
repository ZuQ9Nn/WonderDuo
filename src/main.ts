import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, RENDER_SCALE } from './game/render-scale';
import { SCENES } from './scenes';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: BASE_WIDTH * RENDER_SCALE,
  height: BASE_HEIGHT * RENDER_SCALE,
  backgroundColor: '#000000',
  render: {
    smoothPixelArt: true, // big pixels with smooth edges under camera zoom (docs/tech/R1-scaling.md)
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 3, // mouse + 2 fingers (stick + swipe)
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scene: SCENES,
};

const game = new Phaser.Game(config);

declare global {
  interface Window {
    __PHASER_GAME__?: Phaser.Game;
  }
}
if (import.meta.env.DEV) window.__PHASER_GAME__ = game; // used by playtest
