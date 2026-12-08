"""Clears faint alpha noise from a cut-out: every pixel below `min` alpha becomes fully transparent.

Some exported cut-outs keep a haze of nearly invisible coloured specks (alpha 1-63) where the
background should be empty; on screen they show as a sparkly noise over whatever is behind.

    python -I scripts/alpha_floor.py <src.png> <dst.png> [min=64]

Pure Python (uses clean_art's PNG reader/writer). Feed the result to `clean_art.py web`.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from clean_art import read_png, write_png  # noqa: E402

if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    floor = int(sys.argv[3]) if len(sys.argv) > 3 else 64
    w, h, px = read_png(src)
    px = bytearray(px)
    cleared = 0
    for i in range(3, len(px), 4):
        if 0 < px[i] < floor:
            px[i - 3] = px[i - 2] = px[i - 1] = px[i] = 0
            cleared += 1
    write_png(dst, w, h, px)
    print(f"{dst}: {cleared} faint pixels cleared (alpha < {floor})")
