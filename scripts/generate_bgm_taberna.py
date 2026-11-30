"""
Generates the light-hearted battle track, "Taberna": an original shuffle / boogie-woogie blues,
36 bars (three 12-bar choruses in C) at 132 BPM, rendered with the same GM sound bank and
pipeline as the other songs to public/audio/music/01-taberna.ogg.

Pipeline: two MIDI passes -> FluidSynth -> ffmpeg keeps exactly the second pass (its start
carries the reverb tail), so the file loops with no gap.

Usage
  python scripts/generate_bgm_taberna.py --fluidsynth PATH --bank PATH [--ffmpeg PATH] [--out ...]

Arrangement (swung eighths)
  ch 0  Fingered Bass (prog 33)       boogie walk 1-3-5-6-b7-6-5-3
  ch 1  Clean Electric Guitar (27)    head riff (call and response) in choruses 1 and 3
  ch 2  Muted Guitar (28)             off-beat "chank" chord accents
  ch 3  Bright Piano (1)              shuffle stabs; takes the riff in chorus 2, doubles it in 3
  ch 9  Drums                         kick, backbeat snare, shuffle hats / ride, handclaps
"""

from __future__ import annotations

import argparse
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from midiutil import MIDIFile

BPM = 132
BARS = 36
BEATS_PER_BAR = 4
LOOP_SECONDS = BARS * BEATS_PER_BAR * 60 / BPM  # 65.4545...

BASS, GTR, CHANK, PIANO, DRUMS = 0, 1, 2, 3, 9
SW = 2 / 3  # swung off-beat position inside a beat

# 12-bar blues in C (quick change in bar 2), turnaround on G7.
BLUES = ["C7", "F7", "C7", "C7", "F7", "F7", "C7", "C7", "G7", "F7", "C7", "G7"]
PROGRESSION = BLUES * 3
ROOT = {"C7": 36, "F7": 41, "G7": 43}
CHANK_V = {"C7": [52, 58, 60, 64], "F7": [57, 63, 65, 69], "G7": [53, 59, 62, 65]}
PIANO_V = {"C7": [64, 67, 70, 72], "F7": [63, 65, 69, 72], "G7": [65, 67, 71, 74]}
BOOGIE = [0, 4, 7, 9, 10, 9, 7, 4]


def eighth(i: int) -> float:
    """Beat position of swung eighth i (0..7) in a bar."""
    return i // 2 + (0 if i % 2 == 0 else SW)


# Head riff, per bar: (beat, length, note). Call (R_A) and response (R_B) in C.
R_A = [(0, 0.6, 67), (SW, 0.3, 70), (1, 0.9, 72), (2 + SW, 0.3, 70), (3, 0.6, 72), (3 + SW, 0.3, 75)]
R_B = [(0, 1.5, 76), (2, 0.6, 75), (2 + SW, 0.3, 72), (3, 0.9, 70)]
R_C = [(0, 0.6, 74), (SW, 0.3, 77), (1, 0.9, 79), (2, 0.6, 77), (2 + SW, 0.3, 74), (3, 0.9, 72)]
TURN_1 = [(0, 0.6, 72), (SW, 0.3, 76), (1, 0.6, 79), (1 + SW, 0.3, 82), (2, 1.6, 84)]
TURN_2 = [(0, 0.6, 79), (SW, 0.3, 77), (1, 0.6, 74), (1 + SW, 0.3, 71), (2, 1.5, 67)]


def up(riff, n):
    return [(b, l, p + n) for b, l, p in riff]


HEAD = [R_A, up(R_B, 5), R_A, R_B, up(R_A, 5), up(R_B, 5), R_A, R_B, R_C, up(R_C, -2), TURN_1, TURN_2]
# Chorus 2 (piano): a sparser, bouncier variation, an octave up, with rests to breathe.
P_1 = [(SW, 0.3, 79), (1, 0.3, 82), (1 + SW, 0.3, 84), (2, 0.9, 88), (3 + SW, 0.3, 84)]
P_2 = [(0, 0.6, 87), (SW, 0.3, 88), (1, 0.6, 84), (2, 0.3, 79), (2 + SW, 0.3, 82), (3, 0.9, 79)]
SOLO = [P_1, up(P_2, 5), P_1, P_2, up(P_1, 5), up(P_2, 5), P_1, P_2, up(R_C, 12), up(R_C, 10), up(TURN_1, 12), TURN_2]

KICK, SNARE, CLAP, CL_HAT, OP_HAT, RIDE, CRASH, TAMB = 36, 38, 39, 42, 46, 51, 49, 54


