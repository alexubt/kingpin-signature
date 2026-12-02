"""Make brand/logo-tarp.png from brand/logo-primary.png for the red tarp:
- the logo's own grey outline becomes white (same thickness, same geometry); nothing else changes
Usage: python tools/make_tarp_logo.py
"""
import os, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
a = np.array(Image.open(os.path.join(HERE, 'brand/logo-primary.png')).convert('RGBA')).astype(float)
rgb, al = a[..., :3], a[..., 3]
mx, mn = rgb.max(2), rgb.min(2)
grey = (al > 0) & (mx - mn < 30) & (mx > 70)                     # outline + its anti-aliased edge (black letters are ~34)
w = np.clip((mx - 70) / (140 - 70), 0, 1.0)[..., None]   # fully white from mid-grey up; only the edge into the black letters blends
rgb[grey] = (rgb * (1 - w) + 244 * w)[grey]
out = np.dstack([rgb, al]).clip(0, 255).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(os.path.join(HERE, 'brand/logo-tarp.png')); print('brand/logo-tarp.png', out.shape[1], 'x', out.shape[0])
