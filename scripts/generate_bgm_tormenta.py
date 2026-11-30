"""
Generates the second battle track, "Tormenta": a slow, tense, original 32-bar orchestral loop
(84 BPM, D minor) in the style of a 1990s GS sound module, rendered to
public/audio/music/02-tormenta.ogg.

Same pipeline as generate_bgm.py: two MIDI passes -> FluidSynth -> ffmpeg keeps exactly the
second pass (its start carries the reverb tail), so the file loops with no gap.

Usage
  python scripts/generate_bgm_tormenta.py --fluidsynth PATH --bank PATH [--ffmpeg PATH] [--out ...]

Form (8-bar phrases)
  A   bars 0-7    cello ostinato, low string pad, contrabass, timpani, tolling bell
  A'  bars 8-15   + French horn melody
  B   bars 16-23  Phrygian Eb, brass stabs, choir, taiko, high tremolo strings
  B'  bars 24-31  B again, thinning out over the last four bars back into A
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

BPM = 84
BARS = 32
BEATS_PER_BAR = 4
LOOP_SECONDS = BARS * BEATS_PER_BAR * 60 / BPM  # 91.4285714...

CELLO, BASS, PAD, HORN, BRASS, CHOIR, TREM, TIMP, BELL, TAIKO, DRUMS = 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 9

# chord -> (ostinato root, contrabass root, pad voicing)
CHORDS: dict[str, tuple[int, int, list[int]]] = {
    "Dm": (50, 38, [53, 57, 62, 65]),
    "Bb": (46, 34, [50, 53, 58, 62]),
    "Gm": (43, 31, [50, 55, 58, 62]),
    "A": (45, 33, [49, 52, 57, 61]),
    "Asus": (45, 33, [50, 52, 57, 62]),
    "Eb": (51, 39, [51, 55, 58, 63]),
}
PHRASE_A = ["Dm", "Dm", "Bb", "Bb", "Gm", "Gm", "Asus", "A"]
PHRASE_B = ["Dm", "Eb", "Dm", "Eb", "Bb", "Gm", "Asus", "A"]
PROGRESSION = PHRASE_A + PHRASE_A + PHRASE_B + PHRASE_B

# Melody: per bar, (beat, length, note). Horn in A', horn + brass + choir in B / B'.
HORN_A = [
    [(0, 2, 69), (2, 1, 70), (3, 1, 69)],
    [(0, 3, 65), (3, 1, 62)],
    [(0, 2, 70), (2, 1, 69), (3, 1, 67)],
    [(0, 4, 65)],
    [(0, 2, 67), (2, 1, 70), (3, 1, 74)],
    [(0, 3, 72), (3, 1, 70)],
    [(0, 2, 69), (2, 2, 74)],
    [(0, 3, 73), (3, 1, 76)],
]
LEAD_B = [
    [(0, 3, 74), (3, 1, 77)],
    [(0, 2, 75), (2, 1, 74), (3, 1, 72)],
    [(0, 1.5, 74), (1.5, 0.5, 77), (2, 2, 81)],
    [(0, 2, 79), (2, 1, 77), (3, 1, 75)],
    [(0, 3, 77), (3, 1, 74)],
    [(0, 2, 74), (2, 1, 72), (3, 1, 70)],
    [(0, 2, 74), (2, 2, 76)],
    [(0, 4, 73)],
]
LEAD_B2 = LEAD_B[:6] + [
    [(0, 2, 70), (2, 1, 69), (3, 1, 67)],
    [(0, 4, 69)],
]
MELODY: list[list[tuple[float, float, int]]] = [[] for _ in range(8)] + HORN_A + LEAD_B + LEAD_B2

# Ostinato: 8 eighths as intervals over the root (minor 6th = the tension note).
OSTINATO = [0, 0, 7, 0, 8, 0, 7, 3]

KICK, LOW_TOM, MID_TOM, HI_TOM, CRASH, SUS_CYMBAL = 35, 41, 45, 48, 49, 57


def intensity(bar: int) -> float:
    """0..1 dynamic curve: quiet A, growing A', full B, fading over the last 4 bars."""
    if bar < 8:
        return 0.45 + bar * 0.01
    if bar < 16:
        return 0.55 + (bar - 8) * 0.025
    if bar < 28:
        return 0.9 if bar < 24 else 1.0
    return 1.0 - (bar - 27) * 0.13


