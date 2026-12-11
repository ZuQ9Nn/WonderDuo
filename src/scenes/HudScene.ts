import Phaser from 'phaser';
import type { GameEvents, StickView, TypedEmitter } from '../core/events';
import type { CharacterId } from '../core/types';
import type { BossId } from '../data/bosses';
import { BALANCE } from '../data/balance';
import { BASE_HEIGHT, BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { FACE_ICON, JUMP_BUTTON } from '../game/input/zones';
import { tr } from '../game/i18n';
import { addLabel } from '../ui/text';
import type { HudData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';
import { artScale } from '../game/art';

/** Runs on top of Game. Phase 2: HUD band, pause button, stick display. */
export class HudScene extends Phaser.Scene {
  private bus!: TypedEmitter<GameEvents>;
  private initial = { half: 10, max: 10 };
  private hearts!: Phaser.GameObjects.Container;
  private heartImages: Phaser.GameObjects.Image[] = [];
  private coinText!: Phaser.GameObjects.Text;
  private initialCoins = 0;
  private showJumpButton = false;
  private character: CharacterId = 'tiger';
  private gaugeBar!: Phaser.GameObjects.Graphics;
  private crystalImages: Phaser.GameObjects.Image[] = [];
  private formBar!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Image;
  private slashPips!: Phaser.GameObjects.Graphics;
  private faceGlow!: Phaser.GameObjects.Arc;
  private glowTween: Phaser.Tweens.Tween | null = null;
  jumpButton?: Phaser.GameObjects.Arc; // only in 'button' jump mode
  private stickBase!: Phaser.GameObjects.Arc;
  private stickKnob!: Phaser.GameObjects.Arc;
  private bossBar!: Phaser.GameObjects.Graphics;
  private edge!: Phaser.GameObjects.Rectangle;
  private pulse: Phaser.Tweens.Tween | null = null;

  constructor() {
    super(SceneKey.Hud);
  }

  init(data: HudData): void {
    this.bus = data.bus;
    this.initial = data.hearts;
    this.initialCoins = data.coins;
    this.showJumpButton = data.jumpButton;
    this.character = data.character;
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

    this.createFaceIcon(); // before the gauges: drawing the gauge toggles the icon's glow
    this.createGauges();
    this.slashPips = this.add.graphics();
    this.drawSlashPips(1, 1); // every run starts at tier 1 with a full stock

    this.stickBase = this.add.circle(0, 0, BALANCE.stick.maxTilt, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35).setVisible(false);
    this.stickKnob = this.add.circle(0, 0, 14, 0xffffff, 0.4).setVisible(false);

    this.hearts = this.add.container(0, 0);
    this.drawHearts(this.initial.half, this.initial.max);

    // Coin counter: right side of the band, left of the pause button
    this.add.image(BASE_WIDTH - 98, 20, 'hud_coin').setScale(artScale('hud_coin'));
    this.coinText = addLabel(this, BASE_WIDTH - 60, 20, String(this.initialCoins), { align: 'right' }).setOrigin(1, 0.5);

    // GAME_FEEL 2.6: the screen edge flashes red for 0.2 s when the player is hurt
    this.edge = this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT).setOrigin(0).setStrokeStyle(10, 0xff2a2a).setAlpha(0).setDepth(900);
    const offDamaged = this.bus.on('player-damaged', () => {
      this.tweens.killTweensOf(this.edge);
      this.edge.setAlpha(0.8);
      this.tweens.add({ targets: this.edge, alpha: 0, duration: BALANCE.fx.hurt.edgeFlash * 1000 });
    });
    this.bossBar = this.add.graphics();
    const offBossIntro = this.bus.on('boss-intro', ({ id }) => this.showBossBand(id));
    const offBossHp = this.bus.on('boss-hp-changed', ({ hp, max }) => this.drawBossBar(hp, max));
    const offBossEnd = this.bus.on('boss-ended', () => this.bossBar.clear());
    // Where the SHOP is when it is off screen: a blinking arrow with a label at the top or bottom edge
    const marker = this.add.container(BASE_WIDTH / 2, 0).setVisible(false).setDepth(800);
    const arrow = this.add.image(0, 0, 'hint_arrow').setScale(artScale('hint_arrow'));
    marker.add([arrow, addLabel(this, 0, 22, tr(this, 'shop'), { color: '#ffcc33' })]);
    const blink = this.tweens.add({ targets: marker, alpha: 0.35, duration: 300, yoyo: true, repeat: -1 });
    const offShopHint = this.bus.on('shop-hint', ({ dir }) => {
      marker.setVisible(dir !== null);
      if (dir === 'up') marker.setY(70);
      if (dir === 'down') marker.setY(BASE_HEIGHT - 150);
      arrow.setFlipY(dir === 'up'); // the art points down; flip it to point at the pad above
    });
    const offStick = this.bus.on('stick-changed', (view) => this.showStick(view));
    const offHearts = this.bus.on('hearts-changed', ({ half, max }) => this.drawHearts(half, max));
    const offGauge = this.bus.on('special-gauge-changed', ({ value, full }) => this.drawGauge(value, full));
    const offCrystals = this.bus.on('crystals-changed', ({ count }) => this.drawCrystals(count));
    const offForm = this.bus.on('transform-changed', ({ left }) => {
      this.drawFormBar(left);
      if (this.face.texture.has('1')) this.face.setFrame(left > 0 ? 1 : 0); // the beast face while transformed
    });
    const offCoins = this.bus.on('coins-changed', ({ total }) => this.setCoins(total));
    const offSlash = this.bus.on('slash-stock-changed', ({ stock, max }) => this.drawSlashPips(stock, max));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offCoins();
      offSlash();
      offDamaged();
      this.pulse?.stop();
      blink.stop();
      offShopHint();
      this.heartImages = [];
      this.crystalImages = [];
      offBossIntro();
      offBossHp();
      offBossEnd();
      offGauge();
      offCrystals();
      offForm();
      this.glowTween?.stop();
      offStick();
      offHearts();
    });
  }

  /** The boss's name band: in 0.3 s, shown 1.2 s, out 0.5 s (GAME_FEEL 4.3). */
  private showBossBand(id: BossId): void {
    const band = this.add.rectangle(0, 200, BASE_WIDTH, 44, 0x000000, 0.7).setOrigin(0);
    const name = addLabel(this, BASE_WIDTH / 2, 222, tr(this, `boss_${id}`), { size: 'heading', color: '#ff6a6a' });
    const parts = [band, name];
    for (const p of parts) p.setAlpha(0);
    this.tweens.chain({
      targets: parts,
      tweens: [
        { alpha: 1, duration: 300 },
        { alpha: 1, duration: 1200 },
        { alpha: 0, duration: 500, onComplete: () => parts.forEach((p) => p.destroy()) },
      ],
    });
  }

  /** A thin HP bar under the top band while a boss is on the field. */
  private drawBossBar(hp: number, max: number): void {
    const g = this.bossBar.clear();
    g.fillStyle(0x3a2a3a).fillRect(80, 44, 200, 5);
    g.fillStyle(0xff4d4d).fillRect(80, 44, 200 * Math.max(0, hp / max), 5);
    g.lineStyle(1, 0x1a1428).strokeRect(80.5, 44.5, 199, 4);
  }

  /** One heart or less: the hearts pulse at 3 Hz (GAME_FEEL 2.6). */
  private setLowPulse(on: boolean): void {
    if (on && !this.pulse) {
      this.pulse = this.tweens.add({ targets: this.hearts, alpha: 0.35, duration: 1000 / 6, yoyo: true, repeat: -1 }); // 3 full cycles per second
    } else if (!on && this.pulse) {
      this.pulse.stop();
      this.pulse = null;
      this.hearts.setAlpha(1);
    }
  }

  /** Hearts in the top-left, one per 2 halves: full / half / empty frames of hud_hearts (ART_BIBLE 3.1). */
  private drawHearts(half: number, max: number): void {
    this.setLowPulse(half <= BALANCE.fx.lowHalfHearts);
    const count = Math.ceil(max / 2);
    while (this.heartImages.length < count) {
      const img = this.add.image(8 + this.heartImages.length * 16, 8, 'hud_hearts', 0).setOrigin(0).setScale(artScale('hud_hearts'));
      this.hearts.add(img);
      this.heartImages.push(img);
    }
    this.heartImages.forEach((img, i) => {
      const fill = Math.max(0, Math.min(2, half - i * 2)); // 0, 1 (half) or 2 (full)
      img.setVisible(i < count).setFrame(fill === 2 ? 0 : fill === 1 ? 1 : 2);
    });
  }

  // Special gauge (8, 26) 100x6, crystals from (116, 22), transformation time bar (116, 36) -- DETAILED_DESIGN 14
  private createGauges(): void {
    this.gaugeBar = this.add.graphics();
    this.formBar = this.add.graphics();
    this.drawGauge(0, false);
    this.drawCrystals(0);
  }

  private drawGauge(value: number, full: boolean): void {
    const g = this.gaugeBar.clear();
    g.fillStyle(0x3a2a3a).fillRect(8, 26, 100, 6);
    g.fillStyle(full ? 0xfff1a8 : 0xffcc33).fillRect(8, 26, value, 6);
    g.lineStyle(1, 0x1a1428).strokeRect(8.5, 26.5, 99, 5);
    this.setFaceGlow(full);
  }

  /** Beast crystals: three diamonds, purple when held (ART_BIBLE 3.1), grey when empty. */
  private drawCrystals(count: number): void {
    while (this.crystalImages.length < 3) this.crystalImages.push(this.add.image(122 + this.crystalImages.length * 14, 28, 'hud_crystals', 1).setScale(artScale('hud_crystals')));
    this.crystalImages.forEach((img, i) => img.setFrame(i < count ? 0 : 1));
  }

  /** Slash stock (docs/tech/R7): a column of dots left of the face icon, filled = ready. */
  private drawSlashPips(stock: number, max: number): void {
    const g = this.slashPips.clear();
    const color = this.character === 'dragon' ? 0x4fd8ff : 0xfff1a8;
    for (let i = 0; i < max; i++) {
      const y = FACE_ICON.y + 20 - i * 14;
      g.fillStyle(i < stock ? color : 0x3a2a3a, i < stock ? 1 : 0.7).fillCircle(FACE_ICON.x - 46, y, 5);
      g.lineStyle(1, 0x1a1428).strokeCircle(FACE_ICON.x - 46, y, 5);
    }
  }

  /** Time left in the transformed form (20 s = full bar). */
  private drawFormBar(left: number): void {
    const g = this.formBar.clear();
    if (left <= 0) return;
    g.fillStyle(0x3a2a3a).fillRect(116, 36, 44, 3);
    g.fillStyle(0xb06cff).fillRect(116, 36, 44 * Math.min(1, left / BALANCE.gauge.transformTime), 3);
  }

  /** Face icon, bottom right: tap = special move. It glows and pulses (2 Hz) while the gauge is full. */
  private createFaceIcon(): void {
    this.faceGlow = this.add.circle(FACE_ICON.x, FACE_ICON.y, 33, 0xfff1a8, 0.5).setVisible(false);
    const face = this.add.image(FACE_ICON.x, FACE_ICON.y, this.character === 'dragon' ? 'face_dragon' : 'face_tiger');
    face.setScale(artScale(face.texture.key)).setInteractive({ useHandCursor: true });
    this.face = face;
    face.on('pointerdown', () => this.bus.emit('special-requested', undefined));
  }

  private setFaceGlow(on: boolean): void {
    this.faceGlow.setVisible(on);
    if (!on) {
      this.glowTween?.stop();
      this.glowTween = null;
    } else if (!this.glowTween) {
      this.glowTween = this.tweens.add({ targets: this.faceGlow, alpha: 0.15, duration: 250, yoyo: true, repeat: -1 }); // 2 Hz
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
