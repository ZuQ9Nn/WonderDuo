import os, sys
# Needs: pip install pillow numpy scipy (use --target <dir> and set ART_PYLIB if pip is locked down)
if os.environ.get('ART_PYLIB'): sys.path.insert(0, os.environ['ART_PYLIB'])
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'Assets/imags/temp/art/source_backup/')  # the untouched originals

def load(name):
    return np.asarray(Image.open(SRC + name).convert('RGB')).astype(np.float32)

def key(rgb, mode):
    """Chroma key: returns (rgba uint8). mode 'green' or 'magenta'."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    if mode == 'green':
        k = g - np.maximum(r, b)
    else:
        k = np.minimum(r, b) - g
    h, w = k.shape
    kbg = np.median(np.concatenate([k[:20, :20].ravel(), k[:20, -20:].ravel(), k[-20:, :20].ravel(), k[-20:, -20:].ravel()]))
    lo, hi = 0.35 * kbg, 0.7 * kbg
    a = np.clip((hi - k) / (hi - lo), 0, 1)
    out = rgb.copy()
    # despill only near the edge (so inner colours keep their hue)
    near = ndi.binary_dilation(a < 0.98, iterations=3)
    # despill: pull the key channel(s) down toward the other channels where partly transparent
    if mode == 'green':
        lim = np.maximum(r, b) + np.maximum(lo, 0) * 0.5
        out[..., 1] = np.where(near, np.minimum(g, lim), g)
    else:
        lim = g + np.maximum(lo, 0) * 0.5
        out[..., 0] = np.where(near, np.minimum(r, lim), r)
        out[..., 2] = np.where(near, np.minimum(b, lim), b)
    # unmultiply edge colours that are mostly bg: leave as is (despilled)
    rgba = np.dstack([out, a * 255]).clip(0, 255).astype(np.uint8)
    return rgba

def blobs(rgba, grow=6, min_area=400):
    m = rgba[..., 3] > 128
    d = ndi.binary_dilation(m, iterations=grow)
    lab, n = ndi.label(d)
    res = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        area = int(((lab[sl] == i) & m[sl]).sum())
        if area < min_area: continue
        ys, xs = sl
        res.append(dict(id=i, x0=xs.start, x1=xs.stop, y0=ys.start, y1=ys.stop, area=area))
    return lab, res
