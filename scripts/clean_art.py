"""Card-art cut-out cleanup. Every card illustration in public/cards/ goes through this.

  add     <source.png> [Name.png]  NEW ART: keeps the untouched source in art-backup/originals/,
                                   the cleaned full-size PNG in art-backup/fullsize/, and writes the
                                   game copy public/cards/<Name>.webp (run from the project root)
  web     <in> <out.webp> [max_px=512] [lossless]
                                   game copy of any finished image (PNG, JPEG...; no cleanup): shrink
                                   to fit max_px (0 = keep size), WebP quality 85 or lossless
  stats   <dir>                    count stray specks / faint noise / soft edge pixels per PNG
  preview <in.png> <out.png>       before|after over the card colour (+ a 1:1 zoom of the worst spot)
  clean   <in.png> <out.png>       write the cleaned image

Needs Python 3 (no packages); the WebP step also needs ffmpeg on PATH. Input: 8-bit RGBA PNG with a
transparent background.

Cleanup: (1) drop faint noise (alpha < 24); (2) drop small islands not part of the subject;
(3) firm up the soft edge (alpha curve 24..200 -> 0..255); (4) a thin dark ink outline around
the subject, matching the line art. Cleanup always runs at full size; the game copy is shrunk
afterwards (premultiplied area average, so transparent pixels never tint the edge).
"""
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib
from collections import deque
from pathlib import Path

WEB_MAX = 512  # px, longest side of the game copy (a card is shown at ~150-300 px)
WEB_QUALITY = 85

NOISE_A = 24
ISLAND_MIN = 350  # pixels (at 1024 px) an island needs to be kept
EDGE_HI = 200
OUTLINE_R = 3.0  # px at 1024
OUTLINE_RGB = (24, 16, 10)


def read_png(path):
    data = Path(path).read_bytes()
    pos, idat = 8, b""
    while pos < len(data):
        ln, typ = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + ln]
        if typ == b"IHDR":
            w, h, depth, ctype = struct.unpack(">IIBB", body[:10])
            assert depth == 8 and ctype == 6, f"{path}: expects RGBA8"
        elif typ == b"IDAT":
            idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat)
    stride = w * 4
    prev = bytearray(stride)
    out = bytearray(w * h * 4)
    i = 0
    for y in range(h):
        f = raw[i]
        line = bytearray(raw[i + 1:i + 1 + stride])
        i += 1 + stride
        if f == 1:
            for x in range(4, stride):
                line[x] = (line[x] + line[x - 4]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x - 4] if x >= 4 else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - 4] if x >= 4 else 0
                b = prev[x]
                c = prev[x - 4] if x >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        out[y * stride:(y + 1) * stride] = line
        prev = line
    return w, h, out


def write_png(path, w, h, buf, channels=4):
    stride = w * channels
    raw = b"".join(b"\x00" + bytes(buf[y * stride:(y + 1) * stride]) for y in range(h))
    chunk = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b) & 0xFFFFFFFF)
    ctype = 6 if channels == 4 else 2
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, ctype, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")
    Path(path).write_bytes(png)


def islands(w, h, alpha):
    """Connected components (8-neighbour) of alpha >= NOISE_A. Returns (labels, sizes)."""
    lab = [0] * (w * h)
    sizes = [0]
    for start in range(w * h):
        if alpha[start] < NOISE_A or lab[start]:
            continue
        n = len(sizes)
        lab[start] = n
        q = deque([start])
        size = 0
        while q:
            p = q.popleft()
            size += 1
            y, x = divmod(p, w)
            for dy in (-1, 0, 1):
                yy = y + dy
                if yy < 0 or yy >= h:
                    continue
                for dx in (-1, 0, 1):
                    xx = x + dx
                    if 0 <= xx < w:
                        r = yy * w + xx
                        if not lab[r] and alpha[r] >= NOISE_A:
                            lab[r] = n
                            q.append(r)
        sizes.append(size)
    return lab, sizes


