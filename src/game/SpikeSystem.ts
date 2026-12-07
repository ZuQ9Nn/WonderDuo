import Phaser from 'phaser';
import { spikePhase, type SpikePhase } from '../core/spikes';
import type { ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { TILE } from './art';

const FRAME: Record<SpikePhase, number> = { down: TILE.spikes[0], warn: TILE.spikes[1], up: TILE.spikes[2] };
const BAND = 3; // rows that move together; the next band is half a cycle behind

/** The '^' floor of the map: spears that rise on a fixed rhythm. */
export class SpikeSystem {
  private readonly tiles = new Map<number, { view: Phaser.GameObjects.Image; shift: number; phase: SpikePhase }>();
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly stage: ParsedStage,
    texture: string,
  ) {
    const t = stage.tileSize;
    const p = BALANCE.spikes;
    for (const { x, y } of stage.spikes) {
      const view = scene.add.image(x * t, y * t, texture, FRAME.down).setOrigin(0, 0).setDepth(-9);
      this.tiles.set(y * stage.cols + x, { view, shift: Math.floor(y / BAND) % 2 ? (p.down + p.warn + p.up) / 2 : 0, phase: 'down' });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const tile of this.tiles.values()) {
      const phase = spikePhase(this.time, tile.shift, BALANCE.spikes);
      if (phase === tile.phase) continue;
      tile.phase = phase;
      tile.view.setFrame(FRAME[phase]);
    }
  }

  /** True while spears stick out of the floor at this point. */
  isUp(p: Vec2): boolean {
    const t = this.stage.tileSize;
    return this.tiles.get(Math.floor(p.y / t) * this.stage.cols + Math.floor(p.x / t))?.phase === 'up';
  }
}
