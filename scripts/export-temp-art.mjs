// Opens each Assets/imags/temp/*.html in a headless browser, reads window.SHEETS and writes the PNGs:
//   Assets/imags/temp/<category>/<name>.png      (source of truth, characters / backgrounds / items / ui)
//   public/assets/temp/<name>.png                (what the game loads)
// plus manifest.json (frame sizes and counts) and a preview screenshot of each page.
// Usage: node scripts/export-temp-art.mjs
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'Assets/imags/temp');
const outPublic = path.join(root, 'public/assets/temp');
fs.mkdirSync(outPublic, { recursive: true });

const pages = fs.readdirSync(srcDir).filter((f) => f.endsWith('.html'));
const browser = await chromium.launch();
const manifest = {};
for (const page of pages) {
  const p = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto('file://' + path.join(srcDir, page));
  await p.waitForFunction(() => window.SHEETS && Object.keys(window.SHEETS).length > 0, null, { timeout: 5000 }).catch(() => undefined);
  const sheets = await p.evaluate(() => Object.values(window.SHEETS).map((s) => ({ name: s.name, category: s.category, frameW: s.frameW, frameH: s.frameH, cols: s.cols, rows: s.rows, count: s.count, colors: s.pix.colors(), png: s.pix.canvas.toDataURL('image/png') })));
  for (const s of sheets) {
    const buf = Buffer.from(s.png.split(',')[1], 'base64');
    fs.mkdirSync(path.join(srcDir, s.category), { recursive: true });
    fs.writeFileSync(path.join(srcDir, s.category, `${s.name}.png`), buf);
    fs.writeFileSync(path.join(outPublic, `${s.name}.png`), buf);
    manifest[s.name] = { category: s.category, frameW: s.frameW, frameH: s.frameH, cols: s.cols, rows: s.rows, count: s.count };
    console.log(`${s.category}/${s.name}.png  ${s.frameW}x${s.frameH} x${s.count}  colors=${s.colors}`);
  }
  await p.screenshot({ path: path.join(srcDir, page.replace('.html', '-preview.png')), fullPage: true });
  if (errors.length) console.log(`!! ${page}:`, errors.join(' | '));
  await p.close();
}
fs.writeFileSync(path.join(outPublic, 'manifest.json'), JSON.stringify(manifest, null, 2));
await browser.close();
