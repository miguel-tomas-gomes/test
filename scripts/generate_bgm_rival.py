"""
Generates "Rival": an original, cheeky theme for the rival student, D minor, 100 BPM, 4/4.

File = a 1-bar entrance sting (chromatic run up + pizzicato stab + snare flam) followed by an
8-bar loop (19.2 s). The game plays the file once from 0 and loops [1 bar, end].

Arrangement (school instruments in a mischievous mood)
  ch 0 Bassoon (70)  staccato sneaky eighths, the main line
  ch 1 Clarinet (71) smug answers in the even bars
  ch 2 Pizzicato (45) chord tones on 2 and 4
  ch 3 Glockenspiel (9) a wink at the end of the phrase
  ch 9 drums: soft snare on 2 and 4, quiet closed hats on the off-beats

Pipeline as the other songs: sting + 3 loop passes -> FluidSynth -> ffmpeg filters; keeps the
sting + the middle pass, blending the loop start from what really follows its end (clean wrap).

Usage
  python scripts/generate_bgm_rival.py --fluidsynth PATH --bank PATH [--ffmpeg PATH]
                                       [--out ...] [--master ...] [--gain 1.0]
"""

from __future__ import annotations

import argparse
import array
import math
import random
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from midiutil import MIDIFile

BPM = 100
BAR = 4
BSN, CLA, PIZZ, GLOCK, DRUM = 0, 1, 2, 3, 9
LOOP_BARS = 8
INTRO_BARS = 1

# Loop: chord per bar + bassoon eighths (None = rest; every note is staccato).
CHORDS = ["Dm", "Dm", "Gm6", "A7", "Dm", "Bb7", "Em7b5/A7", "Dm"]
PIZZ_V = {
    "Dm": [62, 65, 69], "Gm6": [62, 64, 67, 70], "A7": [61, 64, 67],
    "Bb7": [62, 65, 68], "Em7b5/A7": [61, 64, 67],
}
BASSOON = [
    [50, None, 57, None, 50, 53, 52, 49],
    [50, None, 57, None, 58, 57, 56, 55],
    [43, None, 50, None, 55, 58, 57, 55],
    [45, None, 52, None, 55, 45, 47, 49],
    [50, None, 57, None, 50, 53, 52, 49],
    [46, None, 53, None, 56, None, 58, None],
    [52, None, 55, 58, 57, None, 61, None],
    [50, None, None, None, None, 45, 47, 49],
]
# v2 (2026-12-08): the user liked only v1's last bar, so its clarinet hook (D C# D A D, a quick
# neighbour-note turn landing on a held note) now runs through EVERY bar, moved over the chords,
# with a glockenspiel wink at the end of each 2-bar phrase. v1's sparse answers are gone.
def _hook(top: int, low: int, tail: list[tuple[float, float, int]]) -> list[tuple[float, float, int]]:
    return [(0, 0.45, top), (0.5, 0.45, top - 1), (1, 0.45, top), (1.5, 0.45, low), (2, 0.9, top)] + tail


CLARINET = {
    0: _hook(74, 69, [(3, 0.45, 77), (3.5, 0.45, 76)]),                       # Dm
    1: [(0, 0.45, 74), (0.5, 0.45, 76), (1, 0.45, 77), (1.5, 0.45, 79), (2, 0.9, 81)],
    2: _hook(79, 74, [(3, 0.45, 82), (3.5, 0.45, 81)]),                       # Gm6
    3: [(0, 0.45, 79), (0.5, 0.45, 77), (1, 0.45, 76), (1.5, 0.45, 73), (2, 0.9, 76)],
    4: _hook(74, 69, [(3, 0.45, 77), (3.5, 0.45, 76)]),                       # Dm
    5: _hook(77, 74, [(3, 0.45, 80), (3.5, 0.45, 82)]),                       # Bb7
    6: [(0, 0.45, 79), (0.5, 0.45, 76), (1, 0.45, 74), (1.5, 0.45, 70),       # Em7b5 -> A7
        (2, 0.45, 73), (2.5, 0.45, 76), (3, 0.45, 79), (3.5, 0.45, 81)],
    7: _hook(74, 69, []),                                                      # Dm, the v1 ending
}
GLOCK_WINK = {1: [(2, 0.4, 86), (2.5, 0.6, 93)], 3: [(2, 0.4, 88), (2.5, 0.6, 93)],
              5: [(2, 0.4, 89), (2.5, 0.6, 94)], 7: [(2, 0.4, 86), (2.5, 0.6, 93)]}
