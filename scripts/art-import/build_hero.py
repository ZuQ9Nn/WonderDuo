from build import *
CELL = (192, 128)
M = 6
report = {}

def row_frames(sh, box, n, s, boxes=None, expect=4):
    bl = sh.in_box(*box)
    assert len(bl) == expect, (box, len(bl), [(b['x0'], b['y0'], b['x1'], b['y1']) for b in bl])
    return bl

def build_rows(sh, rows, s_for_row, name, cell=CELL):
    """rows: list of (label, [blob,..], crops-override-y or None). Returns frames."""
    frames = []
    for label, bl, ybox in rows:
        s = s_for_row[label]
        crops = []
        for b in bl:
            c, bb = sh.crop(b, None if ybox is None else (b['x0'], ybox[0], b['x1'], ybox[1]))
            crops.append((c, bb))
        med = float(np.median([bb[3] for _, bb in crops]))
        for c, bb in crops:
            frames.append(cell_img(c, s, cell, 'bottom', dy=(bb[3] - med), m=M))
    return frames

# ---- dragon (man) ----
m = Sheet('player_man.jpeg', 'magenta')
def R(y0, y1, x0=100, x1=800): return m.in_box(x0, y0, x1, y1)
S = 1.2
rows = [('down', R(226, 325), None), ('up', R(326, 425), None), ('side', R(426, 525), None)]
walk = build_rows(m, rows, {'down': S, 'up': S, 'side': S}, 'x')
extra = build_rows(m, [('swing', R(526, 626), None), ('pull', R(627, 727), None)], {'swing': S, 'pull': S}, 'x')
sheet = walk + extra
report['hero_dragon'] = sheet_png(sheet, 4, 'hero_dragon', CELL)
# beast: two rows merged in one blob row -> split by y
front = build_rows(m, [('down', R(727, 827), None)], {'down': S}, 'x')
back = build_rows(m, [('up', R(827, 927), None)], {'up': S}, 'x')
side = build_rows(m, [('side', R(927, 1027), None)], {'side': S}, 'x')
report['hero_dragon_beast'] = sheet_png(front + back + side, 4, 'hero_dragon_beast', CELL)
# cut-in faces + icon
fb = m.in_box(100, 1030, 800, 1135)
assert len(fb) == 4, len(fb)
CUT = (192, 224)
faces = []
for b in fb[:3]:
    c, _ = m.crop(b)
    faces.append(cell_img(c, 1.85, CUT, 'bottom', m=0))
report['cutin_dragon'] = sheet_png(faces, 3, 'cutin_dragon', CUT)
c, _ = m.crop(fb[3]); ic = cell_img(c, 112 / max(c.shape[:2]), (112, 112), 'center')
report['face_dragon'] = sheet_png([ic], 1, 'face_dragon', (112, 112))

c0, _ = m.crop(sorted(m.in_box(100, 20, 800, 220), key=lambda b: b['x0'])[0])
report['portrait_dragon'] = sheet_png([portrait(c0, (208, 272), False)], 1, 'portrait_dragon', (208, 272))
# ---- tiger (woman) ----
w = Sheet('player_woman.jpeg', 'green')
def W_(x0, y0, x1, y1): return w.in_box(x0, y0, x1, y1)
SW = 1.08
wrows = [('down', W_(650, 20, 1130, 140), None), ('up', W_(650, 141, 1130, 258), None), ('side', W_(650, 259, 1130, 375), None)]
for _, bl, _ in wrows: assert len(bl) == 4, len(bl)
walk = build_rows(w, wrows, {'down': SW, 'up': SW, 'side': SW}, 'x')
swing = W_(20, 395, 640, 560); pull = W_(20, 580, 640, 745)
assert len(swing) == 4 and len(pull) == 4, (len(swing), len(pull))
extra = build_rows(w, [('swing', swing, None), ('pull', pull, None)], {'swing': SW, 'pull': SW}, 'x')
report['hero_tiger'] = sheet_png(walk + extra, 4, 'hero_tiger', CELL)
SB = 1.3
bfront = W_(650, 390, 1130, 488); bside = W_(650, 488, 1130, 575)
assert len(bfront) == 4 and len(bside) == 4, (len(bfront), len(bside))
# no back view for the beast: use the human back walk (rows[1])
bup = build_rows(w, [('up', wrows[1][1], None)], {'up': SW}, 'x')
bd = build_rows(w, [('down', bfront, None)], {'down': SB}, 'x')
bs = build_rows(w, [('side', bside, None)], {'side': SB}, 'x')
report['hero_tiger_beast'] = sheet_png(bd + bup + bs, 4, 'hero_tiger_beast', CELL)
wf = W_(650, 575, 1340, 745)
assert len(wf) == 4, len(wf)
faces = []
for b in wf[:3]:
    c, _ = w.crop(b); faces.append(cell_img(c, 1.15, CUT, 'bottom', m=0))
report['cutin_tiger'] = sheet_png(faces, 3, 'cutin_tiger', CUT)
c, _ = w.crop(wf[3]); ic = cell_img(c, 112 / max(c.shape[:2]), (112, 112), 'center')
report['face_tiger'] = sheet_png([ic], 1, 'face_tiger', (112, 112))
c0, _ = w.crop(sorted(w.in_box(0, 20, 640, 380), key=lambda b: b['x0'])[0])
report['portrait_tiger'] = sheet_png([portrait(c0, (208, 272), False)], 1, 'portrait_tiger', (208, 272))
print(json.dumps(report, indent=1))