def build_midi(passes: int = 2, seed: int = 7) -> MIDIFile:
    rnd = random.Random(seed)

    def vel(v: float, spread: int = 6) -> int:
        return max(1, min(127, int(round(v)) + rnd.randint(-spread, spread)))

    channels = {  # channel: (name, program, volume, pan, reverb)
        BASS: ("Bass", 33, 112, 64, 20),
        GTR: ("Guitar", 27, 100, 44, 45),
        CHANK: ("Chank", 28, 82, 86, 30),
        PIANO: ("Piano", 1, 96, 70, 45),
        DRUMS: ("Drums", 0, 104, 64, 30),
    }
    midi = MIDIFile(len(channels), deinterleave=False)
    track = {ch: i for i, ch in enumerate(channels)}
    midi.addTempo(0, 0, BPM)
    for ch, (name, prog, volume, pan, rev) in channels.items():
        t = track[ch]
        midi.addTrackName(t, 0, name)
        if ch != DRUMS:
            midi.addProgramChange(t, ch, 0, prog)
        for cc, value in ((7, volume), (10, pan), (91, rev), (93, 0)):
            midi.addControllerEvent(t, ch, 0, cc, value)

    def note(ch: int, pitch: int, start: float, length: float, velocity: int) -> None:
        midi.addNote(track[ch], ch, pitch, start, length, velocity)

    for bar_index in range(BARS * passes):
        bar = bar_index % BARS
        chorus, b12 = divmod(bar, 12)
        t0 = bar_index * BEATS_PER_BAR
        chord = PROGRESSION[bar]
        root = ROOT[chord]

        # Boogie bass walk; the last bar of each chorus walks G7 straight back down to C.
        walk = BOOGIE if b12 != 11 else [0, 4, 7, 10, 7, 5, 4, 2]
        for i, iv in enumerate(walk):
            note(BASS, root + iv, t0 + eighth(i), 0.55 if i % 2 == 0 else 0.3, vel(108 if i % 2 == 0 else 92))

        # Muted-guitar chank on the swung "and" of every beat.
        for beat in range(4):
            for p in CHANK_V[chord]:
                note(CHANK, p, t0 + beat + SW, 0.2, vel(76 if beat % 2 else 64, 4))

        # Piano shuffle stabs (2 and 4), plus a push into the next bar.
        stab_v = 70 if chorus == 1 else 82
        for b in (1, 3):
            for p in PIANO_V[chord]:
                note(PIANO, p, t0 + b, 0.35, vel(stab_v, 4))
        if b12 in (3, 7, 11):
            for p in PIANO_V[chord]:
                note(PIANO, p, t0 + 3 + SW, 0.3, vel(stab_v + 6, 4))

        # Lead: guitar head (choruses 1, 3), piano variation (chorus 2), piano doubles in 3.
        if chorus == 1:
            for b, l, p in SOLO[b12]:
                note(PIANO, p, t0 + b, l * 0.92, vel(98))
        else:
            for b, l, p in HEAD[b12]:
                note(GTR, p, t0 + b, l * 0.92, vel(104 if b % 1 == 0 else 94))
                if chorus == 2:
                    note(PIANO, p + 12, t0 + b, l * 0.9, vel(72))

        # Drums.
        if b12 == 0:
            note(DRUMS, CRASH, t0, 1, vel(100, 4))
        for b in (0, 2):
            note(DRUMS, KICK, t0 + b, 0.3, vel(110))
        note(DRUMS, KICK, t0 + 1 + SW, 0.2, vel(70))
        for b in (1, 3):
            note(DRUMS, SNARE, t0 + b, 0.25, vel(104, 4))
            if chorus >= 1:
                note(DRUMS, CLAP, t0 + b, 0.25, vel(100, 4))
        note(DRUMS, SNARE, t0 + 2 + SW, 0.1, vel(34, 4))  # ghost
        for i in range(8):
            if chorus == 1:
                note(DRUMS, RIDE, t0 + eighth(i), 0.2, vel(86 if i % 2 == 0 else 62))
            else:
                note(DRUMS, CL_HAT, t0 + eighth(i), 0.15, vel(84 if i % 2 == 0 else 58))
        if chorus == 2:
            for i in range(8):
                note(DRUMS, TAMB, t0 + eighth(i), 0.15, vel(60 if i % 2 else 44))
        if b12 in (3, 7):
            note(DRUMS, OP_HAT, t0 + 3 + SW, 0.3, vel(80))
        if b12 == 11:  # turnaround fill with claps
            for j, b in enumerate((2, 2 + SW, 3, 3 + SW)):
                note(DRUMS, SNARE, t0 + b, 0.2, vel(80 + j * 10))
                note(DRUMS, CLAP, t0 + b, 0.2, vel(76 + j * 10))

    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    parser.add_argument("--bank", help="GM/GS sound bank (.sf2, .sf3 or .dls)")
    parser.add_argument("--out", default="public/audio/music/01-taberna.ogg")
    parser.add_argument("--midi-only", metavar="MID")
    args = parser.parse_args()

    if args.midi_only:
        with open(args.midi_only, "wb") as f:
            build_midi(passes=1).writeFile(f)
        print(f"wrote {args.midi_only} ({BARS} bars, {LOOP_SECONDS:.4f} s)")
        return 0

    missing = [n for n, v in (("--fluidsynth", args.fluidsynth), ("--ffmpeg", args.ffmpeg), ("--bank", args.bank)) if not v]
    if missing:
        print("missing: " + ", ".join(missing), file=sys.stderr)
        return 2

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="bgm_") as tmp:
        mid = Path(tmp) / "taberna.mid"
        wav = Path(tmp) / "render.wav"
        with open(mid, "wb") as f:
            build_midi(passes=2).writeFile(f)
        run([args.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", "0.63", "-F", str(wav), args.bank, str(mid)])
        run([
            args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav),
            "-af", f"atrim=start={LOOP_SECONDS:.6f}:duration={LOOP_SECONDS:.6f},asetpts=PTS-STARTPTS",
            "-c:a", "libvorbis", "-q:a", "5", str(out),
        ])
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB, loop {LOOP_SECONDS:.4f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
