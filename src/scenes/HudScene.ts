import Phaser from 'phaser';
import type { GameEvents, StickView, TypedEmitter } from '../core/events';
import { BALANCE } from '../data/balance';
import { BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { JUMP_BUTTON } from '../game/input/zones';
import { tr } from '../game/i18n';
import { addLabel } from '../ui/text';
import type { HudData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

/** Runs on top of Game. Phase 2: HUD band, pause button, stick display. */
export class HudScene extends Phaser.Scene {
  private bus!: TypedEmitter<GameEvents>;
  private initial = { half: 10, max: 10 };
  private hearts!: Phaser.GameObjects.Graphics;
  private coinText!: Phaser.GameObjects.Text;
  private initialCoins = 0;
  private showJumpButton = false;
  jumpButton?: Phaser.GameObjects.Arc; // only in 'button' jump mode
  private stickBase!: Phaser.GameObjects.Arc;
  private stickKnob!: Phaser.GameObjects.Arc;

  constructor() {
    super(SceneKey.Hud);
  }

  init(data: HudData): void {
    this.bus = data.bus;
    this.initial = data.hearts;
    this.initialCoins = data.coins;
    this.showJumpButton = data.jumpButton;
  }

  create(): void {
    setupWorldCamera(this);
    this.add.rectangle(0, 0, BASE_WIDTH, BALANCE.hud.height, 0x000000, 0.5).setOrigin(0);
    addButton(this, BASE_WIDTH - 26, 24, 'II', () => this.bus.emit('pause-requested', undefined), { width: 44 });

    // Virtual JUMP button (right side, above the special-move icon); only when the setting asks for it.
    // Fires on press for a quick response.
    if (this.showJumpButton) {
      const jump = this.add.circle(JUMP_BUTTON.x, JUMP_BUTTON.y, JUMP_BUTTON.r - 4, 0x2a1f4a, 0.75).setStrokeStyle(2, 0xffcc33);
      jump.setInteractive({ useHandCursor: true });
      jump.on('pointerdown', () => {
        jump.setScale(0.92);
        this.bus.emit('jump-requested', undefined);
      });
      for (const ev of ['pointerup', 'pointerout']) jump.on(ev, () => jump.setScale(1));
      addLabel(this, JUMP_BUTTON.x, JUMP_BUTTON.y, tr(this, 'jump_button'), { color: '#ffcc33' });
      this.jumpButton = jump;
    }

    this.stickBase = this.add.circle(0, 0, BALANCE.stick.maxTilt, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35).setVisible(false);
    this.stickKnob = this.add.circle(0, 0, 14, 0xffffff, 0.4).setVisible(false);

    this.hearts = this.add.graphics();
    this.drawHearts(this.initial.half, this.initial.max);

    // Coin counter: right side of the band, left of the pause button
    this.add.circle(BASE_WIDTH - 98, 20, 5, 0xffcc33).setStrokeStyle(1, 0x1a1428);
    this.coinText = addLabel(this, BASE_WIDTH - 60, 20, String(this.initialCoins), { align: 'right' }).setOrigin(1, 0.5);

    const offStick = this.bus.on('stick-changed', (view) => this.showStick(view));
    const offHearts = this.bus.on('hearts-changed', ({ half, max }) => this.drawHearts(half, max));
    const offCoins = this.bus.on('coins-changed', ({ total }) => this.setCoins(total));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offCoins();
      offStick();
      offHearts();
    });
  }

  /** Hearts in the top-left, one per 2 halves (ART_BIBLE 3.1 red; empty = dark outline). */
  private drawHearts(half: number, max: number): void {
    const g = this.hearts.clear();
    for (let i = 0; i < Math.ceil(max / 2); i++) {
      const x = 8 + i * 16;
      const fill = Math.max(0, Math.min(2, half - i * 2)); // 0, 1 (half) or 2 (full)
      g.fillStyle(0x3a2a3a).fillRect(x, 8, 12, 11);
      if (fill >= 1) g.fillStyle(0xff4d4d).fillRect(x, 8, fill === 2 ? 12 : 6, 11);
      g.lineStyle(1, 0x1a1428).strokeRect(x + 0.5, 8.5, 11, 10);
    }
  }

  /** The number swells to 1.25x and settles (GAME_FEEL 5). */
  private setCoins(total: number): void {
    this.coinText.setText(String(total));
    this.tweens.killTweensOf(this.coinText);
    this.coinText.setScale(1.25);
    this.tweens.add({ targets: this.coinText, scale: 1, duration: 180 });
  }

  private showStick(view: StickView): void {
    this.stickBase.setVisible(view.active).setPosition(view.center.x, view.center.y);
    this.stickKnob.setVisible(view.active).setPosition(view.center.x + view.knob.x, view.center.y + view.knob.y);
  }
}
