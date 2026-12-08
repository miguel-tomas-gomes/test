"""Edge-following anti-aliasing for card art (preview tool, needs numpy + ffmpeg).

  aa_art.py <in.png> <out.png> [length=7] [strength=1]

clean_art.py add runs this automatically at length 7 ("Forte", picked by the user 2026-12-02).

Smooths stair-stepped lines and silhouettes ALONG their direction only, so edges get smooth
without the picture going soft: a colour structure tensor finds each pixel's edge direction,
and pixels on clear, coherent edges are averaged with their neighbours along that edge
(Gaussian, +-length px at 1024). Flat areas and texture (no single direction) are left alone.
Works on premultiplied RGBA, so the cut-out edge and outline are smoothed too.
"""
import subprocess
import sys

import numpy as np


def load(path):
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=width,height", "-of", "csv=p=0", path], capture_output=True, text=True, check=True)
    w, h = map(int, probe.stdout.strip().split(","))
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(h, w, 4).astype(np.float32) / 255.0


def save(path, img):
    h, w = img.shape[:2]
    data = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}",
                    "-i", "-", "-pix_fmt", "rgba", path], input=data, check=True)


def blur(a, sigma):
    r = int(3 * sigma + 0.5)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        p = np.pad(a, [(r, r) if i == axis else (0, 0) for i in range(a.ndim)], mode="edge")
        out = np.zeros_like(a)
        n = a.shape[axis]
        for i, wt in enumerate(k):
            out += wt * (p[i:i + n] if axis == 0 else p[:, i:i + n])
        a = out
    return a


def sample(img, y, x):
    """Bilinear sample of HxWxC at float coords (clamped)."""
    h, w = img.shape[:2]
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0 = x.astype(np.int32); y0 = y.astype(np.int32)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    a = img[y0, x0]; b = img[y0, x0 + 1]; c = img[y0 + 1, x0]; d = img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def antialias(img, length=4.0, strength=1.0):
    h, w = img.shape[:2]
    pm = img.copy()
    pm[..., :3] *= pm[..., 3:4]
    # Structure tensor over all 4 premultiplied channels (alpha catches the silhouette).
    ts = max(2.5, 0.7 * length)  # tensor scale: follows the whole line, not each step
    src = blur(pm, 0.8)
    gy = np.zeros_like(src); gx = np.zeros_like(src)
    gy[1:-1] = (src[2:] - src[:-2]) / 2
    gx[:, 1:-1] = (src[:, 2:] - src[:, :-2]) / 2
    j11 = blur((gx * gx).sum(2), ts)
    j22 = blur((gy * gy).sum(2), ts)
    j12 = blur((gx * gy).sum(2), ts)
    tr = j11 + j22
    det_term = np.sqrt((j11 - j22) ** 2 + 4 * j12 ** 2)
    l1 = (tr + det_term) / 2; l2 = (tr - det_term) / 2
    coh = ((l1 - l2) / (l1 + l2 + 1e-8)) ** 2
    # Edge strength: only real edges (lines, silhouette), not paper grain.
    mag = np.sqrt(l1)
    edge = np.clip((mag - 0.015) / 0.05, 0, 1)
    wgt = np.clip(coh * edge * strength, 0, 1)[..., None]
    # Tangent = eigenvector of the smaller eigenvalue.
    theta = 0.5 * np.arctan2(2 * j12, j11 - j22)  # gradient direction
    ty, tx = np.cos(theta), -np.sin(theta)        # perpendicular to it
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    acc = np.zeros_like(pm); tot = 0.0
    sig = length / 2.0
    steps = np.arange(-length, length + 0.01, 1.0)
    for t in steps:
        wt = float(np.exp(-0.5 * (t / sig) ** 2))
        acc += wt * (pm if t == 0 else sample(pm, yy + t * ty, xx + t * tx))
        tot += wt
    sm = acc / tot
    out = pm * (1 - wgt) + sm * wgt
    a = out[..., 3:4]
    rgb = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return np.concatenate([np.clip(rgb, 0, 1), a], 2)


CARD_LENGTH = 7.0  # "Forte": the strength the user picked for card art (2026-12-02)


def antialias_bytes(w, h, buf, length=CARD_LENGTH):
    """RGBA8 bytes in, RGBA8 bytearray out (for clean_art.py)."""
    img = np.frombuffer(bytes(buf), np.uint8).reshape(h, w, 4).astype(np.float32) / 255.0
    out = antialias(img, length)
    return bytearray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())


if __name__ == "__main__":
    length = float(sys.argv[3]) if len(sys.argv) > 3 else CARD_LENGTH
    strength = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
    save(sys.argv[2], antialias(load(sys.argv[1]), length, strength))
