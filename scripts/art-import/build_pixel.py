# Pixel-art version of the stage 1 sheets. Usage: ART_PYLIB=... python3 build_pixel.py <source dir> [out dir]
import sys
import lib, build
lib.SRC = sys.argv[1]
if len(sys.argv) > 2: build.OUT = sys.argv[2]
os_makedirs = __import__('os').makedirs; os_makedirs(build.OUT, exist_ok=True)
from build import *
from scan_rows import rows
build.CRISP = True
CELL = (192, 128); M = 6; CUT = (192, 224)
S = 1.7

def frames_of(sh, row, s, cell=CELL, m=M):
    crops = [sh.crop(b) for b in row]
    med = float(np.median([bb[3] for _, bb in crops]))
    return [cell_img(c, s, cell, 'bottom', dy=(bb[3] - med), m=m) for c, bb in crops]

def split_by_columns(sh, row, centers, y0, y1):
    """A row whose frames touch: cut it at the midpoints between the column centres of a clean row."""
    x0 = min(b['x0'] for b in row); x1 = max(b['x1'] for b in row)
    cuts = [x0] + [int((a + b) / 2) for a, b in zip(centers, centers[1:])] + [x1]
    out = []
    for a, b in zip(cuts, cuts[1:]):
        c = sh.rgba[y0:y1, a:b].copy()
        out.append((c, (a, y0, b, y1)))
    return out

def hero(name, mode, key_name, beast_merged_row):
    sh = Sheet(name, mode, 3, 150)
    R = rows(sh)
    walk = sum([frames_of(sh, R[i], S) for i in (1, 2, 3)], [])
    extra = sum([frames_of(sh, R[i], S) for i in (4, 5)], [])
    report[key_name] = sheet_png(walk + extra, 4, key_name, CELL)
    if beast_merged_row:  # the front row is merged: cut it at the columns of the back row
        centers = [(b['x0'] + b['x1']) / 2 for b in R[7]]
        row6 = R[6]
        parts = split_by_columns(sh, row6, centers, min(b['y0'] for b in row6), max(b['y1'] for b in row6))
        med = float(np.median([bb[3] for _, bb in parts]))
        front = [cell_img(c, S, CELL, 'bottom', dy=(bb[3] - med), m=M) for c, bb in parts]
        rest = sum([frames_of(sh, R[i], S) for i in (7, 8)], [])
        faces_row = R[9]
    else:
        front = frames_of(sh, R[6], S)
        rest = sum([frames_of(sh, R[i], S) for i in (7, 8)], [])
        faces_row = R[9]
    report[key_name + '_beast'] = sheet_png(front + rest, 4, key_name + '_beast', CELL)
    c, _ = sh.crop(R[0][0]); pn = key_name.replace('hero_', 'portrait_')  # select card: the front design pose, x4 nearest then smooth shrink
    report[pn] = sheet_png([portrait(c, (208, 272), True)], 1, pn, (208, 272))
    c, _ = sh.crop(faces_row[3]); ic = cell_img(c, 112 / max(c.shape[:2]), (112, 112), 'center')
    report[key_name.replace('hero_', 'face_')] = sheet_png([ic], 1, key_name.replace('hero_', 'face_'), (112, 112))

report = {}
hero('player_man_pixel.jpeg', 'magenta', 'hero_dragon', True)
hero('player_woman_pixel.jpeg', 'green', 'hero_tiger', False)

# enemies
e = Sheet('enemies_stage1_pixel.jpeg', 'magenta', 3, 150)
ER = rows(e)
for (name, cell), row in zip([('slime', (128, 128)), ('goblin', (128, 128)), ('kobold', (128, 128)), ('bee', (128, 128)), ('wolf', (256, 160)), ('spiderling', (96, 96))], ER):
    crops = [e.crop(b)[0] for b in row]
    mw = max(c.shape[1] for c in crops); mh = max(c.shape[0] for c in crops)
    s = min(1.25, 0.9 * min(cell[0] / mw, cell[1] / mh))
    report[name] = sheet_png([cell_img(c, s, cell, 'center') for c in crops], 2, name, cell)

