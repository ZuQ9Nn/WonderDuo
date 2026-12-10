# Stage 1 ground tiles from the pixel-art tile sheet (a 128 px grid of pieces). Usage: ART_PYLIB=... python3 build_tiles.py <source dir>
import sys
import lib, build
lib.SRC = sys.argv[1]
from build import *
im = Image.open(lib.SRC + 'bg_stage1_tiles_pixel.jpeg').convert('RGB')
T = 64  # texture px per game tile (k = 4)

def piece(x, y, w=128, h=128, inset=0):
    c = im.crop((x + inset, y + inset, x + w - inset, y + h - inset)).resize((T, T), Image.LANCZOS)
    return np.dstack([np.asarray(c), np.full((T, T), 255, np.uint8)])

# order = TILE in src/game/art.ts: 0-3 grass, 4-5 (unused trees), 6 ledge, 7 cliff1, 8 cliff2, 9 far pit, 10 cracked cliff, 11 bridge, 12 cliff bottom
tiles = [
    piece(0, 0, inset=14), piece(128, 0, inset=14), piece(640, 0, inset=14), piece(896, 0, inset=14),
    piece(0, 768, inset=10), piece(128, 768, inset=10),
    piece(128, 384, inset=4),
    piece(130, 556, 124, 124),
    piece(4, 590, 124, 124),
    piece(0, 896, inset=4),
    piece(388, 556, 124, 124),
    piece(318, 896, inset=4),
    piece(260, 640, 124, 124),
]
sheet_png(tiles, 6, 'tiles_forest', (T, T))
