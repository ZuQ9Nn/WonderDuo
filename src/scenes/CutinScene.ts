import Phaser from 'phaser';
import { getAudio } from '../game/AudioPlayer';
import { BASE_HEIGHT, BASE_WIDTH, setupWorldCamera } from '../game/render-scale';
import { BALANCE } from '../data/balance';
import type { CutinData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';
import { artScale } from '../game/art';

// The transformation cut-in (docs/tech/R14-transform-cutin.md): human -> half -> beast in a pulsing aura,
// then black. It follows the clock of the frozen Game, so pausing holds it too.
const AT = [0, 0.45, 0.9]; // s when each face appears
const FADE_AT = 1.55;
const PULSE = 0.27; // s
const CX = BASE_WIDTH / 2;
const CY = 290;
const LOOK = {
  tiger: { base: 0x1a0a2e, ray: 0x4a2a7a, aura: [0xd8942a, 0xffd866, 0xfff8e0] },
  dragon: { base: 0x04202a, ray: 0x0e5a62, aura: [0x1f9a8a, 0x5ae8c8, 0xe8fff8] },
} as const;

export class CutinScene extends Phaser.Scene {
  private session!: CutinData;
  private back!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Image;
  private bolt!: Phaser.GameObjects.Graphics;
  private white!: Phaser.GameObjects.Rectangle;
  private black!: Phaser.GameObjects.Rectangle;
  private stage = 0;

  constructor() {
    super(SceneKey.Cutin);
  }

  init(data: CutinData): void {
    this.session = data;
    this.stage = 0;
  }

  create(): void {
    setupWorldCamera(this);
    const full = (color: number) => this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, color).setOrigin(0);
    full(LOOK[this.session.character].base).setInteractive(); // opaque: taps do not reach the HUD
    this.back = this.add.graphics();
    this.bolt = this.add.graphics(); // smooth vector lightning (the pixel sprite looked jagged at this size)
    this.face = this.add.image(CX, CY, `cutin_${this.session.character}`, 0);
    this.white = full(0xffffff);
    this.black = full(0x000000).setAlpha(0);
  }

  override update(): void {
    const left = this.session.left();
    if (left <= 0) {
      this.scene.stop();
      return;
    }
    const t = BALANCE.gauge.transformFreeze - left;
    const stage = t >= AT[2]! ? 2 : t >= AT[1]! ? 1 : 0;
    if (stage !== this.stage) {
      this.stage = stage;
      this.face.setFrame(stage);
      if (stage === 2) getAudio(this).playSfx('bossIntro'); // the roar
    }
    const since = t - AT[stage]!;
    this.white.setAlpha(Math.max(0, 1 - since / 0.16));
    this.black.setAlpha(Phaser.Math.Clamp((t - FADE_AT) / 0.15, 0, 1));
    // The face jolts forward with each change, then keeps creeping closer
    const shake = stage > 0 && since < 0.2 ? Math.sin(t * 90) * 6 * (1 - since / 0.2) : 0;
    this.face.setScale((2.7 + Math.max(0, 0.5 - since * 4) + since * 0.15) * artScale(`cutin_${this.session.character}`)).setPosition(CX + shake, CY);
    this.drawBolts(t, stage === 2);
    this.drawBack(t, stage);
  }

  /** Two crackling bolts beside the beast face: glow, colour and a white core, re-shaped 12 times a second. */
  private drawBolts(t: number, on: boolean): void {
    const g = this.bolt.clear();
    if (!on) return;
    const look = LOOK[this.session.character];
    const seed = Math.floor(t * 12);
    [58, 302].forEach((x, i) => {
      if (Math.floor(t * 18 + i) % 3 === 0) return; // flicker
      const pts: Phaser.Math.Vector2[] = [];
      for (let k = 0; k <= 8; k++) {
        const off = (k % 2 ? 1 : -1) * (10 + 16 * Math.abs(Math.sin(k * 12.9898 + (seed + i * 7) * 78.233))); // zigzag
        pts.push(new Phaser.Math.Vector2(x + off, CY - 150 + k * 34));
      }
      for (const [w, color, a] of [[18, look.aura[1], 0.3], [9, 0xffe45a, 0.95], [3.5, 0xffffff, 1]] as const) {
        g.lineStyle(w, color, a).strokePoints(pts, false, false);
      }
    });
  }

  private drawBack(t: number, stage: number): void {
    const look = LOOK[this.session.character];
    const g = this.back.clear();
    // Turning rays of light
    g.fillStyle(look.ray, 0.8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.7;
      g.fillTriangle(CX, CY, CX + Math.cos(a) * 520, CY + Math.sin(a) * 520, CX + Math.cos(a + 0.2) * 520, CY + Math.sin(a + 0.2) * 520);
    }
    // A jagged aura around the head: one more layer with each stage, breathing every PULSE seconds
    const beat = 0.5 + 0.5 * Math.sin((t / PULSE) * Math.PI * 2);
    for (let layer = 0; layer <= stage; layer++) {
      const radius = 175 - layer * 28 + beat * 14 + stage * 8;
      const points: Phaser.Math.Vector2[] = [];
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const up = 1 + Math.max(0, -Math.sin(a)) * 0.35; // the flames reach upward
        const spike = k % 2 ? 0.7 : 1 + 0.2 * Math.sin(k * 2.7 + layer * 2 + Math.floor(t * 14) * 1.9);
        points.push(new Phaser.Math.Vector2(CX + Math.cos(a) * radius * spike, CY + Math.sin(a) * radius * spike * up));
      }
      g.fillStyle(look.aura[layer]!, 0.85).fillPoints(points, true);
    }
    // Fire rising from the bottom of the screen
    for (let layer = 0; layer <= stage; layer++) {
      g.fillStyle(look.aura[layer]!, 0.9);
      const step = 48 - layer * 8;
      for (let x = -step; x < BASE_WIDTH + step; x += step) {
        const h = (150 - layer * 40) * (0.7 + 0.3 * Math.sin(x * 0.13 + t * 17 + layer));
        g.fillTriangle(x, BASE_HEIGHT, x + step * 1.4, BASE_HEIGHT, x + step * 0.7 + Math.sin(t * 9 + x) * 10, BASE_HEIGHT - h);
      }
    }
  }
}