def analyse(w, h, px):
    alpha = px[3::4]
    lab, sizes = islands(w, h, alpha)
    big = max(sizes[1:]) if len(sizes) > 1 else 0
    keep = {i for i, s in enumerate(sizes) if i and (s >= ISLAND_MIN or s >= big * 0.02)}
    faint = sum(1 for a in alpha if 0 < a < NOISE_A)
    specks = [i for i in range(1, len(sizes)) if i not in keep]
    speck_px = sum(sizes[i] for i in specks)
    soft = sum(1 for a in alpha if NOISE_A <= a < EDGE_HI)
    return lab, keep, dict(faint=faint, specks=len(specks), speck_px=speck_px, soft=soft, parts=len(keep))


CHOKE = 1.6  # px of the subject's own edge recoloured as ink (hides the light cut-out fringe)


def distance_outside(w, h, alpha, inside=False):
    """Approximate Euclidean distance (chamfer 3-4, /3) from each pixel to the subject (alpha>=128),
    or with inside=True from each subject pixel to the background."""
    INF = 10 ** 9
    d = [0 if (a >= 128) != inside else INF for a in alpha]
    for y in range(h):
        for x in range(w):
            i = y * w + x
            v = d[i]
            if v == 0:
                continue
            if x > 0: v = min(v, d[i - 1] + 3)
            if y > 0:
                v = min(v, d[i - w] + 3)
                if x > 0: v = min(v, d[i - w - 1] + 4)
                if x < w - 1: v = min(v, d[i - w + 1] + 4)
            d[i] = v
    for y in range(h - 1, -1, -1):
        for x in range(w - 1, -1, -1):
            i = y * w + x
            v = d[i]
            if v == 0:
                continue
            if x < w - 1: v = min(v, d[i + 1] + 3)
            if y < h - 1:
                v = min(v, d[i + w] + 3)
                if x < w - 1: v = min(v, d[i + w + 1] + 4)
                if x > 0: v = min(v, d[i + w - 1] + 4)
            d[i] = v
    return [v / 3.0 for v in d]


def clean(w, h, px, outline=True):
    lab, keep, _ = analyse(w, h, px)
    out = bytearray(px)
    for i in range(w * h):
        a = out[4 * i + 3]
        if a < NOISE_A or lab[i] not in keep:
            out[4 * i:4 * i + 4] = b"\0\0\0\0"
            continue
        out[4 * i + 3] = min(255, round((a - NOISE_A) * 255 / (EDGE_HI - NOISE_A)))
    if outline:
        r, g, b = OUTLINE_RGB
        din = distance_outside(w, h, out[3::4], inside=True)
        for i in range(w * h):
            dd = din[i]
            if dd == 0 or dd > CHOKE + 1:
                continue
            k = max(0.0, min(1.0, CHOKE + 1 - dd)) * 0.85
            for c, sc in enumerate((r, g, b)):
                out[4 * i + c] = round(out[4 * i + c] * (1 - k) + sc * k)
        dist = distance_outside(w, h, out[3::4])
        for i in range(w * h):
            dd = dist[i]
            if dd == 0 or dd > OUTLINE_R + 1:
                continue
            k = max(0.0, min(1.0, OUTLINE_R + 1 - dd))  # 1 inside the stroke, soft last pixel
            ka = round(255 * k)
            a = out[4 * i + 3]
            if ka <= a:
                continue
            # stroke goes UNDER the existing (semi-transparent) edge pixel
            fa = a / 255.0
            na = fa + (ka / 255.0) * (1 - fa)
            for c, sc in enumerate((r, g, b)):
                out[4 * i + c] = round((out[4 * i + c] * fa + sc * (ka / 255.0) * (1 - fa)) / na)
            out[4 * i + 3] = round(na * 255)
    return out