# bosses
sp = Sheet('boss_s1_spider.jpeg', 'magenta', 3, 150)
r = rows(sp)[0]; assert len(r) == 4
crops = [sp.crop(b) for b in r]; med = float(np.median([bb[3] for _, bb in crops]))
cell = (288, 240)
report['boss_spider'] = sheet_png([cell_img(c, 0.96, cell, 'bottom', dy=(bb[3] - med), m=8) for c, bb in crops], 4, 'boss_spider', cell)
wi = Sheet('boss_s1_witch_pixel.jpeg', 'green', 3, 150)
r = rows(wi)[0]; assert len(r) == 6, len(r)
crops = [wi.crop(b) for b in r]; med = float(np.median([bb[3] for _, bb in crops]))
cell = (240, 336)
report['boss_witch'] = sheet_png([cell_img(c, 0.95, cell, 'bottom', dy=(bb[3] - med), m=6) for c, bb in crops], 6, 'boss_witch', cell)

# items
it = Sheet('imems_pixel.jpeg', 'green', 3, 150)
IR = rows(it); top, bot = IR[0], IR[1]; assert len(top) == 7 and len(bot) == 2
cr = lambda b: it.crop(b)[0]
coin = cr(top[0]); frames = []
for f in (1.0, 0.62, 0.22, 0.62):
    sq = resized(coin, 0.7)
    w = max(2, round(sq.shape[1] * f))
    sq = sq if f == 1.0 else np.asarray(Image.fromarray(sq).resize((w, sq.shape[0]), Image.NEAREST))
    cv = np.zeros((64, 64, 4), np.uint8); paste(cv, sq, 32 - sq.shape[1] // 2, 32 - sq.shape[0] // 2); frames.append(cv)
report['coin'] = sheet_png(frames, 4, 'coin', (64, 64))
c1 = cell_img(cr(top[1]), 0.75, (96, 96), 'center'); c2 = c1.copy()
c2[..., :3] = np.clip(c2[..., :3].astype(np.float32) * 1.25 + 12, 0, 255).astype(np.uint8)
report['crystal'] = sheet_png([c1, c2], 2, 'crystal', (96, 96))
report['pickup_heart'] = sheet_png([cell_img(cr(top[2]), 0.9, (96, 88), 'center')], 1, 'pickup_heart', (96, 88))
report['chests'] = sheet_png([cell_img(cr(b), 0.85, (160, 160), 'bottom', m=6) for b in top[3:]], 4, 'chests', (160, 160))
report['bullet'] = sheet_png([cell_img(cr(bot[0]), 0.85, (64, 64), 'center')], 1, 'bullet', (64, 64))
report['web'] = sheet_png([cell_img(cr(bot[1]), 0.9, (96, 96), 'center')], 1, 'web', (96, 96))

# props + decor
pr = Sheet('bg_stage1_props_pixel.jpeg', 'green', 3, 150)
PR = rows(pr)
big = sorted([b for r in PR[:2] for b in r], key=lambda b: b['x0']); assert len(big) == 3, len(big)
cell = (320, 384)
report['props_forest'] = sheet_png([cell_img(pr.crop(b)[0], 0.9, cell, 'bottom', m=0, cx=(b['x1'] - b['x0']) / 2) for b in big], 3, 'props_forest', cell)
small = [b for b in PR[2] if b['y1'] - b['y0'] > 50]; assert len(small) == 4, len(small)
report['decor_forest'] = sheet_png([cell_img(pr.crop(b)[0], 0.8, (128, 128), 'center') for b in small], 4, 'decor_forest', (128, 128))
print({k: (v['w'], v['h'], v['count']) for k, v in report.items()})

# far layers (parallax): the forest corner of the map and the clouds, mirrored 2x2 so they repeat without a seam
fl = Image.open(lib.SRC + 'bg_far_pixel.jpeg').convert('RGB')
def sky_to_alpha(c):
    """Clouds on a dark sky -> transparent sky: alpha follows the brightness, so the land far below shows through."""
    a = np.asarray(c).astype(np.float32)
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    al = np.clip((lum - 75) / 85, 0, 1) ** 0.9
    return Image.fromarray(np.dstack([a, al * 255]).astype(np.uint8), 'RGBA')

def mirrored(box, clouds=False):
    c = fl.crop(box); w, h = c.size
    if clouds: c = sky_to_alpha(c)
    o = Image.new('RGBA' if clouds else 'RGB', (w * 2, h * 2))
    o.paste(c, (0, 0)); o.paste(c.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    o.paste(c.transpose(Image.FLIP_TOP_BOTTOM), (0, h)); o.paste(c.transpose(Image.ROTATE_180), (w, h))
    return o
mirrored((0, 10, 256, 266)).save(build.OUT + 'far_forest.png')
mirrored((704, 0, 1408, 704), True).save(build.OUT + 'clouds.png')
