"""Clear leftover white background caught between Catarina's hair strands (after the pipeline).
usage: hair_holes.py <in.png> <out.png> [mask_preview.png]"""
import sys
import numpy as np
import subprocess

def read(p):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(out, np.uint8).reshape(1024, 1024, 4).copy()

def write(p, a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1024x1024", "-i", "-", "-pix_fmt", "rgba", p], input=a.tobytes(), check=True)

img = read(sys.argv[1])
rgb = img[..., :3].astype(np.float32)
mx, mn = rgb.max(-1), rgb.min(-1)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)

yy, xx = np.mgrid[0:1024, 0:1024]
box = lambda x0, x1, y0, y1: (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
# the hair ends either side of her neck, where the export left white background between strands
region = box(398, 470, 200, 334) | box(596, 652, 200, 340)
eyes = (xx >= 440) & (xx <= 590) & (yy >= 180) & (yy <= 245)
region &= ~eyes
# whiteness 0..1: bright and grey
w = np.clip((lum - 112) / 38, 0, 1) * np.clip((0.26 - sat) / 0.12, 0, 1)
w = np.where(region, w, 0)
alpha = img[..., 3].astype(np.float32) * (1 - w)
out = img.copy()
out[..., 3] = alpha.round().astype(np.uint8)
write(sys.argv[2], out)
print("pixels touched:", int((w > 0).sum()), "fully cleared:", int((w >= 1).sum()))
if len(sys.argv) > 3:
    m = np.zeros_like(img)
    m[..., 0] = (w * 255).astype(np.uint8)
    m[..., 3] = 255
    write(sys.argv[3], m)
