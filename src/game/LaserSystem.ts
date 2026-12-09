import Phaser from 'phaser';
import { spikePhase } from '../core/spikes';
import type { ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { depthAt } from './PropsView';

const COLOR = 0xff3ad8;

type Fence = { left: number; right: number; y: number; shift: number; on: boolean; glow: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle };

/** The '!' rows of the map: each is a fence of light between two posts. It is too tall to jump over. */
export class LaserSystem {
  private readonly fences: Fence[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene, stage: ParsedStage) {
    const t = stage.tileSize;
    for (const row of [...new Set(stage.lasers.map((l) => l.y))]) {
      const xs = stage.lasers.filter((l) => l.y === row).map((l) => l.x);
      const left = Math.min(...xs) * t;
      const right = (Math.max(...xs) + 1) * t;
      const y = row * t + t / 2;
      for (const x of [left + 3, right - 3]) scene.add.rectangle(x, y - 5, 6, 16, 0x3a4058).setStrokeStyle(1, 0x1a1428).setDepth(depthAt(y + 3));
      this.fences.push({
        left, right, y, shift: this.fences.length * BALANCE.lasers.stagger, on: false,
        glow: scene.add.rectangle(left, y - 8, right - left, 6, COLOR).setOrigin(0, 0.5).setDepth(5).setVisible(false),
        core: scene.add.rectangle(left, y - 8, right - left, 2, 0xffffff).setOrigin(0, 0.5).setDepth(5).setVisible(false),
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const f of this.fences) {
      const phase = spikePhase(this.time, f.shift, BALANCE.lasers);
      f.on = phase === 'up';
      f.core.setVisible(f.on);
      f.glow.setVisible(f.on || (phase === 'warn' && Math.floor(this.time * 10) % 2 === 0)).setAlpha(f.on ? 0.8 : 0.35);
    }
  }

  hits(p: Vec2): boolean {
    return this.fences.some((f) => f.on && p.x >= f.left && p.x < f.right && Math.abs(p.y - f.y) < BALANCE.lasers.thickness);
  }
}
