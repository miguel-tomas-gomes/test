"""Soft-knee saturation: pixels below KNEE keep their saturation, those above are compressed so the
card's 90th-percentile saturation lands on TARGET. Hue and luminance kept.
desat.py <root> <in.png> <out.png> <target_p90> [knee=0.4]"""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, sys.argv[1] + '/scripts')
import aa_art

LUMA = np.array([0.3, 0.59, 0.11], np.float32)
img = aa_art.load(sys.argv[2])
target = float(sys.argv[4]); knee = float(sys.argv[5]) if len(sys.argv) > 5 else 0.4
rgb, solid = img[..., :3], img[..., 3] > 0.9


def sat(c):
    mx, mn = c.max(2), c.min(2)
    return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-4), 0)


s = sat(rgb)
p90 = np.percentile(s[solid], 90)
yl = (rgb @ LUMA)[..., None]


def make(m):
    s2 = np.where(s > knee, knee + (s - knee) * m, s)
    f = np.where(s > 1e-4, s2 / np.maximum(s, 1e-4), 1)[..., None]
    return np.clip(yl + (rgb - yl) * f, 0, 1)


lo, hi = 0.0, 1.0  # chroma-around-luma scaling is not exactly HSV saturation: search m
for _ in range(25):
    m = (lo + hi) / 2
    if np.percentile(sat(make(m))[solid], 90) > target:
        hi = m
    else:
        lo = m
out = make(m)
print(f'p90 {p90:.3f} -> {np.percentile(sat(out)[solid], 90):.3f}, mean {s[solid].mean():.3f} -> '
      f'{sat(out)[solid].mean():.3f}, vivid {np.mean(s[solid] > .6)*100:.1f}% -> {np.mean(sat(out)[solid] > .6)*100:.1f}%')
aa_art.save(sys.argv[3], np.concatenate([out, img[..., 3:4]], 2))
