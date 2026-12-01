"""Edge pre-pass: anti-aliased alpha + pale edge pixels inked. Usage: edgefix.py src dst band"""
import sys
sys.path.insert(0, r'scripts')
import clean_art as ca
src, dst, band = sys.argv[1], sys.argv[2], float(sys.argv[3])
# Optional 4th argument "hard": firm up soft, faded edges (a cut-out that fades into the old
# background) before anything else, so the outline lands on a real edge instead of a haze.
hard = len(sys.argv) > 4 and sys.argv[4] == 'hard'
w, h, px = ca.read_png(src)
px = bytearray(px)
a = list(px[3::4])
if hard:
    a = [0 if v < 96 else 255 if v > 200 else round((v - 96) * 255 / 104) for v in a]

def box(vals, r):
    # separable box blur, clamp at edges
    out = [0.0] * (w * h)
    for y in range(h):
        row = vals[y * w:(y + 1) * w]; s = sum(row[0:r + 1]) + row[0] * r
        for x in range(w):
            out[y * w + x] = s / (2 * r + 1)
            s += row[min(w - 1, x + r + 1)] - row[max(0, x - r)]
    res = [0.0] * (w * h)
    for x in range(w):
        col = [out[y * w + x] for y in range(h)]; s = sum(col[0:r + 1]) + col[0] * r
        for y in range(h):
            res[y * w + x] = s / (2 * r + 1)
            s += col[min(h - 1, y + r + 1)] - col[max(0, y - r)]
    return res

# 1. Anti-alias: blur the mask twice (r=1) and re-sharpen to a ~1.5 px soft band.
b = box(box(a, 1), 1)
for i in range(w * h):
    t = max(0.0, min(1.0, (b[i] - 48) / (208 - 48)))
    na = round(255 * t * t * (3 - 2 * t))
    if na > 0 and a[i] == 0:
        # newly covered pixel: take the colour of the darkest opaque neighbour (the ink line)
        x, y = i % w, i // w; best = None
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                xx, yy = x + dx, y + dy
                if 0 <= xx < w and 0 <= yy < h and a[yy * w + xx] >= 128:
                    k = (yy * w + xx) * 4; l = px[k] + px[k + 1] + px[k + 2]
                    if best is None or l < best[0]: best = (l, k)
        if best: px[4 * i:4 * i + 3] = px[best[1]:best[1] + 3]
    px[4 * i + 3] = na

# 2. Pale pixels within `band` px of the edge -> ink (hides rim highlights that read as a halo).
din = ca.distance_outside(w, h, px[3::4], inside=True)
INK = (24, 16, 10)
changed = 0
for i in range(w * h):
    d = din[i]
    if d == 0 or d > band:
        continue
    k = 4 * i
    r, g, bl = px[k], px[k + 1], px[k + 2]
    mx, mn = max(r, g, bl), min(r, g, bl)
    lum = 0.3 * r + 0.59 * g + 0.11 * bl
    sat = (mx - mn) / mx if mx else 0
    if lum < 120 or sat > 0.45:
        continue
    f = min(1.0, (lum - 120) / 60) * min(1.0, (band + 1 - d) / 2) * (1 - sat / 0.45)
    if f <= 0: continue
    for c, s in enumerate(INK):
        px[k + c] = round(px[k + c] * (1 - f) + s * f)
    changed += 1
ca.write_png(dst, w, h, px)
print(src, 'edge pixels inked:', changed)