def over_card(w, h, px, step):
    """Composite over the blue card colour, downsampled by `step` (box filter). RGB bytes."""
    ow, oh = w // step, h // step
    res = bytearray(ow * oh * 3)
    for oy in range(oh):
        t = oy / oh
        bg = (round(11 + (23 - 11) * t), round(33 + (66 - 33) * t), round(73 + (140 - 73) * t))
        for ox in range(ow):
            acc = [0, 0, 0]
            for sy in range(step):
                base = ((oy * step + sy) * w + ox * step) * 4
                for sx in range(step):
                    j = base + 4 * sx
                    a = px[j + 3]
                    for c in range(3):
                        acc[c] += (px[j + c] * a + bg[c] * (255 - a)) // 255
            n = step * step
            o = (oy * ow + ox) * 3
            res[o:o + 3] = bytes(v // n for v in acc)
    return ow, oh, res


def preview(src, dst):
    w, h, px = read_png(src)
    lab, keep, st = analyse(w, h, px)
    cleaned = clean(w, h, px)
    # Worst spot: densest removed-speck area (or the edge), 256 x 256 crop at 1:1.
    best, bx, by = -1, 0, 0
    for cy in range(0, h - 256, 64):
        for cx in range(0, w - 256, 64):
            s = 0
            for y in range(cy, cy + 256, 4):
                row = y * w
                for x in range(cx, cx + 256, 4):
                    i = row + x
                    if px[4 * i + 3] and (px[4 * i + 3] < NOISE_A or lab[i] not in keep):
                        s += 1
            if s > best:
                best, bx, by = s, cx, cy
    half = 2
    a_w, a_h, a = over_card(w, h, px, half)
    b_w, b_h, b = over_card(w, h, cleaned, half)
    crop = lambda buf: bytearray(b"".join(bytes(buf[((by + y) * w + bx) * 4:((by + y) * w + bx + 256) * 4]) for y in range(256)))
    za_w, za_h, za = over_card(256, 256, crop(px), 1)
    zb_w, zb_h, zb = over_card(256, 256, crop(cleaned), 1)
    gap = 12
    W = a_w * 2 + gap
    H = a_h + gap + 256
    canvas = bytearray([20, 20, 20] * W * H)
    def put(buf, bw, bh, ox, oy):
        for y in range(bh):
            canvas[((oy + y) * W + ox) * 3:((oy + y) * W + ox + bw) * 3] = buf[y * bw * 3:(y + 1) * bw * 3]
    put(a, a_w, a_h, 0, 0)
    put(b, b_w, b_h, a_w + gap, 0)
    # zooms are drawn 2x so specks are visible
    def up2(buf):
        o = bytearray(512 * 256 * 3 * 2)
        for y in range(256):
            for x in range(256):
                p = buf[(y * 256 + x) * 3:(y * 256 + x) * 3 + 3]
                for dy in (0, 1):
                    for dx in (0, 1):
                        j = ((2 * y + dy) * 512 + 2 * x + dx) * 3
                        o[j:j + 3] = p
        return o
    H = a_h + gap + 512
    canvas = canvas + bytearray([20, 20, 20] * W * (H - (a_h + gap + 256)))
    put(up2(za), 512, 512, 0, a_h + gap)
    put(up2(zb), 512, 512, a_w + gap, a_h + gap)
    write_png(dst, W, H, canvas, 3)
    print(Path(src).name, st, f"zoom at ({bx},{by})")


def _area_weights(n_in, n_out):
    """For each output index, the (source index, weight) pairs of a box covering it."""
    s = n_in / n_out
    out = []
    for o in range(n_out):
        a, b = o * s, (o + 1) * s
        taps = []
        i = int(a)
        while i < b and i < n_in:
            wgt = min(b, i + 1) - max(a, i)
            if wgt > 1e-9:
                taps.append((i, wgt / s))
            i += 1
        out.append(taps)
    return out


def shrink(w, h, px, max_side=WEB_MAX):
    """Area-average an RGBA image so its longest side is at most max_side (premultiplied alpha)."""
    if max_side <= 0 or max(w, h) <= max_side:
        return w, h, bytearray(px)
    k = max_side / max(w, h)
    W, H = max(1, round(w * k)), max(1, round(h * k))
    wx, wy = _area_weights(w, W), _area_weights(h, H)
    # Horizontal pass, premultiplied floats.
    rows = []
    for y in range(h):
        base = y * w * 4
        row = [0.0] * (W * 4)
        for X, taps in enumerate(wx):
            r = g = b = a = 0.0
            for i, wt in taps:
                j = base + 4 * i
                al = px[j + 3] * wt
                r += px[j] * al
                g += px[j + 1] * al
                b += px[j + 2] * al
                a += al
            o = 4 * X
            row[o], row[o + 1], row[o + 2], row[o + 3] = r, g, b, a
        rows.append(row)
    # Vertical pass, then un-premultiply.
    out = bytearray(W * H * 4)
    for Y, taps in enumerate(wy):
        acc = [0.0] * (W * 4)
        for i, wt in taps:
            src = rows[i]
            for c in range(W * 4):
                acc[c] += src[c] * wt
        o = Y * W * 4
        for X in range(W):
            r, g, b, a = acc[4 * X:4 * X + 4]
            j = o + 4 * X
            if a > 0:
                out[j] = min(255, round(r / a))
                out[j + 1] = min(255, round(g / a))
                out[j + 2] = min(255, round(b / a))
            out[j + 3] = min(255, round(a))
    return W, H, out


def write_webp(path, w, h, px, max_side=WEB_MAX, lossless=False):
    """Shrink and save as WebP through ffmpeg (alpha is always stored losslessly)."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        sys.exit("ffmpeg not found on PATH (needed for the WebP game copy)")
    W, H, small = shrink(w, h, px, max_side)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_png = Path(tmp) / "web.png"
        write_png(tmp_png, W, H, small)
        codec = ["-lossless", "1"] if lossless else ["-lossless", "0", "-quality", str(WEB_QUALITY), "-pix_fmt", "yuva420p"]
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(tmp_png),
                        "-c:v", "libwebp", *codec, "-compression_level", "6", str(path)], check=True)
    return W, H


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stats":
        for p in sorted(Path(sys.argv[2]).glob("*.png")):
            if p.name == "Verso.png":
                continue
            w, h, px = read_png(p)
            print(f"{p.name:16}", analyse(w, h, px)[2], flush=True)
    elif mode == "preview":
        preview(sys.argv[2], sys.argv[3])
    elif mode == "clean":
        w, h, px = read_png(sys.argv[2])
        write_png(sys.argv[3], w, h, clean(w, h, px))
    elif mode == "web":
        side = int(sys.argv[4]) if len(sys.argv) > 4 else WEB_MAX
        lossless = "lossless" in sys.argv[5:]
        rgba = None
        if Path(sys.argv[2]).suffix.lower() == ".png":
            try:
                rgba = read_png(sys.argv[2])
            except AssertionError:
                rgba = None  # opaque RGB PNG: handled like a JPEG below
        if rgba:
            w, h, px = rgba
            W, H = write_webp(sys.argv[3], w, h, px, side, lossless=lossless)
            print(f"{sys.argv[3]}: {W}x{H}")
        else:
            # Opaque sources (JPEG, RGB PNG): no alpha to premultiply, so ffmpeg scales directly.
            ffmpeg = shutil.which("ffmpeg") or sys.exit("ffmpeg not found on PATH")
            fit = (f"scale='if(gt(iw,ih),min(iw,{side}),-2)':'if(gt(iw,ih),-2,min(ih,{side}))':flags=area"
                   if side > 0 else "null")
            codec = ["-lossless", "1"] if lossless else ["-lossless", "0", "-quality", str(WEB_QUALITY)]
            subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", sys.argv[2], "-vf", fit,
                            "-c:v", "libwebp", *codec, "-compression_level", "6", sys.argv[3]], check=True)
            print(f"{sys.argv[3]}: written")
    elif mode == "add":
        src = Path(sys.argv[2])
        name = Path(sys.argv[3] if len(sys.argv) > 3 else src.name).with_suffix(".png").name
        backup = Path("art-backup/originals") / name
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, backup)
        w, h, px = read_png(backup)
        cleaned = clean(w, h, px)
        # Edge-following anti-aliasing, "Forte" (approved 2026-12-02). Needs numpy.
        sys.path.insert(0, str(Path(__file__).parent))
        import aa_art
        cleaned = aa_art.antialias_bytes(w, h, cleaned, aa_art.CARD_LENGTH)
        full = Path("art-backup/fullsize") / name
        full.parent.mkdir(parents=True, exist_ok=True)
        write_png(full, w, h, cleaned)
        web = Path("public/cards") / Path(name).with_suffix(".webp").name
        write_webp(web, w, h, cleaned)
        print(f"{name}: original kept in {backup}, cleaned full size in {full}, game copy {web}"
              f' (set "image": "{web.name}")')