# Sting (bar 0): chromatic run up in unison (clarinet + bassoon an octave below), stab on beat 3.
STING_RUN = [62, 63, 64, 65, 66, 67]


# v1 (the first render): sparse clarinet answers in the even bars, one glock wink at the very end,
# bar 4's bassoon without the pickup. The user found it simpler than v2 (2026-12-08).
CLARINET_V1 = {
    1: [(2, 0.3, 73), (2.33, 0.3, 74), (3, 0.9, 81)],
    3: [(2, 0.45, 76), (2.5, 0.45, 73), (3, 0.45, 79), (3.5, 0.45, 76)],
    5: [(2, 0.45, 77), (2.5, 0.45, 80), (3, 0.9, 82)],
    7: [(0, 0.45, 74), (0.5, 0.45, 73), (1, 0.45, 74), (1.5, 0.45, 69), (2, 0.9, 74)],
}
GLOCK_WINK_V1 = {7: [(2, 0.4, 86), (2.5, 0.6, 93)]}
BASSOON_V1_BAR4 = [45, None, 52, None, 55, None, 49, None]
TUNE = "v2"

PALETTE = "wind"  #"wind" = bassoon/clarinet/pizzicato/glock; "piano" = all on piano, no glock


def build_midi(passes: int, seed: int = 11) -> MIDIFile:
    rnd = random.Random(seed)
    piano = PALETTE == "piano"
    if piano:
        # Left hand = the bassoon line, right hand = the clarinet hook, soft off-beat chords between.
        chans = {BSN: ("Piano LH", 0, 92, 52, 45), CLA: ("Piano RH", 0, 100, 74, 50),
                 PIZZ: ("Piano chords", 0, 62, 64, 50), GLOCK: ("unused", 0, 0, 64, 0),
                 DRUM: ("Drums", 0, 64, 64, 40)}
    else:
        chans = {BSN: ("Bassoon", 70, 96, 54, 50), CLA: ("Clarinet", 71, 84, 76, 60),
                 PIZZ: ("Pizzicato", 45, 84, 40, 55), GLOCK: ("Glockenspiel", 9, 56, 90, 70),
                 DRUM: ("Drums", 0, 70, 64, 40)}
    midi = MIDIFile(len(chans), deinterleave=False)
    track = {ch: i for i, ch in enumerate(chans)}
    midi.addTempo(0, 0, BPM)
    for ch, (name, prog, vol, pan, rev) in chans.items():
        t = track[ch]
        midi.addTrackName(t, 0, name)
        midi.addProgramChange(t, ch, 0, prog)
        for cc, val in ((7, vol), (10, pan), (91, rev), (93, 0)):
            midi.addControllerEvent(t, ch, 0, cc, val)

    def vel(v: float, s: int = 4) -> int:
        return max(1, min(127, int(round(v)) + rnd.randint(-s, s)))

    def hum(s: float = 0.01) -> float:
        return rnd.uniform(-s, s)

    def note(ch: int, p: int, start: float, length: float, v: int) -> None:
        if piano and ch == GLOCK:
            return
        if piano and ch == BSN:
            length = max(length, 0.4)  # piano: detached, not clipped
        if piano and ch == PIZZ:
            length, v = 0.42, max(1, v - 14)
        midi.addNote(track[ch], ch, p, max(0.0, start), length, v)

    # Sting.
    rnd.seed(seed)
    for k, p in enumerate(STING_RUN):
        note(CLA, p + 12, k * 0.5, 0.4, vel(62 + 4 * k, 2))
        note(BSN, p - 12, k * 0.5, 0.35, vel(70 + 3 * k, 2))
    note(CLA, 81, 3, 0.35, vel(96, 1))
    note(BSN, 45, 3, 0.35, vel(98, 1))
    for p in PIZZ_V["Dm"] + [74]:
        note(PIZZ, p, 3, 0.4, vel(92, 2))
    note(DRUM, 38, 2.96, 0.1, 54)   # flam: grace, then the hit
    note(DRUM, 38, 3.0, 0.1, 92)
    note(DRUM, 49, 3.0, 0.5, 52)    # light crash

    for n in range(LOOP_BARS * passes):
        i = n % LOOP_BARS
        rnd.seed(seed * 1000 + i)
        t0 = (INTRO_BARS + n) * BAR
        chord = CHORDS[i]
        v1 = TUNE == "v1"
        bsn = BASSOON_V1_BAR4 if v1 and i == 3 else BASSOON[i]
        for k, p in enumerate(bsn):
            if p is not None:
                note(BSN, p, t0 + k * 0.5 + hum(), 0.26, vel(84 if k % 2 == 0 else 72))
        for b in (1, 3):
            for p in PIZZ_V[chord]:
                note(PIZZ, p, t0 + b + hum(0.006), 0.3, vel(66 if b == 1 else 60, 3))
        for b, length, p in (CLARINET_V1 if v1 else CLARINET).get(i, []):
            note(CLA, p, t0 + b + hum(0.006), length, vel(80 if length > 0.5 else 74))
        for b, length, p in (GLOCK_WINK_V1 if v1 else GLOCK_WINK).get(i, []):
            note(GLOCK, p, t0 + b, length, vel(58, 2))
        for b in (1, 3):
            note(DRUM, 38, t0 + b + hum(0.005), 0.1, vel(40, 4))
        for k in range(8):
            if k % 2 == 1:
                note(DRUM, 42, t0 + k * 0.5 + 0.04, 0.1, vel(30, 4))  # a hint of lazy swing
    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def beats_s(beats: float) -> float:
    return beats * int(60_000_000 / BPM) / 1_000_000


