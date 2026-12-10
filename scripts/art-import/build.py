from lib import *
import os, json
OUT = os.path.join(ROOT, 'public/assets/art/')
os.makedirs(OUT, exist_ok=True)
PREV = os.path.join(ROOT, '.playtest/art-import/')
os.makedirs(PREV, exist_ok=True)

def clean(rgba):
    """Shrink alpha by one pixel to drop the JPEG fringe, then soften a little."""
    a = rgba[..., 3].astype(np.float32)
    a = ndi.minimum_filter(a, size=3)
    a = ndi.gaussian_filter(a, 0.6)
    rgba = rgba.copy()
    rgba[..., 3] = a.clip(0, 255).astype(np.uint8)
    return rgba

class Sheet:
    def __init__(self, name, mode, grow=3, min_area=400):
        self.rgba = clean(key(load(name), mode))
        self.lab, self.bl = blobs(self.rgba, grow, min_area)
    def in_box(self, x0, y0, x1, y1):
        """Blobs whose centre is inside the box, left to right."""
        r = [b for b in self.bl if x0 <= (b['x0'] + b['x1']) / 2 < x1 and y0 <= (b['y0'] + b['y1']) / 2 < y1]
        return sorted(r, key=lambda b: b['x0'])
    def crop(self, b, box=None):
        """Crop of one blob; box=(x0,y0,x1,y1) overrides the extent (and keeps every pixel in it)."""
        if box:
            x0, y0, x1, y1 = box
            c = self.rgba[y0:y1, x0:x1].copy()
            return c, (x0, y0, x1, y1)
        sl = (slice(b['y0'], b['y1']), slice(b['x0'], b['x1']))
        c = self.rgba[sl].copy()
        m = (self.lab[sl] == b['id'])
        c[..., 3] = np.where(m, c[..., 3], 0)
        return c, (b['x0'], b['y0'], b['x1'], b['y1'])

def centroid_x(c):
    a = c[..., 3].astype(np.float32)
    s = a.sum()
    return float((a.sum(0) * np.arange(a.shape[1])).sum() / s) if s else c.shape[1] / 2

CRISP = False  # pixel-art sources: enlarge with nearest neighbour so the blocks stay sharp

def resized(c, s):
    im = Image.fromarray(c)
    # premultiply to avoid dark/bright fringes
    p = np.asarray(im).astype(np.float32)
    p[..., :3] *= p[..., 3:4] / 255.0
    w, h = max(1, round(c.shape[1] * s)), max(1, round(c.shape[0] * s))
    method = Image.NEAREST if (CRISP and s > 1.3) else Image.LANCZOS
    chans = [Image.fromarray(p[..., i]).resize((w, h), method) for i in range(4)]
    q = np.dstack([np.asarray(ch) for ch in chans]).astype(np.float32)
    al = q[..., 3:4].clip(0, 255)
    q[..., :3] = np.where(al > 0, q[..., :3] * 255.0 / np.maximum(al, 1), 0)
    return np.dstack([q[..., :3].clip(0, 255), al]).astype(np.uint8)

def paste(canvas, c, x, y):
    """Alpha-over paste of RGBA array c at (x,y) on RGBA canvas (clips)."""
    H, W = canvas.shape[:2]
    h, w = c.shape[:2]
    sx0, sy0 = max(0, -x), max(0, -y)
    dx0, dy0 = max(0, x), max(0, y)
    ww, hh = min(w - sx0, W - dx0), min(h - sy0, H - dy0)
    if ww <= 0 or hh <= 0: return
    src = c[sy0:sy0 + hh, sx0:sx0 + ww].astype(np.float32)
    dst = canvas[dy0:dy0 + hh, dx0:dx0 + ww].astype(np.float32)
    sa, da = src[..., 3:4] / 255, dst[..., 3:4] / 255
    oa = sa + da * (1 - sa)
    oc = np.where(oa > 0, (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0)
    canvas[dy0:dy0 + hh, dx0:dx0 + ww] = np.dstack([oc, oa * 255]).clip(0, 255).astype(np.uint8)

def cell_img(c, s, cell, anchor='bottom', cx=None, dy=0, m=4):
    """One frame in a cell. anchor 'bottom': feet at the bottom edge (minus m), body centroid in the middle; 'center': bbox centre."""
    W, H = cell
    r = resized(c, s)
    cv = np.zeros((H, W, 4), np.uint8)
    if anchor == 'bottom':
        x = round(W / 2 - (cx if cx is not None else centroid_x(c)) * s)
        y = round(H - m - r.shape[0] + dy * s)
    else:
        x = round(W / 2 - r.shape[1] / 2)
        y = round(H / 2 - r.shape[0] / 2)
    paste(cv, r, x, y)
    return cv

def sheet_png(frames, cols, name, cell):
    W, H = cell
    rows = (len(frames) + cols - 1) // cols
    sh = np.zeros((rows * H, cols * W, 4), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols)
        sh[r * H:(r + 1) * H, c * W:(c + 1) * W] = f
    Image.fromarray(sh).save(OUT + name + '.png')
    # preview on a mid-grey checker-less background, scaled down
    bg = np.zeros_like(sh); bg[..., :3] = (70, 110, 70); bg[..., 3] = 255
    paste(bg, sh, 0, 0)
    Image.fromarray(bg).save(PREV + name + '.png')
    return dict(w=W, h=H, cols=cols, count=len(frames))


def portrait(c, size, crisp):
    """Front-facing full-body portrait for the character select card. Pixel art: enlarge x4 with nearest, then shrink smoothly (sharp blocks, no jaggies)."""
    W, H = size
    s = min(W * 0.92 / c.shape[1], H * 0.92 / c.shape[0])
    if crisp:
        big = np.asarray(Image.fromarray(c).resize((c.shape[1] * 4, c.shape[0] * 4), Image.NEAREST))
        c, s = big, s / 4
    return cell_img(c, s, size, 'bottom', m=round(H * 0.04))
