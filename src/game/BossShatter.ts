import Phaser from 'phaser';
import { shatterCells, shatterSites } from '../core/shatter';
import { BALANCE } from '../data/balance';

const OUTLINE = [26, 20, 40]; // the art's dark navy (ART_BIBLE)
let serial = 0;

type Shard = { img: Phaser.GameObjects.Image; x0: number; y0: number; delay: number; vx: number; spin: number };

/**
 * The floor boss's death (docs/tech/R16-boss-shatter.md): the body turns grey with cracks, then breaks into
 * pieces that fly apart, fall and fade. Every piece is cut from the sprite's current frame, so it works for any boss.
 */
export class BossShatter {
  /** Calls `onShatter` at the moment of breaking and `onDone` when the last piece is gone. */
  static play(scene: Phaser.Scene, body: Phaser.GameObjects.Sprite, onShatter: () => void, onDone: () => void): void {
    const cfg = BALANCE.boss.shatter;
    const frame = body.frame;
    const w = frame.cutWidth;
    const h = frame.cutHeight;

    // The frame's pixels, grey
    const src = document.createElement('canvas');
    src.width = w;
    src.height = h;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    if (!sctx) throw new Error('2D canvas is not available');
    sctx.imageSmoothingEnabled = false;
    if (body.flipX) sctx.setTransform(-1, 0, 0, 1, w, 0);
    sctx.drawImage(body.texture.getSourceImage() as CanvasImageSource, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
    const px = sctx.getImageData(0, 0, w, h);
    const d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = ((d[i] ?? 0) * 0.3 + (d[i + 1] ?? 0) * 0.59 + (d[i + 2] ?? 0) * 0.11) * 0.85 + 20;
      d[i] = d[i + 1] = d[i + 2] = g;
    }

    const sites = shatterSites(w, h, cfg.cols, cfg.rows, Math.random);
    const cells = shatterCells(w, h, sites);
    const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (d[(y * w + x) * 4 + 3] ?? 0) > 0;
    const edge = (x: number, y: number): boolean => {
      const c = cells[y * w + x];
      return [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx = 0, dy = 0]) => !opaque(x + dx, y + dy) || (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && cells[(y + dy) * w + x + dx] !== c));
    };
    /** `only`: the cell to draw (null = the whole body); the cracks and outlines are drawn along the cell borders. */
    const draw = (only: number | null, cracks: boolean): HTMLCanvasElement => {
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const octx = out.getContext('2d');
      if (!octx) throw new Error('2D canvas is not available');
      const img = octx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (!opaque(x, y) || (only !== null && cells[y * w + x] !== only)) continue;
          const dark = (only !== null || cracks) && edge(x, y) && (only !== null || (x + y) % 3 !== 0); // cracks are broken lines
          img.data[i] = dark ? OUTLINE[0] ?? 0 : d[i] ?? 0;
          img.data[i + 1] = dark ? OUTLINE[1] ?? 0 : d[i + 1] ?? 0;
          img.data[i + 2] = dark ? OUTLINE[2] ?? 0 : d[i + 2] ?? 0;
          img.data[i + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      return out;
    };

    const id = ++serial;
    const keys: string[] = [];
    const add = (canvas: HTMLCanvasElement, name: string): string => {
      const key = `shatter-${id}-${name}`;
      scene.textures.addCanvas(key, canvas);
      keys.push(key);
      return key;
    };
    const at = body.getTopLeft();
    const scale = body.scaleX;
    const grey = scene.add.image(at.x, at.y, add(draw(null, true), 'body')).setOrigin(0, 0).setScale(scale).setDepth(body.depth + 0.0001).setAlpha(0);
    scene.tweens.add({ targets: grey, alpha: 1, duration: cfg.greyTime * 1000 });

    scene.time.delayedCall(cfg.greyTime * 1000, () => {
      grey.destroy();
      body.destroy();
      onShatter();
      const shards: Shard[] = [];
      sites.forEach((_, cell) => {
        // The centre of the cell's opaque pixels: the piece turns around it
        let n = 0;
        let sx = 0;
        let sy = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y * w + x] === cell && opaque(x, y)) (n++, (sx += x), (sy += y));
        if (n < cfg.minPixels) return;
        const gx = sx / n;
        const gy = sy / n;
        const x0 = at.x + gx * scale;
        const y0 = at.y + gy * scale;
        const img = scene.add.image(x0, y0, add(draw(cell, false), `c${cell}`)).setOrigin(gx / w, gy / h).setScale(scale).setDepth(body.depth + 0.0002);
        // The body gives way from the bottom up: the lower the piece, the sooner it lets go
        const delay = (1 - gy / h) * cfg.crumbleTime + Math.random() * 0.1;
        shards.push({ img, x0, y0, delay, vx: (Math.random() - 0.5) * 2 * cfg.drift, spin: (Math.random() - 0.5) * 2 * cfg.spin });
      });
      const total = cfg.crumbleTime + 0.1 + cfg.flyTime;
      scene.tweens.addCounter({
        from: 0,
        to: total,
        duration: total * 1000,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          for (const s of shards) {
            const local = Math.max(0, t - s.delay); // a piece waits in place until its turn
            const fade = Math.min(1, Math.max(0, (cfg.flyTime - local) / cfg.fadeTime));
            s.img.setPosition(s.x0 + s.vx * local, s.y0 + 0.5 * cfg.gravity * local * local).setRotation(s.spin * local).setAlpha(fade);
          }
        },
        onComplete: () => {
          for (const s of shards) s.img.destroy();
          for (const k of keys) scene.textures.remove(k);
          onDone();
        },
      });
    });
  }
}
