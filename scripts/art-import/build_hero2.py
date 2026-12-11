# Heroes v2: walk + attack poses (3 looks x 8) for the human and the beast form, illustration cut-in faces / icon,
# character-select portraits. Usage: ART_PYLIB=... python3 build_hero2.py <source dir> [out dir]
import sys
import lib, build
lib.SRC = sys.argv[1]
if len(sys.argv) > 2: build.OUT = sys.argv[2]
from build import *
from scan_rows import rows
from PIL import ImageFilter
CELL = (192, 128); M = 6; CUT = (288, 336); PORT = (208, 272)

def sharpen(cv):
    rgb = Image.fromarray(cv[..., :3]).filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    return np.dstack([np.asarray(rgb), cv[..., 3]])

class Grid:
    """Rows of one kind (same column pitch): fixed windows around a fitted column centre, so a frame never jumps when its effect is lopsided."""
    def __init__(self, sh, rws, ncols):
        self.sh, self.rws = sh, rws
        pts = [(j, (b['x0'] + b['x1']) / 2) for r in rws if len(r) >= ncols for j, b in enumerate(r[:ncols])]
        pitch0 = np.median([b['x1'] - b['x0'] for r in rws for b in r])
        a, c = np.polyfit([p[0] for p in pts], [p[1] for p in pts], 1)  # centre = c + a*j
        self.a, self.c = a, c
        self.y0 = [min(b['y0'] for b in r) for r in rws]; self.y1 = [max(b['y1'] for b in r) for r in rws]
    def frame(self, row, col, s):
        w = int(self.a); cx = self.c + self.a * col
        xa = int(round(cx - w / 2)); xb = xa + w
        c = self.sh.rgba[self.y0[row]:self.y1[row], max(0, xa):min(self.sh.rgba.shape[1], xb)].copy()
        if xa < 0: c = np.pad(c, ((0, 0), (-xa, 0), (0, 0)))
        ramp = np.minimum(1, np.minimum(np.arange(c.shape[1]) + 1, c.shape[1] - np.arange(c.shape[1])) / 8.0)  # soft window edges: a cut-off beam fades instead of showing a hard edge
        c[..., 3] = (c[..., 3] * ramp[None, :]).astype(np.uint8)
        big = np.asarray(Image.fromarray(c).resize((c.shape[1] * 4, c.shape[0] * 4), Image.NEAREST))  # crisp blocks, then a smooth shrink
        return cell_img(big, s / 4, CELL, 'bottom', cx=big.shape[1] / 2, m=M)

def hero(name, mode, key_name, s, walk_rows, atk_rows, beast_walk, beast_atk, pull_cols, front_release_col, side_walk_from_attack):
    sh = Sheet(name, mode, 3, 150); R = rows(sh)
    out = {}
    for form, (wi, ai) in {'': (walk_rows, atk_rows), '_beast': (beast_walk, beast_atk)}.items():
        wg = Grid(sh, [R[i] for i in wi if len(R[i]) == 4], 4); ag = Grid(sh, [R[i] for i in ai], len(R[ai[0]]))
        walk = []
        for i in wi: walk += [wg.frame(wg.rws.index(R[i]), c, s) for c in range(4)]
        pose = {}
        cols = [0, 1, 2, 3, *pull_cols, None]
        for look, k in (('down', 0), ('up', 1), ('side', 2)):
            fr = []
            for c in cols:
                if c is None: c = front_release_col if look == 'down' else len(R[ai[k]]) - 1
                fr.append(ag.frame(k, c, s))
            pose[look] = fr
        if key_name == 'hero_dragon' and form == '' and len(walk) == 12: walk[8] = walk[8][:, ::-1].copy()  # the source's first side-walk frame faces left; the others face right
        if len(walk) == 8:  # a missing side-walk row (dragon, human form): reuse ready/recover of the side attack
            side = [pose['side'][0], pose['side'][3], pose['side'][0], pose['side'][3]]
            walk = walk + side
        out[form] = walk + pose['side'] + pose['down'] + pose['up']
    for form, fr in out.items():
        report[key_name + form] = sheet_png(fr, 4, key_name + form, CELL)
    return sh, R

report = {}
dsh, DR = hero('player_man_2_1.jpeg', 'magenta', 'hero_dragon', 1.17, (1, 2, 3), (4, 5, 6), (7, 8, 9), (10, 11, 12), (4, 5, 6), 7, True)
tsh, TR = hero('player_woman_2.jpeg', 'green', 'hero_tiger', 1.23, (1, 2, 3), (4, 5, 6), (7, 8, 9), (10, 11, 12), (4, 6, 7), 7, False)

# cut-in faces (illustration, 3 states) + HUD icon (4th face)
def faces(sh, boxes, key, s):
    fr = []
    for (x0, y0, x1, y1) in boxes[:3]:
        f = sh.rgba[y0:y1, x0:x1].copy()
        fr.append(sharpen(cell_img(f, min(s, 320 / f.shape[0], 270 / f.shape[1]), CUT, 'bottom', m=0)))
    report['cutin_' + key] = sheet_png(fr, 3, 'cutin_' + key, CUT)
    icons = []  # HUD icon: frame 0 = the human smile, frame 1 = the beast face (shown while transformed)
    for i in (3, 2):
        x0, y0, x1, y1 = boxes[i]; f = sh.rgba[y0:y1, x0:x1].copy()
        icons.append(cell_img(f, 112 / max(f.shape[:2]), (112, 112), 'center'))
    report['face_' + key] = sheet_png(icons, 2, 'face_' + key, (112, 112))
d = DR[0][3:7]
faces(dsh, [(b['x0'], b['y0'], b['x1'], b['y1']) for b in d], 'dragon', 2.8)
t = TR[0][3]; w = (t['x1'] - t['x0']) / 4
faces(tsh, [(int(t['x0'] + i * w), t['y0'], int(t['x0'] + (i + 1) * w), t['y1']) for i in range(4)], 'tiger', 2.9)

# character-select portraits (illustration)
sel = Sheet('character_select.jpeg', 'magenta', 6, 5000)
for key, half in (('dragon', lambda b: (b['x0'] + b['x1']) / 2 < 672), ('tiger', lambda b: (b['x0'] + b['x1']) / 2 >= 672)):
    b = max([b for b in sel.bl if half(b)], key=lambda b: b['area'])
    c, _ = sel.crop(b)
    report['portrait_' + key] = sheet_png([sharpen(portrait(c, PORT, False))], 1, 'portrait_' + key, PORT)
print({k: v['count'] for k, v in report.items()})
