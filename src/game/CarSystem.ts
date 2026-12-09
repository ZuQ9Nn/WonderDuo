import Phaser from 'phaser';
import { carAt } from '../core/cars';
import type { ParsedStage } from '../core/stage-parser';
import type { Vec2 } from '../core/types';
import { BALANCE } from '../data/balance';
import { TILE } from './art';
import { depthAt } from './PropsView';

type Lane = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  dir: 1 | -1;
  shift: number;
  car: Phaser.GameObjects.Image;
  warn: Phaser.GameObjects.Rectangle;
};

/** The '-' roads of the map: adjacent rows form one lane that a runaway car crosses now and then. */
export class CarSystem {
  private readonly lanes: Lane[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene, stage: ParsedStage, texture: string) {
    const t = stage.tileSize;
    const rows = [...new Set(stage.roads.map((r) => r.y))].sort((a, b) => a - b);
    for (const { x, y } of stage.roads) {
      scene.add.image(x * t, y * t, texture, rows.includes(y - 1) ? TILE.road[1] : TILE.road[0]).setOrigin(0, 0).setDepth(-9);
    }
    for (const first of rows.filter((y) => !rows.includes(y - 1))) {
      let last = first;
      while (rows.includes(last + 1)) last++;
      const xs = stage.roads.filter((r) => r.y >= first && r.y <= last).map((r) => r.x);
      const left = Math.min(...xs) * t;
      const right = (Math.max(...xs) + 1) * t;
      const top = first * t;
      const bottom = (last + 1) * t;
      const i = this.lanes.length;
      const dir = i % 2 ? -1 : 1;
      this.lanes.push({
        left, right, top, bottom, dir,
        shift: i * BALANCE.cars.stagger,
        car: scene.add.image(left, (top + bottom) / 2 - 4, 'car', i % 2).setDepth(depthAt(bottom)).setFlipX(dir < 0).setVisible(false),
        warn: scene.add.rectangle(left, top, right - left, bottom - top, 0xff2a2a, 0.3).setOrigin(0, 0).setDepth(-8).setVisible(false),
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    const p = BALANCE.cars;
    for (const l of this.lanes) {
      const travel = l.right - l.left + p.length;
      const { warn, progress } = carAt(this.time, l.shift, travel, p);
      l.warn.setVisible(warn && Math.floor(this.time * 8) % 2 === 0);
      l.car.setVisible(progress !== null);
      if (progress !== null) l.car.x = (l.dir > 0 ? l.left : l.right) + l.dir * (progress * travel - p.length / 2);
    }
  }

  /** True when a car is running over this point. */
  hits(p: Vec2): boolean {
    return this.lanes.some((l) => l.car.visible && p.y >= l.top && p.y < l.bottom && Math.abs(p.x - l.car.x) < BALANCE.cars.length / 2);
  }
}
