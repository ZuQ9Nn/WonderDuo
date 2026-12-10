import Phaser from 'phaser';
import { cellAt, type ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { artScale } from './art';

// Standing scenery and front-to-back sorting (docs/tech/R15-depth.md).

/** Draw depth of something standing at `y`: lower on the screen = in front. Stays between 3 and 3.4 on a 2500 px map. */
export const depthAt = (y: number): number => 3 + y * 1e-4;
/** Items lie on the floor but must never hide under a prop. */
export const ITEM_DEPTH = 3.45;

const FADE_ALPHA = 0.45;

/** One standing prop with its base on the bottom edge of the wall cell. */
export function addProp(scene: Phaser.Scene, key: string, at: Vec2, tileSize: number, variant: number): Phaser.GameObjects.Image {
  const base = at.y + tileSize / 2;
  return scene.add.image(at.x, base, key, variant % 3).setOrigin(0.5, 1).setScale(artScale(key)).setDepth(depthAt(base));
}

export class PropsView {
  private readonly props: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, stage: ParsedStage, key: string) {
    const t = stage.tileSize;
    for (let row = 0; row < stage.rows; row++) {
      for (let col = 0; col < stage.cols; col++) {
        if (cellAt(stage, col, row) !== 'wall') continue;
        this.props.push(addProp(scene, key, { x: (col + 0.5) * t, y: (row + 0.5) * t }, t, (col * 7 + row * 3) >> 1));
      }
    }
  }

  /**
   * Only the props inside `view` are drawn (there are hundreds on a map), and one turns see-through while somebody
   * stands behind it.
   */
  update(actors: readonly Vec2[], view: Phaser.Geom.Rectangle): void {
    for (const p of this.props) {
      const seen = p.y > view.top && p.y - p.displayHeight < view.bottom && p.x > view.left - p.displayWidth && p.x < view.right + p.displayWidth;
      p.setVisible(seen);
      if (!seen) continue;
      const hides = actors.some((a) => Math.abs(a.x - p.x) < 13 && a.y < p.y - 8 && a.y > p.y - p.displayHeight);
      p.setAlpha(hides ? FADE_ALPHA : 1);
    }
  }
}
