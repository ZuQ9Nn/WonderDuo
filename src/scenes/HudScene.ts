import Phaser from 'phaser';
import type { GameEvents, StickView, TypedEmitter } from '../core/events';
import { BALANCE } from '../data/balance';
import { BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import type { HudData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Runs on top of Game. Phase 2: HUD band, pause button, stick display. */
export class HudScene extends Phaser.Scene {
  private bus!: TypedEmitter<GameEvents>;
  private stickBase!: Phaser.GameObjects.Arc;
  private stickKnob!: Phaser.GameObjects.Arc;

  constructor() {
    super(SceneKey.Hud);
  }

  init(data: HudData): void {
    this.bus = data.bus;
  }

  create(): void {
    setupWorldCamera(this);
    this.add.rectangle(0, 0, BASE_WIDTH, BALANCE.hud.height, 0x000000, 0.5).setOrigin(0);
    addButton(this, BASE_WIDTH - 26, 24, 'II', () => this.bus.emit('pause-requested', undefined), { width: 44 });

    this.stickBase = this.add.circle(0, 0, BALANCE.stick.maxTilt, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35).setVisible(false);
    this.stickKnob = this.add.circle(0, 0, 14, 0xffffff, 0.4).setVisible(false);

    const off = this.bus.on('stick-changed', (view) => this.showStick(view));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  }

  private showStick(view: StickView): void {
    this.stickBase.setVisible(view.active).setPosition(view.center.x, view.center.y);
    this.stickKnob.setVisible(view.active).setPosition(view.center.x + view.knob.x, view.center.y + view.knob.y);
  }
}
