# HUD icons from hud_icons_pixel.jpeg. Usage: ART_PYLIB=... python3 build_hud.py <source dir> [out dir]
import sys
import lib, build
lib.SRC = sys.argv[1]
if len(sys.argv) > 2: build.OUT = sys.argv[2]
from build import *
from scan_rows import rows
K = 8
sh = Sheet('hud_icons_pixel.jpeg', 'green', 3, 150)
R = rows(sh)  # hearts 3 / coin 1 / crystals 2 / pips 2 / arrow 1
assert [len(r) for r in R] == [3, 1, 2, 2, 1], [len(r) for r in R]

def make(row, name, w, h, flip=False):
    cell = (w * K, h * K)
    crops = [sh.crop(b)[0][::-1] if flip else sh.crop(b)[0] for b in row]  # flip: the game expects the arrow to point down (HudScene flips it for the other direction)
    s = min(min(cell[0] * 0.94 / c.shape[1], cell[1] * 0.94 / c.shape[0]) for c in crops)  # one scale for the whole sheet
    big = [np.asarray(Image.fromarray(c).resize((c.shape[1] * 4, c.shape[0] * 4), Image.NEAREST)) for c in crops]
    sheet_png([cell_img(b, s / 4, cell, 'center') for b in big], len(big), name, cell)

make(R[0], 'hud_hearts', 12, 11); make(R[1], 'hud_coin', 10, 10); make(R[2], 'hud_crystals', 12, 12); make(R[4], 'hint_arrow', 16, 16, flip=True)