def build_midi(passes: int = 2, seed: int = 31) -> MIDIFile:
    rnd = random.Random(seed)

    def vel(v: float, spread: int = 4) -> int:
        return max(1, min(127, int(round(v)) + rnd.randint(-spread, spread)))

    channels = {  # channel: (name, program, volume, pan, reverb)
        CELLO: ("Cello", 42, 100, 48, 50),
        BASS: ("Contrabass", 43, 96, 64, 55),
        PAD: ("Strings", 48, 84, 70, 80),
        HORN: ("French Horn", 60, 98, 54, 70),
        BRASS: ("Brass", 61, 88, 76, 65),
        CHOIR: ("Choir", 52, 80, 40, 90),
        TREM: ("Tremolo Str", 44, 64, 88, 85),
        TIMP: ("Timpani", 47, 110, 60, 60),
        BELL: ("Tubular Bells", 14, 70, 82, 95),
        TAIKO: ("Taiko", 116, 100, 64, 55),
        DRUMS: ("Drums", 0, 90, 64, 60),
    }
    order = list(channels)
    midi = MIDIFile(len(order), deinterleave=False)
    track = {ch: i for i, ch in enumerate(order)}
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
        t0 = bar_index * BEATS_PER_BAR
        k = intensity(bar)
        chord = PROGRESSION[bar]
        root, low, voicing = CHORDS[chord]
        section_b = bar >= 16
        fading = bar >= 28

        # Cello ostinato in eighths, accent on 1 and the "and" of 2.
        for i, iv in enumerate(OSTINATO):
            accent = 18 if i in (0, 3) else 0
            note(CELLO, root + iv, t0 + i * 0.5, 0.42, vel(62 + 40 * k + accent))

        # Contrabass: long root, plus a pickup into the next bar in the B section.
        note(BASS, low, t0, 4 if not section_b else 3, vel(70 + 40 * k))
        if section_b and not fading:
            note(BASS, low + 7, t0 + 3, 0.5, vel(90))
            note(BASS, low, t0 + 3.5, 0.5, vel(96))

        # String pad: whole-bar chord.
        for p in voicing:
            note(PAD, p, t0, 4, vel(40 + 45 * k, 3))

        # Timpani: downbeat; in B also the off-beat push. Roll into the B section and back to A.
        timp = low + 12 if low + 12 <= 55 else low
        note(TIMP, timp, t0, 1, vel(80 + 40 * k))
        if section_b and not fading:
            note(TIMP, timp, t0 + 2.5, 0.5, vel(92))
            note(TIMP, timp, t0 + 3, 1, vel(100))
        if bar in (15, 31):
            for j in range(8):
                note(TIMP, 45, t0 + 2 + j * 0.25, 0.25, vel(50 + j * (9 if bar == 15 else 4)))

        # Tolling bell: start of each A phrase and on the Phrygian chord.
        if bar in (0, 4, 8, 12):
            note(BELL, 62, t0, 3, vel(64 if bar % 8 == 0 else 52))
        if chord == "Eb" and not fading:
            note(BELL, 63, t0, 3, vel(60))

        # Melody: horn alone in A', horn + brass + choir in B / B'.
        for beat, length, pitch in MELODY[bar]:
            v = 70 + 45 * k
            note(HORN, pitch - 12 if pitch > 74 else pitch, t0 + beat, length * 0.95, vel(v))
            if section_b:
                note(BRASS, pitch, t0 + beat, length * 0.9, vel(v - 14))
                note(CHOIR, pitch, t0 + beat, length, vel(v - 22))

        if section_b and not fading:
            # Brass stabs on 1 and the "and" of 3.
            for beat in (0, 2.5):
                for p in voicing:
                    note(BRASS, p + 12, t0 + beat, 0.3, vel(96))
            # High tremolo strings on the fifth / octave.
            note(TREM, root + 24 if root + 24 <= 81 else root + 12, t0, 4, vel(70))
            note(TREM, root + 31 if root + 31 <= 88 else root + 19, t0, 4, vel(62))
            # Taiko: heartbeat pattern.
            for beat, v in ((0, 112), (0.75, 78), (2, 100), (3.5, 86)):
                note(TAIKO, 50, t0 + beat, 0.5, vel(v))

        # Drum kit: deep kick heartbeat throughout, toms build in A', cymbals at seams.
        note(DRUMS, KICK, t0, 0.5, vel(60 + 40 * k))
        note(DRUMS, KICK, t0 + 0.75, 0.25, vel(40 + 30 * k))
        if 8 <= bar < 16 and bar % 2 == 1:
            for j, (b, tom) in enumerate(((3, HI_TOM), (3.25, MID_TOM), (3.5, MID_TOM), (3.75, LOW_TOM))):
                note(DRUMS, tom, t0 + b, 0.25, vel(70 + j * 8))
        if bar in (16, 24):
            note(DRUMS, CRASH, t0, 2, vel(104))
        if bar in (7, 15, 23):
            note(DRUMS, SUS_CYMBAL, t0 + 2, 2, vel(58))

    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    parser.add_argument("--bank", help="GM/GS sound bank (.sf2, .sf3 or .dls)")
    parser.add_argument("--out", default="public/audio/music/02-tormenta.ogg")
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
        mid = Path(tmp) / "tormenta.mid"
        wav = Path(tmp) / "render.wav"
        with open(mid, "wb") as f:
            build_midi(passes=2).writeFile(f)
        run([args.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", "0.6", "-F", str(wav), args.bank, str(mid)])
        run([
            args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav),
            "-af", f"atrim=start={LOOP_SECONDS:.6f}:duration={LOOP_SECONDS:.6f},asetpts=PTS-STARTPTS",
            "-c:a", "libvorbis", "-q:a", "5", str(out),
        ])
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB, loop {LOOP_SECONDS:.4f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
