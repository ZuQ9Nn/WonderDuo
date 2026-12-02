import Phaser from 'phaser';
import type { GameEvents, TypedEmitter } from '../core/events';
import { BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import type { HudData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Runs on top of Game. Phase 1: HUD band + pause button only. */
export class HudScene extends Phaser.Scene {
  private bus!: TypedEmitter<GameEvents>;

  constructor() {
    super(SceneKey.Hud);
  }

  init(data: HudData): void {
    this.bus = data.bus;
  }

  create(): void {
    setupWorldCamera(this);
    this.add.rectangle(0, 0, BASE_WIDTH, 40, 0x000000, 0.5).setOrigin(0);
    addButton(this, BASE_WIDTH - 26, 24, 'II', () => this.bus.emit('pause-requested', undefined), { width: 44 });
  }
}
