"""Shared game-copy encoding for the background songs (used by generate_bgm_*.py).

Each song is rendered to a lossless master WAV (kept in audio-backup/masters/), then encoded here to
the two files the game ships: <name>.ogg (most browsers) and <name>.m4a (Safari / older iPhones).
Change the settings below to re-encode every song the same way.

Usage (re-encode an existing master without re-rendering):
  python scripts/music_encode.py <master.wav> <out.ogg>
"""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

# Mono, Vorbis q5 (~90 kbps mono): picked by the user in the listening test (music-preview, 2026-12-01,
# version "C"). Halves the decoded memory of a song (~12 MB instead of ~24 MB for Taberna).
VORBIS_QUALITY = "5"   # libvorbis -q:a
AAC_BITRATE = "96k"    # mono AAC twin for Safari / older iPhones
CHANNELS = 1           # 1 = mono, 2 = stereo


def encode(master: Path, out_ogg: Path, ffmpeg: str | None = None) -> None:
    ffmpeg = ffmpeg or shutil.which("ffmpeg")
    if not ffmpeg:
        sys.exit("ffmpeg not found on PATH")
    out_ogg.parent.mkdir(parents=True, exist_ok=True)
    base = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(master), "-ac", str(CHANNELS)]
    subprocess.run([*base, "-c:a", "libvorbis", "-q:a", VORBIS_QUALITY, str(out_ogg)], check=True)
    m4a = out_ogg.with_suffix(".m4a")
    subprocess.run([*base, "-c:a", "aac", "-b:a", AAC_BITRATE, str(m4a)], check=True)
    print(f"wrote {out_ogg} ({out_ogg.stat().st_size / 1024:.0f} KB) and {m4a.name} ({m4a.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    encode(Path(sys.argv[1]), Path(sys.argv[2]))
