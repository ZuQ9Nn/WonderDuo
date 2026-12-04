// Pixel-art helper for the temporary art (ART_BIBLE 2-4). Everything is drawn pixel by pixel on integer coordinates:
// no anti-aliasing, a 1 px dark-navy outline, light from the upper left, shadow to the lower right.
// Each page defines sheets with `defineSheet`; tools/export reads window.SHEETS and cuts the PNGs.
(function () {
  const OUTLINE = '#1a1428';
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (c, to, t) => { const a = hex(c), b = hex(to); return toHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); };
  const light = (c, t = 0.3) => mix(c, '#ffffff', t);
  const dark = (c, t = 0.3) => mix(c, '#0a0a1e', t);

  class Pix {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.canvas = document.createElement('canvas');
      this.canvas.width = w; this.canvas.height = h;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.ctx.imageSmoothingEnabled = false;
    }
    px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this; this.ctx.fillStyle = c; this.ctx.fillRect(x, y, 1, 1); return this; }
    rect(x, y, w, h, c) { this.ctx.fillStyle = c; this.ctx.fillRect(Math.floor(x), Math.floor(y), w, h); return this; }
    // Filled ellipse by pixel-centre test (crisp edges)
    ellipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
      return this;
    }
    line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) { this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
      return this;
    }
    tri(x0, y0, x1, y1, x2, y2, c) {
      const minX = Math.floor(Math.min(x0, x1, x2)), maxX = Math.ceil(Math.max(x0, x1, x2)), minY = Math.floor(Math.min(y0, y1, y2)), maxY = Math.ceil(Math.max(y0, y1, y2));
      const s = (ax, ay, bx, by, px, py) => (px - bx) * (ay - by) - (ax - bx) * (py - by);
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5; const d1 = s(x0, y0, x1, y1, px, py), d2 = s(x1, y1, x2, y2, px, py), d3 = s(x2, y2, x0, y0, px, py);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) this.px(x, y, c);
      }
      return this;
    }
    get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]; return this.ctx.getImageData(x, y, 1, 1).data; }
    data() { return this.ctx.getImageData(0, 0, this.w, this.h); }
    // Lit edges: opaque pixels with empty space above/left get lighter, below/right get darker (light from upper left)
    shade(t = 0.28) {
      const img = this.data(), d = img.data, w = this.w, h = this.h;
      const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
      const out = new Uint8ClampedArray(d);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (d[i + 3] === 0) continue;
        const lit = !a(x, y - 1) || !a(x - 1, y), shadow = !a(x, y + 1) || !a(x + 1, y);
        if (lit === shadow) continue;
        const to = lit ? 255 : 10;
        for (let k = 0; k < 3; k++) out[i + k] = d[i + k] + (to - d[i + k]) * t;
      }
      img.data.set(out); this.ctx.putImageData(img, 0, 0); return this;
    }
    // 1 px outline around every opaque pixel (4-neighbourhood)
    outline(c = OUTLINE) {
      const img = this.data(), d = img.data, w = this.w, h = this.h, o = hex(c);
      const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
      const out = new Uint8ClampedArray(d);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (a(x, y)) continue;
        if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) { const i = (y * w + x) * 4; out[i] = o[0]; out[i + 1] = o[1]; out[i + 2] = o[2]; out[i + 3] = 255; }
      }
      img.data.set(out); this.ctx.putImageData(img, 0, 0); return this;
    }
    blit(src, x, y, flipX = false) {
      if (!flipX) { this.ctx.drawImage(src.canvas, x, y); return this; }
      this.ctx.save(); this.ctx.translate(x + src.w, y); this.ctx.scale(-1, 1); this.ctx.drawImage(src.canvas, 0, 0); this.ctx.restore(); return this;
    }
    scaled(k) { const o = new Pix(this.w * k, this.h * k); o.ctx.imageSmoothingEnabled = false; o.ctx.drawImage(this.canvas, 0, 0, this.w * k, this.h * k); return o; }
    // Counts distinct opaque colours (for the 16-colours-per-character guideline of ART_BIBLE 3.3)
    colors() { const d = this.data().data, s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; }
  }

  // A sheet = frames of one size in a grid. `frames` is an array of Pix of the same size.
  window.SHEETS = {};
  function defineSheet(name, category, frames, meta = {}) {
    const fw = frames[0].w, fh = frames[0].h;
    const cols = meta.cols || frames.length;
    const rows = Math.ceil(frames.length / cols);
    const sheet = new Pix(fw * cols, fh * rows);
    frames.forEach((f, i) => sheet.blit(f, (i % cols) * fw, Math.floor(i / cols) * fh));
    window.SHEETS[name] = { name, category, frameW: fw, frameH: fh, cols, rows, count: frames.length, pix: sheet, labels: meta.labels || [] };
    return sheet;
  }

  // Preview: draws every sheet on a checkerboard (so transparency is visible), enlarged, with its frame size
  function showPreview(zoom = 4) {
    const root = document.getElementById('preview') || document.body;
    for (const s of Object.values(window.SHEETS)) {
      const box = document.createElement('div'); box.style.cssText = 'margin:8px;display:inline-block;color:#ddd;font:12px monospace;vertical-align:top';
      const c = document.createElement('canvas'); c.width = s.pix.w * zoom; c.height = s.pix.h * zoom;
      c.style.cssText = 'background-image:linear-gradient(45deg,#555 25%,transparent 25%,transparent 75%,#555 75%),linear-gradient(45deg,#555 25%,#777 25%,#777 75%,#555 75%);background-size:16px 16px;background-position:0 0,8px 8px;image-rendering:pixelated';
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(s.pix.canvas, 0, 0, c.width, c.height);
      x.strokeStyle = 'rgba(255,255,255,.25)';
      for (let i = 1; i < s.cols; i++) { x.beginPath(); x.moveTo(i * s.frameW * zoom + .5, 0); x.lineTo(i * s.frameW * zoom + .5, c.height); x.stroke(); }
      for (let i = 1; i < s.rows; i++) { x.beginPath(); x.moveTo(0, i * s.frameH * zoom + .5); x.lineTo(c.width, i * s.frameH * zoom + .5); x.stroke(); }
      box.append(c); const cap = document.createElement('div'); cap.textContent = `${s.category}/${s.name}  ${s.frameW}x${s.frameH} x${s.count}`; box.append(cap); root.append(box);
    }
  }
  window.PixLib = { Pix, defineSheet, showPreview, OUTLINE, mix, light, dark };
})();
