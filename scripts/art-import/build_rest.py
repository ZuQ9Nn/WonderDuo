from build import *
report = {}

def fit(blobs_crops, cell, margin=0.92, cap=1.0):
    mw = max(c.shape[1] for c in blobs_crops); mh = max(c.shape[0] for c in blobs_crops)
    return min(cap, margin * min(cell[0] / mw, cell[1] / mh))

# ---- stage 1 enemies ----
e = Sheet('enemies_stage1.jpeg', 'magenta')
ROWS = [('slime', 0, 135, (128, 128)), ('goblin', 135, 262, (128, 128)), ('kobold', 262, 383, (128, 128)), ('bee', 383, 503, (128, 128)), ('wolf', 503, 625, (256, 160)), ('spiderling', 625, 760, (96, 96))]
for name, y0, y1, cell in ROWS:
    bl = e.in_box(400, y0, 1000, y1)
    assert len(bl) == 2, (name, len(bl))
    crops = [e.crop(b)[0] for b in bl]
    s = fit(crops, cell, 0.94, 1.0)
    frames = [cell_img(c, s, cell, 'center') for c in crops]
    report[name] = sheet_png(frames, 2, name, cell)

# ---- bosses ----
sp = Sheet('boss_s1_spider.jpeg', 'magenta')
bl = sp.in_box(0, 200, 1344, 560); assert len(bl) == 4
crops = [sp.crop(b)[0] for b in bl]
cell = (288, 240); s = fit(crops, cell, 0.96, 1.0)
meds = [b['y1'] for b in bl]; med = float(np.median(meds))
frames = [cell_img(c, s, cell, 'bottom', dy=(b['y1'] - med), m=8) for c, b in zip(crops, bl)]
report['boss_spider'] = sheet_png(frames, 4, 'boss_spider', cell)

wi = Sheet('boss_s1_witch.jpeg', 'green')
bl = wi.in_box(0, 150, 1344, 600)
assert len(bl) == 5, len(bl)
a = wi.rgba[..., 3].astype(np.float32)
x0m, x1m = bl[-1]['x0'], bl[-1]['x1']
col = ndi.uniform_filter1d(a[160:580, x0m:x1m].sum(0), 25)
lo = int(0.4 * (x1m - x0m)); hi = int(0.6 * (x1m - x0m))
split = x0m + lo + int(np.argmin(col[lo:hi]))
print('witch split', split)
crops = [wi.crop(b)[0] for b in bl[:4]]
y0, y1 = bl[-1]['y0'], bl[-1]['y1']
f5 = wi.rgba[y0:y1, x0m:split].copy(); f6 = wi.rgba[y0:y1, split:x1m].copy()
f5[..., 3] = (f5[..., 3] * np.clip((np.arange(f5.shape[1]) [None, :].repeat(f5.shape[0], 0) * -1 + f5.shape[1]) / 40.0, 0, 1)).astype(np.uint8)
f6[..., 3] = (f6[..., 3] * np.clip((np.arange(f6.shape[1])[None, :].repeat(f6.shape[0], 0) - 20) / 40.0, 0, 1)).astype(np.uint8)
crops.append(f5); crops.append(f6)
bots = [b['y1'] for b in bl[:4]] + [y1, y1]
cell = (240, 336); S = 0.8
med = float(np.median(bots))
frames = [cell_img(c, S, cell, 'bottom', dy=(bt - med), m=6) for c, bt in zip(crops, bots)]
report['boss_witch'] = sheet_png(frames, 6, 'boss_witch', cell)

# ---- items ----
it = Sheet('items.jpeg', 'green')
top = it.in_box(0, 150, 1344, 400); assert len(top) == 7, len(top)
bot = it.in_box(0, 400, 1344, 600); assert len(bot) == 2
coin = it.crop(top[0])[0]; crystal = it.crop(top[1])[0]; heart = it.crop(top[2])[0]
chests = [it.crop(b)[0] for b in top[3:]]
cell = (64, 64); s = 0.42
frames = []
for f in (1.0, 0.62, 0.22, 0.62):
    sq = resized(coin, s)
    w = max(2, round(sq.shape[1] * f))
    sq = resized(sq, 1.0) if f == 1.0 else np.asarray(Image.fromarray(sq).resize((w, sq.shape[0]), Image.LANCZOS))
    cv = np.zeros((64, 64, 4), np.uint8); paste(cv, sq, 32 - sq.shape[1] // 2, 32 - sq.shape[0] // 2); frames.append(cv)
report['coin'] = sheet_png(frames, 4, 'coin', cell)
cell = (96, 96)
c1 = cell_img(crystal, 0.58, cell, 'center')
c2 = c1.copy(); c2[..., :3] = np.clip(c2[..., :3].astype(np.float32) * 1.25 + 12, 0, 255).astype(np.uint8)
report['crystal'] = sheet_png([c1, c2], 2, 'crystal', cell)
report['pickup_heart'] = sheet_png([cell_img(heart, 0.6, (96, 88), 'center')], 1, 'pickup_heart', (96, 88))
cell = (160, 160)
report['chests'] = sheet_png([cell_img(c, 0.85, cell, 'bottom', m=6) for c in chests], 4, 'chests', cell)
report['bullet'] = sheet_png([cell_img(it.crop(bot[0])[0], 0.36, (64, 64), 'center')], 1, 'bullet', (64, 64))
report['web'] = sheet_png([cell_img(it.crop(bot[1])[0], 0.55, (96, 96), 'center')], 1, 'web', (96, 96))

# ---- stage 1 props & decor ----
pr = Sheet('bg_stage1_props.jpeg', 'green', grow=3)
big = pr.in_box(0, 0, 1344, 520); assert len(big) == 3, len(big)
cell = (320, 384)
report['props_forest'] = sheet_png([cell_img(pr.crop(b)[0], 0.75, cell, 'bottom', m=0, cx=(b['x1'] - b['x0']) / 2) for b in big], 3, 'props_forest', cell)
small = pr.in_box(0, 520, 1344, 760); assert len(small) == 4, len(small)
cell = (128, 128)
report['decor_forest'] = sheet_png([cell_img(pr.crop(b)[0], 0.46, cell, 'center') for b in small], 4, 'decor_forest', cell)
print(json.dumps({k: (v['w'], v['h'], v['count']) for k, v in report.items()}))
