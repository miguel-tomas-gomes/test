"""Trim a pale cut-out halo: peels pale pixels off the subject's edge, layer by layer, down to the
drawing's own dark line, so the art cleanup's outline hugs the line art (like Belem, Andorinha).

Usage (run from the project root, then send the result through clean_art.py add):
  python scripts/trim_halo.py <src.png> <dst.png> [max_px=5]

A pixel on the edge is peeled when it is pale (light, low saturation) AND a dark ink pixel lies
within max_px inside the subject, so areas without a nearby ink line are never eaten into.
"""
import sys

sys.path.insert(0, "scripts")
import clean_art as ca  # noqa: E402

PALE_LUM = 135  # brighter than this ...
PALE_SAT = 0.42  # ... and less saturated than this counts as halo
DARK_LUM = 95  # the drawing's ink line
# Thickness guard: full peel where the shape is >= ~2*THIN_DEPTH px thick (within THIN_R px),
# fading to none at half that, so thin strokes (steam tips) keep their shape with no steps.
THIN_R, THIN_DEPTH = 7, 8


def lum_sat(px, k):
    r, g, b = px[k], px[k + 1], px[k + 2]
    mx, mn = max(r, g, b), min(r, g, b)
    return 0.3 * r + 0.59 * g + 0.11 * b, ((mx - mn) / mx if mx else 0.0)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    max_px = int(sys.argv[3]) if len(sys.argv) > 3 else 5
    w, h, px = ca.read_png(src)
    px = bytearray(px)
    n = w * h
    # Distance from every pixel to the nearest dark ink pixel of the subject.
    ink = [0] * n
    for i in range(n):
        if px[4 * i + 3] >= 128 and lum_sat(px, 4 * i)[0] < DARK_LUM:
            ink[i] = 255
    to_ink = ca.distance_outside(w, h, ink)
    # Thickness guard: thin strokes (steam tips, spoon ends) are never peeled.
    depth = ca.distance_outside(w, h, px[3::4], inside=True)

    allowed_cache = {}

    def allowed(i):
        """How many layers may be peeled here: fades from max_px on wide shapes to 0 on thin ones."""
        v = allowed_cache.get(i)
        if v is None:
            x, y = i % w, i // w
            r = THIN_R
            m = max(depth[yy * w + xx]
                    for yy in range(max(0, y - r), min(h, y + r + 1))
                    for xx in range(max(0, x - r), min(w, x + r + 1)))
            v = allowed_cache[i] = max(0.0, min(max_px, (m - THIN_DEPTH / 2) * max_px / (THIN_DEPTH / 2)))
        return v

    peeled = 0
    was_peeled = set()
    for layer in range(1, max_px + 1):
        edge = []
        for i in range(n):
            if px[4 * i + 3] < 128:
                continue
            x, y = i % w, i // w
            if (x == 0 or px[4 * (i - 1) + 3] < 128 or x == w - 1 or px[4 * (i + 1) + 3] < 128
                    or y == 0 or px[4 * (i - w) + 3] < 128 or y == h - 1 or px[4 * (i + w) + 3] < 128):
                lum, sat = lum_sat(px, 4 * i)
                if lum > PALE_LUM and sat < PALE_SAT and 0 < to_ink[i] <= max_px and layer <= allowed(i):
                    edge.append(i)
        if not edge:
            break
        for i in edge:
            px[4 * i:4 * i + 4] = b"\0\0\0\0"
            was_peeled.add(i)
        peeled += len(edge)

    # Smooth the new edge: 5x5 majority vote near peeled pixels removes 1-2 px bumps left by a
    # darker speck and fills notches. A filled pixel takes the darkest opaque neighbour (the ink).
    near = set()
    for i in was_peeled:
        x, y = i % w, i // w
        for yy in range(max(0, y - 3), min(h, y + 4)):
            for xx in range(max(0, x - 3), min(w, x + 4)):
                near.add(yy * w + xx)
    solid = [px[4 * i + 3] >= 128 for i in range(n)]
    for i in near:
        x, y = i % w, i // w
        votes = total = 0
        for yy in range(max(0, y - 2), min(h, y + 3)):
            for xx in range(max(0, x - 2), min(w, x + 3)):
                total += 1
                votes += solid[yy * w + xx]
        keep = votes * 2 > total
        if keep == solid[i]:
            continue
        if not keep:
            px[4 * i:4 * i + 4] = b"\0\0\0\0"
            continue
        best = None
        for yy in range(max(0, y - 1), min(h, y + 2)):
            for xx in range(max(0, x - 1), min(w, x + 2)):
                j = yy * w + xx
                if solid[j]:
                    l = lum_sat(px, 4 * j)[0]
                    if best is None or l < best[0]:
                        best = (l, j)
        if best:
            px[4 * i:4 * i + 3] = px[4 * best[1]:4 * best[1] + 3]
            px[4 * i + 3] = 255
    # Faint leftovers outside the new edge go too.
    for i in range(n):
        if 0 < px[4 * i + 3] < 128:
            x, y = i % w, i // w
            near = any(px[4 * (yy * w + xx) + 3] >= 128
                       for yy in range(max(0, y - 1), min(h, y + 2))
                       for xx in range(max(0, x - 1), min(w, x + 2)))
            if not near:
                px[4 * i:4 * i + 4] = b"\0\0\0\0"
    ca.write_png(dst, w, h, px)
    print(f"{src}: peeled {peeled} halo pixels (max {max_px} px deep) -> {dst}")


if __name__ == "__main__":
    main()
