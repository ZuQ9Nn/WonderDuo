# Character-select portraits and transformation cut-in faces, from the ILLUSTRATION sources (they are larger than the
# pixel ones, so these big pictures stay smooth). Usage: ART_PYLIB=... python3 build_portraits.py [out dir]
import sys
import build
from PIL import ImageFilter
if len(sys.argv) > 1: build.OUT = sys.argv[1]
from build import *
import lib
PORT = (208, 272); CUT = (288, 336)

def sharpen(cv):
    rgb = Image.fromarray(cv[..., :3]).filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    return np.dstack([np.asarray(rgb), cv[..., 3]])

def run(sheet_name, mode, key, design_box, face_box, face_s, face_idx=3):
    sh = Sheet(sheet_name, mode)
    c, _ = sh.crop(sorted(sh.in_box(*design_box), key=lambda b: b['x0'])[0])
    report = {}
    sheet_png([sharpen(portrait(c, PORT, False))], 1, 'portrait_' + key, PORT)
    faces = sorted(sh.in_box(*face_box), key=lambda b: b['x0'])[:3]
    frames = []
    for b in faces:
        f, _ = sh.crop(b)
        frames.append(sharpen(cell_img(f, face_s, CUT, 'bottom', m=0)))
    sheet_png(frames, 3, 'cutin_' + key, CUT)

run('player_man.jpeg', 'magenta', 'dragon', (100, 20, 800, 220), (100, 1030, 800, 1135), 2.8)
run('player_woman.jpeg', 'green', 'tiger', (0, 20, 640, 380), (650, 575, 1340, 745), 1.75)
