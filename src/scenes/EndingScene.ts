import Phaser from 'phaser';
import { getAudio } from '../game/AudioPlayer';
import { goTo, leaveGame } from '../game/navigation';
import { setupWorldCamera } from '../game/render-scale';
import type { EndingData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

// The ending after the last boss, told in pictures only (GDD 7.9). Positions are in picture px
// (180x200, shown at 2x). A tap moves on to the next picture.
const ZOOM = 2;
const TOP = 120;
const FADE = 500;
const GUARD = 800; // ms before a tap counts, so the taps of the fight do not skip a picture

type Panel = { ms: number; play: () => void };

export class EndingScene extends Phaser.Scene {
  private session!: EndingData;
  private stageLayer!: Phaser.GameObjects.Container;
  private index = 0;
  private shownAt = 0;

  constructor() {
    super(SceneKey.Ending);
  }

  init(data: EndingData): void {
    this.session = data;
    this.index = 0;
  }

  create(): void {
    setupWorldCamera(this);
    getAudio(this).playBgm('title');
    // Opaque and interactive: hides the game and keeps taps from reaching the HUD
    this.add.rectangle(0, 0, 360, 640, 0x000000).setOrigin(0).setInteractive().on('pointerdown', () => this.skip());
    this.input.keyboard?.on('keydown-SPACE', () => this.skip());
    this.input.keyboard?.on('keydown-ENTER', () => this.skip());
    this.stageLayer = this.add.container(0, TOP).setScale(ZOOM);
    this.show();
  }

  private skip(): void {
    if (this.time.now - this.shownAt > GUARD) this.advance();
  }

  private advance(): void {
    this.index++;
    if (this.index < this.panels.length) this.show();
    else if ('preview' in this.session) leaveGame(this, SceneKey.StageSelect);
    else goTo(this, SceneKey.Result, this.session);
  }

  private show(): void {
    const panel = this.panels[this.index];
    if (!panel) return;
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.stageLayer.removeAll(true);
    this.shownAt = this.time.now;
    this.stageLayer.setAlpha(0);
    this.tweens.add({ targets: this.stageLayer, alpha: 1, duration: FADE });
    panel.play();
    this.time.delayedCall(panel.ms, () => this.advance());
  }

  // --- the pictures ---

  private readonly panels: Panel[] = [
    // 1. The old world: people in a living city
    {
      ms: 4500,
      play: () => {
        this.bg(0);
        this.walk(this.img('people', 0, -10, 172), 60, 172, 4500);
        this.walk(this.img('people', 1, 70, 176), 130, 176, 4500);
        this.walk(this.img('people', 2, 190, 170).setFlipX(true), 105, 170, 4500);
      },
    },
    // 2. It burned down
    {
      ms: 4000,
      play: () => {
        this.bg(1);
        for (let i = 0; i < 40; i++) {
          const ember = this.dot(Math.random() * 180, 60 + Math.random() * 140, 1, i % 3 ? 0xff8a2a : 0xfff1a8);
          this.tweens.add({ targets: ember, y: ember.y - 60, x: ember.x + 15, alpha: 0, duration: 1200 + Math.random() * 1500, repeat: -1 });
        }
        this.flash(200);
        this.cameras.main.shake(900, 0.012);
      },
    },
    // 3. The laboratory: one man grows monsters in glass
    {
      ms: 5000,
      play: () => {
        this.bg(2);
        this.float(this.sprite('slime', 40, 105).play('slime-move'));
        this.float(this.sprite('wolf', 90, 100).play('wolf-move'));
        this.float(this.sprite('ogre', 140, 100).play('ogre-move'));
        this.bubbles([40, 90, 140]);
        this.walk(this.img('people', 0, -10, 178), 66, 178, 2500);
      },
    },
    // 4. Two people and two animals become the two heroes
    {
      ms: 6500,
      play: () => {
        this.bg(2);
        const woman = this.img('people', 1, 40, 108);
        const man = this.img('people', 2, 140, 108);
        const tiger = this.img('beasts', 0, 40, 168);
        const dragon = this.img('beasts', 1, 140, 168);
        this.bubbles([40, 140]);
        this.img('people', 0, 90, 178);
        this.tweens.add({ targets: [tiger, dragon], y: 108, alpha: 0.5, duration: 1800, delay: 1200 });
        this.time.delayedCall(3200, () => {
          this.flash(500);
          for (const gone of [woman, man, tiger, dragon]) gone.setVisible(false);
          this.float(this.sprite('hero_tiger', 40, 104));
          this.float(this.sprite('hero_dragon', 140, 104));
        });
      },
    },
    // 5. The man gives up his body to live for ever
    {
      ms: 6500,
      play: () => {
        this.bg(3);
        const body = this.img('people', 0, 52, 138).setAngle(-90);
        const armour = this.sprite('boss_mecha', 128, 118).setTint(0x30384a);
        const brain = this.sprite('boss_brain', 52, 128).setScale(0.35).setAlpha(0);
        this.time.delayedCall(1200, () => {
          this.flash(250);
          this.tweens.add({ targets: body, alpha: 0.25, duration: 800 });
          brain.setAlpha(1);
          this.tweens.add({ targets: brain, y: 60, duration: 1200 });
          this.tweens.add({ targets: brain, x: 128, y: 100, scale: 0.2, duration: 1200, delay: 1500 });
        });
        this.time.delayedCall(4200, () => {
          this.flash(250);
          brain.setVisible(false);
          armour.clearTint().play('mecha-idle');
        });
      },
    },
    // 6. In his broken room the two find their own design drawings
    {
      ms: 7500,
      play: () => {
        this.bg(4);
        const dragon = this.sprite('hero_dragon', 110, 168, 4);
        const tiger = this.sprite('hero_tiger', 70, 168, 4);
        this.time.delayedCall(800, () => this.plan(90, 45, 1, 'hero_tiger'));
        this.time.delayedCall(2600, () => this.plan(90, 108, 2, 'hero_dragon'));
        // ...and look at each other
        this.time.delayedCall(5000, () => {
          tiger.setFrame(8);
          dragon.setFrame(8).setFlipX(true);
        });
      },
    },
    // 7. Morning. They walk on together
    {
      ms: 8000,
      play: () => {
        this.bg(5);
        const sun = this.add.circle(90, 108, 16, 0xfff1a8);
        const halo = this.add.circle(90, 108, 26, 0xffb86a, 0.35);
        this.stageLayer.add([halo, sun]);
        this.tweens.add({ targets: [sun, halo], y: 55, duration: 7000 });
        for (const [key, anim, x] of [['hero_tiger', 'tiger-up', 76], ['hero_dragon', 'dragon-up', 104]] as const) {
          this.tweens.add({ targets: this.sprite(key, x, 188).play(anim), y: 128, x: x + (x < 90 ? 8 : -8), scale: 0.5, duration: 7500 });
        }
      },
    },
  ];

  // --- helpers ---

  private bg(frame: number): void {
    this.stageLayer.add(this.add.image(0, 0, 'end_bg', frame).setOrigin(0));
  }

  private img(key: string, frame: number, x: number, y: number): Phaser.GameObjects.Image {
    const o = this.add.image(x, y, key, frame);
    this.stageLayer.add(o);
    return o;
  }

  private sprite(key: string, x: number, y: number, frame = 0): Phaser.GameObjects.Sprite {
    const o = this.add.sprite(x, y, key, frame);
    this.stageLayer.add(o);
    return o;
  }

  private dot(x: number, y: number, r: number, color: number): Phaser.GameObjects.Arc {
    const o = this.add.circle(x, y, r, color);
    this.stageLayer.add(o);
    return o;
  }

  private walk(o: Phaser.GameObjects.Image, x: number, y: number, ms: number): void {
    this.tweens.add({ targets: o, x, duration: ms });
    this.tweens.add({ targets: o, y: y - 2, duration: 200, yoyo: true, repeat: Math.floor(ms / 400) - 1 });
  }

  private float(o: Phaser.GameObjects.Sprite): void {
    this.tweens.add({ targets: o, y: o.y + 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private bubbles(columns: number[]): void {
    for (const x of columns) {
      for (let i = 0; i < 5; i++) {
        const b = this.dot(x - 10 + Math.random() * 20, 145, 1, 0xd8fff0).setAlpha(0);
        this.tweens.add({ targets: b, y: 65, alpha: { from: 0.9, to: 0.2 }, duration: 2200, delay: i * 430, repeat: -1 });
      }
    }
  }

  private flash(ms: number): void {
    const white = this.add.rectangle(0, 0, 180, 200, 0xffffff).setOrigin(0);
    this.stageLayer.add(white);
    this.tweens.add({ targets: white, alpha: 0, duration: ms, onComplete: () => white.destroy() });
  }

  /** A drawing slides up: a human, an animal, and what came out of the two. */
  private plan(x: number, y: number, person: number, hero: string): void {
    // A pale disc behind each figure keeps its colours and face readable on the blue paper
    const disc = (dx: number): Phaser.GameObjects.Arc => this.dot(x + dx, y - 4, 11, 0xcfe8ff);
    const parts = [
      this.img('end_plan', 0, x, y),
      disc(-32),
      disc(-5),
      this.img('people', person, x - 32, y - 4),
      this.img('beasts', person - 1, x - 5, y - 4),
      this.img(hero, 0, x + 28, y - 2),
    ];
    for (const p of parts) {
      p.setAlpha(0);
      this.tweens.add({ targets: p, alpha: 1, y: { from: p.y + 12, to: p.y }, duration: 600 });
    }
  }
}