def cut(src: Path, dst: Path, fade_s: float = 0.06) -> None:
    """Keep the sting + the middle loop pass. The middle pass's start is blended from what really
    follows its end (so end -> loop start is seamless); the sting is joined to it with a short
    crossfade from the true continuation of the sting."""
    with wave.open(str(src)) as w:
        ch, sw, sr = w.getnchannels(), w.getsampwidth(), w.getframerate()
        pcm = array.array("h", w.readframes(w.getnframes()))
    intro = round(beats_s(INTRO_BARS * BAR) * sr)
    loop = round(beats_s(LOOP_BARS * BAR) * sr)
    f = round(fade_s * sr)
    a = intro + loop                  # middle pass starts here
    body = pcm[a * ch:(a + loop) * ch]
    nxt = pcm[(a + loop) * ch:(a + loop + f) * ch]
    for i in range(f):
        g = 0.5 - 0.5 * math.cos(math.pi * i / f)
        for c in range(ch):
            k = i * ch + c
            body[k] = max(-32768, min(32767, round(nxt[k] * (1 - g) + body[k] * g)))
    # The sting's last 60 ms fade into what led into the middle pass in the render (the end of
    # pass 1), so the sting reaches the loop start exactly the way the loop's own end does.
    sting = pcm[:intro * ch]
    lead = pcm[(a - f) * ch:a * ch]
    base = (intro - f) * ch
    for i in range(f):
        g = 0.5 - 0.5 * math.cos(math.pi * i / f)
        for c in range(ch):
            k = i * ch + c
            sting[base + k] = max(-32768, min(32767, round(sting[base + k] * (1 - g) + lead[k] * g)))
    out = sting + body
    with wave.open(str(dst), "wb") as w:
        w.setnchannels(ch); w.setsampwidth(sw); w.setframerate(sr)
        w.writeframes(out.tobytes())


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    ap.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    ap.add_argument("--bank")
    ap.add_argument("--out", default="public/audio/music/08-rival.ogg")
    ap.add_argument("--master", default="audio-backup/masters/08-rival.wav")
    ap.add_argument("--gain", default="2.9")  # v1 piano -21.3 LUFS; v2 piano 2.24, v1 wind 1.55, v2 wind 1.23
    ap.add_argument("--palette", default="piano", choices=["wind", "piano"])
    ap.add_argument("--tune", default="v1", choices=["v1", "v2"])
    a = ap.parse_args()
    global PALETTE, TUNE
    PALETTE, TUNE = a.palette, a.tune
    missing = [n for n, v in (("--fluidsynth", a.fluidsynth), ("--ffmpeg", a.ffmpeg), ("--bank", a.bank)) if not v]
    if missing:
        print("missing: " + ", ".join(missing), file=sys.stderr)
        return 2
    out, master = Path(a.out), Path(a.master)
    master.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="bgm_") as tmp:
        mid, wav, flt = Path(tmp) / "rival.mid", Path(tmp) / "render.wav", Path(tmp) / "filtered.wav"
        with open(mid, "wb") as fh:
            build_midi(passes=3).writeFile(fh)
        run([a.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", a.gain, "-F", str(wav), a.bank, str(mid)])
        run([a.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav), "-af",
             "highpass=f=50,lowpass=f=9000", "-c:a", "pcm_s16le", str(flt)])
        cut(flt, master)
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from music_encode import encode
    encode(master, out, a.ffmpeg)
    print(f"master {master}; intro {beats_s(INTRO_BARS * BAR):.4f} s; loop {beats_s(LOOP_BARS * BAR):.4f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
