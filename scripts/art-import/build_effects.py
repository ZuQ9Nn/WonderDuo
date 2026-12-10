# Effect sheets from effects_pixel.jpeg. Usage: ART_PYLIB=... python3 build_effects.py <source dir> [out dir]
import sys
import lib, build
lib.SRC = sys.argv[1]
if len(sys.argv) > 2: build.OUT = sys.argv[2]
from build import *
from scan_rows import rows
build.CRISP = True
sh = Sheet('effects_pixel.jpeg', 'green', 8, 100)
R = rows(sh, 40)
assert [len(r) for r in R[:3]] == [6, 6, 7], [len(r) for r in R]
crop = lambda b: sh.crop(b)[0]

def fit_w(c, cell, width, anchor='center', **kw):
    return cell_img(c, width / c.shape[1], cell, anchor, **kw)

def rot(c, deg):
    im = Image.fromarray(c).rotate(deg, Image.BICUBIC, expand=True)
    return np.asarray(im)

def fit_box(c, cell, anchor='center', margin=0.96, **kw):
    s = margin * min(cell[0] / c.shape[1], cell[1] / c.shape[0])
    return cell_img(c, s, cell, anchor, **kw)

# crescents: the art opens to the left; the game points a crescent UP (rotation = direction + 90 deg), so turn it 90 deg CCW.
# order = tiger (gold) small/mid/large, then dragon (blue) small/mid/large.
cres = [np.rot90(crop(b)) for b in R[0]]
order = cres[3:] + cres[:3]
CC = (192, 192)
widths = [80, 144, 190]
sheet_png([fit_w(c, CC, widths[i % 3]) for i, c in enumerate(order)], 6, 'crescents', CC)
# the plain beam = the small crescent
BC = (48, 48)
sheet_png([fit_w(order[0], BC, 40), fit_w(order[3], BC, 40)], 2, 'beams', BC)

row2 = R[1]
SC = (288, 96)
sheet_png([fit_box(rot(crop(row2[0]), 134), SC)], 1, 'fx_spear', SC)
BO = (192, 336)
sheet_png([cell_img(crop(b), 1.3, BO, 'bottom', m=4) for b in row2[1:4]], 3, 'fx_bolt', BO)
WV = (192, 144)
sheet_png([fit_w(crop(b), WV, 190) for b in row2[4:6]], 2, 'fx_wave', WV)

row3 = R[2]
SW = (96, 240)
sheet_png([fit_box(rot(crop(row3[0]), 46), SW, 'bottom', m=4)], 1, 'fx_sword', SW)
FL = (384, 256)
fl = []
for b in row3[1:4]:
    c = crop(b)
    big = np.asarray(Image.fromarray(c).resize((372, 130), Image.LANCZOS))
    cv = np.zeros((256, 384, 4), np.uint8); paste(cv, big, 6, 63); fl.append(cv)
sheet_png(fl, 3, 'fx_flame', FL)
CL = (192, 192)
sheet_png([fit_box(crop(b), CL) for b in row3[4:7]], 3, 'fx_claw', CL)

# radial focus lines (for the pull charge; not used by the game yet)
FC = (128, 128)
boxes = [(405, 560, 574, 728), (588, 560, 757, 728), (771, 560, 940, 728)]
sheet_png([cell_img(sh.rgba[y0:y1, x0:x1].copy(), 126 / (x1 - x0), FC, 'center') for x0, y0, x1, y1 in boxes], 3, 'fx_focus', FC)
