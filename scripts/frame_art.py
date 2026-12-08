"""Bake framing into a card source before `clean_art.py add` (bilinear, premultiplied alpha).

  frame_art.py <src.png> <dst.png> <scale> <ax%> <ay%> [dy%] [dx%]

scale k about the fixed point (ax%, ay%) of the image, then move by (dx%, dy%) of the image size
(+ = right / down). Same canvas size; whatever leaves the canvas is dropped, new area is transparent.
Example: Camoes 0.82 50 100 (shrink 18% toward the bottom centre); Alheira 1 50 100 8 (down 8%).
Pure Python (reads/writes PNG with clean_art's helpers). Input: 8-bit RGBA PNG.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from clean_art import read_png, write_png  # noqa: E402


def frame(w, h, px, k, ax, ay, dx=0.0, dy=0.0):
    fx, fy = ax / 100 * w, ay / 100 * h
    ox, oy = dx / 100 * w, dy / 100 * h
    # premultiply once
    pm = [0.0] * (w * h * 4)
    for i in range(w * h):
        a = px[i * 4 + 3] / 255
        pm[i * 4] = px[i * 4] * a
        pm[i * 4 + 1] = px[i * 4 + 1] * a
        pm[i * 4 + 2] = px[i * 4 + 2] * a
        pm[i * 4 + 3] = px[i * 4 + 3]
    out = bytearray(w * h * 4)
    inv = 1 / k
    for y in range(h):
        sy = (y + 0.5 - oy - fy) * inv + fy - 0.5
        y0 = int(sy // 1)
        ty = sy - y0
        if y0 < -1 or y0 >= h:
            continue
        for x in range(w):
            sx = (x + 0.5 - ox - fx) * inv + fx - 0.5
            x0 = int(sx // 1)
            if x0 < -1 or x0 >= w:
                continue
            tx = sx - x0
            acc = [0.0, 0.0, 0.0, 0.0]
            for yy, wy in ((y0, 1 - ty), (y0 + 1, ty)):
                if wy == 0 or yy < 0 or yy >= h:
                    continue
                for xx, wx in ((x0, 1 - tx), (x0 + 1, tx)):
                    wgt = wx * wy
                    if wgt == 0 or xx < 0 or xx >= w:
                        continue
                    j = (yy * w + xx) * 4
                    acc[0] += pm[j] * wgt
                    acc[1] += pm[j + 1] * wgt
                    acc[2] += pm[j + 2] * wgt
                    acc[3] += pm[j + 3] * wgt
            a = acc[3]
            if a < 0.5:
                continue
            o = (y * w + x) * 4
            m = 255 / a
            out[o] = min(255, round(acc[0] * m))
            out[o + 1] = min(255, round(acc[1] * m))
            out[o + 2] = min(255, round(acc[2] * m))
            out[o + 3] = min(255, round(a))
    return out


if __name__ == "__main__":
    if len(sys.argv) < 6:
        sys.exit(__doc__)
    src, dst = sys.argv[1], sys.argv[2]
    k, ax, ay = (float(v) for v in sys.argv[3:6])
    dy = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0
    dx = float(sys.argv[7]) if len(sys.argv) > 7 else 0.0
    w, h, px = read_png(src)
    write_png(dst, w, h, frame(w, h, px, k, ax, ay, dx, dy))
    print(f"{dst}: {w}x{h} scale {k} about ({ax}%, {ay}%), move ({dx}%, {dy}%)")
