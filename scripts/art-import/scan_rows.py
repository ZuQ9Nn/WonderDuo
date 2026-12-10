# Helper for the pixel-art sheets: groups the blobs of a keyed sheet into rows (top to bottom, left to right).
import sys
from build import *

def rows(sh, tol=25):
    bl = sorted(sh.bl, key=lambda b: (b['y0'] + b['y1']) / 2)
    out, cur = [], []
    for b in bl:
        yc = (b['y0'] + b['y1']) / 2
        if cur and yc - np.mean([(c['y0'] + c['y1']) / 2 for c in cur]) > tol:
            out.append(cur); cur = []
        cur.append(b)
    if cur: out.append(cur)
    return [sorted(r, key=lambda b: b['x0']) for r in out]

if __name__ == '__main__':
    import lib
    lib.SRC = sys.argv[1]
    for name, mode in [('player_man_pixel.jpeg', 'magenta'), ('player_woman_pixel.jpeg', 'green'), ('enemies_stage1_pixel.jpeg', 'magenta'), ('boss_s1_spider.jpeg', 'magenta'), ('boss_s1_witch_pixel.jpeg', 'green'), ('imems_pixel.jpeg', 'green'), ('bg_stage1_props_pixel.jpeg', 'green')]:
        print(name)
        for r in rows(Sheet(name, mode, 3, 150)):
            print('  n', len(r), 'y', min(b['y0'] for b in r), max(b['y1'] for b in r), 'h', [b['y1'] - b['y0'] for b in r], 'w', [b['x1'] - b['x0'] for b in r])
