"""Card-style pass for characters and places (preview tool, needs numpy + ffmpeg).

  stylize_art.py <in.png> <out.png> leve|medio|forte     (bilateral smooth presets)
  stylize_art.py <in.png> <out.png> [radius=4] [sat=1] [ink=1] [bands=0]   (Kuwahara, blotchy)

Measured against the card art (2026-12-02): characters/places carry 2-5x more fine hard detail
and António/Inês are more saturated (card mean saturation 0.377). This pass:
  1. Kuwahara filter (radius px at 1024): merges fine detail and gradient steps into painted
     patches while keeping the big shapes and edges.
  2. Saturation pulled toward the cards' mean (sat = 0..1 how far).
  3. Heavier main ink lines (difference of Gaussians on luminance, ink = strength).
  4. Optional soft cel bands (bands = number of light levels, 0 = off).
Alpha is kept exactly; colour is computed premultiplied so the transparent ground never bleeds.
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import aa_art  # noqa: E402  (load/save/blur)

CARD_SAT = 0.377
LUMA = np.array([0.3, 0.59, 0.11], np.float32)


def box_mean(a, r):
    """Mean over a (r+1)x(r+1) window anchored at each pixel, for the 4 Kuwahara quadrants."""
    pad = np.pad(a, [(r + 1, r + 1), (r + 1, r + 1)] + [(0, 0)] * (a.ndim - 2), mode="edge")
    s = pad.cumsum(0).cumsum(1)
    s = np.pad(s, [(1, 0), (1, 0)] + [(0, 0)] * (a.ndim - 2))
    h, w = a.shape[:2]
    n = (r + 1) ** 2
    out = {}
    for name, (oy, ox) in {"tl": (-r, -r), "tr": (-r, 0), "bl": (0, -r), "br": (0, 0)}.items():
        y0 = r + 1 + oy; x0 = r + 1 + ox
        y1 = y0 + r + 1; x1 = x0 + r + 1
        out[name] = (s[y1:y1 + h, x1:x1 + w] - s[y0:y0 + h, x1:x1 + w] - s[y1:y1 + h, x0:x0 + w] + s[y0:y0 + h, x0:x0 + w]) / n
    return out


def kuwahara(pm, r):
    y = pm[..., :3] @ LUMA
    m = box_mean(pm, r)
    m1 = box_mean(y, r)
    m2 = box_mean(y * y, r)
    var = np.stack([m2[k] - m1[k] ** 2 for k in m1], 0)
    best = var.argmin(0)
    stack = np.stack([m[k] for k in m1], 0)
    return np.take_along_axis(stack, best[None, ..., None], 0)[0]


def bilateral(pm, r, sr, passes=1):
    """Edge-preserving smooth on premultiplied RGBA: averages neighbours of similar colour only,
    so painted texture/hatching flattens while real edges stay sharp."""
    h, w = pm.shape[:2]
    ss = r / 1.5
    for _ in range(passes):
        pad = np.pad(pm, [(r, r), (r, r), (0, 0)], mode="edge")
        acc = np.zeros_like(pm); tot = np.zeros(pm.shape[:2] + (1,), np.float32)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dy * dy + dx * dx > r * r:
                    continue
                nb = pad[r + dy:r + dy + h, r + dx:r + dx + w]
                d2 = ((nb - pm) ** 2).sum(2, keepdims=True)
                wt = np.exp(-(dy * dy + dx * dx) / (2 * ss * ss)) * np.exp(-d2 / (2 * sr * sr))
                acc += wt * nb; tot += wt
        pm = acc / tot
    return pm


PRESETS = {
    # name: (bilateral radius, colour sigma, passes, kuwahara radius, sat, ink, bands)
    "leve": (3, 0.06, 1, 0, 0.5, 0.4, 0),
    "medio": (4, 0.08, 2, 0, 1.0, 0.7, 0),
    "forte": (4, 0.10, 3, 0, 1.0, 1.0, 0),
}


def stylize_preset(img, name):
    br, sr, passes, kr, sat, ink, bands = PRESETS[name]
    alpha = img[..., 3:4]
    pm = img.copy(); pm[..., :3] *= alpha
    pm = bilateral(pm, br, sr, passes)
    rgb = np.where(pm[..., 3:4] > 1e-4, pm[..., :3] / np.maximum(pm[..., 3:4], 1e-4), img[..., :3])
    return stylize(np.concatenate([rgb, alpha], 2), kr, sat, ink, bands)


def stylize(img, radius=4, sat=1.0, ink=1.0, bands=0):
    alpha = img[..., 3:4]
    pm = img.copy(); pm[..., :3] *= alpha
    if radius > 0:
        k = kuwahara(pm, int(radius))
        k = kuwahara(k, max(1, int(radius) // 2))  # second, smaller pass smooths patch borders
        rgb = np.where(k[..., 3:4] > 1e-4, k[..., :3] / np.maximum(k[..., 3:4], 1e-4), img[..., :3])
    else:
        rgb = img[..., :3].copy()
    solid = alpha[..., 0] > 0.9
    # 2. saturation toward the cards
    if sat > 0:
        mx, mn = rgb.max(2), rgb.min(2)
        cur = (np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-4), 0)[solid]).mean()
        f = 1 + sat * (min(1.0, CARD_SAT / max(cur, 1e-4)) - 1)
        yl = (rgb @ LUMA)[..., None]
        rgb = np.clip(yl + (rgb - yl) * f, 0, 1)
    # 4. soft cel bands on luminance (hue kept)
    if bands:
        yl = rgb @ LUMA
        q = yl * bands
        fl = np.floor(q); fr = q - fl
        t = np.clip((fr - 0.35) / 0.3, 0, 1); t = t * t * (3 - 2 * t)
        yq = (fl + t) / bands
        yq = 0.5 * yq + 0.5 * yl  # half-strength: keeps some painting
        rgb = np.clip(rgb * (yq / np.maximum(yl, 1e-3))[..., None], 0, 1)
    # 3. ink: darken where luminance drops below its surroundings (main lines only)
    if ink > 0:
        yl = rgb @ LUMA
        d = aa_art.blur(yl, 1.2) - aa_art.blur(yl, 3.0)
        line = np.clip((-d - 0.02) / 0.06, 0, 1) * ink
        rgb = rgb * (1 - 0.75 * line[..., None]) + np.array([24, 16, 10], np.float32) / 255 * 0.75 * line[..., None]
    return np.concatenate([np.clip(rgb, 0, 1), alpha], 2)


if __name__ == "__main__":
    a = sys.argv
    if len(a) > 3 and a[3] in PRESETS:
        aa_art.save(a[2], stylize_preset(aa_art.load(a[1]), a[3]))
        sys.exit()
    radius = float(a[3]) if len(a) > 3 else 4
    sat = float(a[4]) if len(a) > 4 else 1.0
    ink = float(a[5]) if len(a) > 5 else 1.0
    bands = int(a[6]) if len(a) > 6 else 0
    aa_art.save(a[2], stylize(aa_art.load(a[1]), radius, sat, ink, bands))
