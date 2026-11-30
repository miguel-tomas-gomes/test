"""
Generates the default battle track, "Palmas": an original organ boogie shuffle in C (Mixolydian /
blues) at 126 BPM. A 4-bar handclap intro (the game skips it), then two 12-bar blues choruses loop.
The last two bars of the loop are a stop-time break (bass, kick, ride and brass drop out; claps and
the organ turnaround carry it) so the full band hits back in on bar 1. Mix: heavy, warm bottom
(bass + layered kick), restrained top (ride on the beat only, softer claps).
Rendered with the same GM sound bank and pipeline as the other songs to
public/audio/music/03-palmas.ogg.

Pipeline: MIDI = intro + loop + loop -> FluidSynth -> ffmpeg keeps the intro (it starts from
silence) followed by the SECOND loop pass (its start carries the first pass's reverb tail), so
the player can loop [intro end, file end] with no gap. music.ts uses Track.introSeconds for this.

Usage
  python scripts/generate_bgm_palmas.py --fluidsynth PATH --bank PATH [--ffmpeg PATH] [--out ...]

Feel: heavy triplet shuffle. Each beat is 1-and-a; the middle triplet is dropped, so the swung
off-beat sits at 2/3 of the beat (SW).

Arrangement
  ch 0  Slap Bass 1 (prog 36)         staccato walk 1-3-5-6-b7-6-5-3, no reverb
  ch 1  Percussive Organ (17)         the hook (call / response), turnaround riff, chord stabs
  ch 2  Synth Brass 1 (62)            off-beat horn hits through the second chorus
  ch 9  Drums                         claps, tight snare on 2 and 4, swung ride, tom fills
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

BPM = 126
BEATS_PER_BAR = 4
INTRO_BARS = 4
LOOP_BARS = 24
BAR_SECONDS = BEATS_PER_BAR * 60 / BPM
INTRO_SECONDS = INTRO_BARS * BAR_SECONDS
LOOP_SECONDS = LOOP_BARS * BAR_SECONDS

BASS, ORGAN, BRASS, DRUMS = 0, 1, 2, 9
SW = 2 / 3  # swung off-beat ("a" of the triplet)

BLUES = ["C7", "C7", "C7", "C7", "F7", "F7", "C7", "C7", "G7", "F7", "C7", "G7"]
ROOT = {"C7": 36, "F7": 41, "G7": 43}
WALK = [0, 4, 7, 9, 10, 9, 7, 4]  # C2 E2 G2 A2 Bb2 A2 G2 E2 (and the same shape on F, G)
STAB = {"C7": [64, 67, 70, 72], "F7": [63, 65, 69, 72], "G7": [65, 67, 71, 74]}
BRASS_V = {"C7": [58, 64, 70], "F7": [57, 63, 69], "G7": [59, 65, 71]}

G3, BB3, C4, EB4, F4, G4, BB4, C5, EB5 = 55, 58, 60, 63, 65, 67, 70, 72, 75


def eighth(i: int) -> float:
    """Beat position of swung eighth i (0..7) in a bar."""
    return i // 2 + (0 if i % 2 == 0 else SW)


# Hook, per bar: (beat, length, note, accent). Notes land on the swung "a", just before the beat.
PHRASE_1 = [
    [(SW - 1 / 3, 0.25, G4, 0), (SW, 0.25, BB4, 0), (1 + SW, 1.9, C5, 1)],
    [(SW, 0.3, BB4, 0), (1, 0.3, G4, 0), (1 + SW, 0.3, F4, 0), (2, 0.3, EB4, 0), (2 + SW, 1.0, C4, 1)],
]
PHRASE_2 = [
    [(SW - 1 / 3, 0.25, G4, 0), (SW, 0.25, BB4, 0), (1, 0.3, C5, 0), (1 + SW, 1.0, EB5, 2), (2 + SW, 0.3, C5, 0), (3 + SW, 0.3, BB4, 0)],
    [(0, 1.6, G4, 1)],
]
TURNAROUND = [(0, 0.3, G4, 1), (SW, 0.3, F4, 0), (1, 0.3, EB4, 0), (1 + SW, 0.3, C4, 0), (2, 0.3, BB3, 0), (2 + SW, 1.0, C4, 1)]

KICK, SNARE, CLAP, RIDE, RIDE_BELL, CRASH, TOM_HI, TOM_MID, TOM_LO = 36, 38, 39, 51, 53, 49, 50, 47, 45
KICK_DEEP = 35  # acoustic bass drum, layered under the kick for a rounder, longer low end
BREAK_BARS = (LOOP_BARS - 2, LOOP_BARS - 1)  # stop-time break at the end of each loop


def build_midi(loop_passes: int = 2, seed: int = 11) -> MIDIFile:
    rnd = random.Random(seed)

    def vel(v: float, spread: int = 5) -> int:
        return max(1, min(127, int(round(v)) + rnd.randint(-spread, spread)))

    channels = {  # channel: (name, program, volume, pan, reverb)
        BASS: ("Slap Bass", 36, 127, 64, 0),
        ORGAN: ("Organ", 17, 100, 58, 30),
        BRASS: ("Brass", 62, 92, 76, 35),
        DRUMS: ("Drums", 0, 106, 64, 20),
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
        midi.addNote(track[ch], ch, pitch, max(0.0, start), length, velocity)

    def claps(t0: float, bar: int) -> None:
        """Backbeat claps on 2 and 4; every 4th bar a double clap on the "and-a" into the next."""
        for b in (1, 3):
            note(DRUMS, CLAP, t0 + b, 0.2, vel(88))
        if bar % 4 == 3:
            note(DRUMS, CLAP, t0 + 3 + 1 / 3, 0.15, vel(70))
            note(DRUMS, CLAP, t0 + 3 + SW, 0.15, vel(82))

    # Intro: handclaps alone, with a light kick on the last bar to set up the bass entry.
    for bar in range(INTRO_BARS):
        t0 = bar * BEATS_PER_BAR
        claps(t0, bar)
        if bar == INTRO_BARS - 1:
            for j, b in enumerate((2, 2 + SW, 3, 3 + SW)):
                note(DRUMS, SNARE, t0 + b, 0.15, vel(70 + j * 10))

    for n in range(LOOP_BARS * loop_passes):
        bar = n % LOOP_BARS
        chorus, b12 = divmod(bar, 12)
        t0 = (INTRO_BARS + n) * BEATS_PER_BAR
        chord = BLUES[b12]
        root = ROOT[chord]
        claps(t0, bar)  # the claps never stop, not even in the break

        if bar == BREAK_BARS[0]:
            # Stop-time hit: the whole band hits beat 1 together, then drops out (claps carry on).
            note(BASS, root, t0, 0.3, vel(124))
            for p in STAB[chord]:
                note(ORGAN, p, t0, 0.35, vel(100))
            for p in BRASS_V[chord]:
                note(BRASS, p, t0, 0.3, vel(92))
            note(DRUMS, KICK, t0, 0.3, vel(122))
            note(DRUMS, KICK_DEEP, t0, 0.5, vel(110))
            note(DRUMS, CRASH, t0, 1, vel(96, 3))
            continue
        if bar == BREAK_BARS[1]:
            # Organ turnaround alone over the claps; a snare pickup leads the band back in.
            for b, l, p, acc in TURNAROUND:
                note(ORGAN, p, t0 + b, l, vel(100 + 10 * acc))
            for j, b in enumerate((3, 3 + 1 / 3, 3 + SW)):
                note(DRUMS, SNARE, t0 + b, 0.15, vel(80 + j * 12))
            continue

        # Bass: staccato swung eighths, down-beats a touch louder. The last bar walks G7 home.
        walk = WALK if b12 != 11 else [0, 4, 7, 10, 7, 5, 4, 2]
        for i, iv in enumerate(walk):
            note(BASS, root + iv, t0 + eighth(i), 0.24 if i % 2 else 0.34, vel(124 if i % 2 == 0 else 108))

        # Organ: the hook (bars 1-8), stabs on the "a" of 2 and 4 (bars 9-11), turnaround (bar 12).
        lift = 12 if chorus == 1 and b12 < 8 else 0  # second chorus answers an octave up
        if b12 < 8:
            phrase = PHRASE_1 if (b12 // 2) % 2 == 0 else PHRASE_2
            for b, l, p, acc in phrase[b12 % 2]:
                note(ORGAN, p + lift, t0 + b, l, vel(92 + 12 * acc))
        elif b12 < 11:
            for b in (1 + SW, 3 + SW):
                for p in STAB[chord]:
                    note(ORGAN, p, t0 + b, 0.25, vel(88))
        else:
            for b, l, p, acc in TURNAROUND:
                note(ORGAN, p, t0 + b, l, vel(96 + 10 * acc))
        if b12 in (0, 4) and chorus == 0:  # opening chord under the hook
            for p in STAB[chord]:
                note(ORGAN, p - 12, t0, 0.5, vel(70))

        # Brass: off-beat hits through the second chorus to build energy.
        if chorus == 1:
            for b in (SW, 1 + SW, 2 + SW, 3 + SW):
                for p in BRASS_V[chord]:
                    note(BRASS, p, t0 + b, 0.2, vel(86 if b > 2 else 74))

        # Drums: heavy layered kick on 1 and 3, tight snare on 2 and 4, ride on the beat only.
        if b12 == 0:
            note(DRUMS, CRASH, t0, 1, vel(92, 3))
        for b in (0, 2):
            note(DRUMS, KICK, t0 + b, 0.3, vel(122))
            note(DRUMS, KICK_DEEP, t0 + b, 0.5, vel(104))
        note(DRUMS, KICK, t0 + 2 + SW, 0.2, vel(80))
        for b in (1, 3):
            note(DRUMS, SNARE, t0 + b, 0.15, vel(98))
        for b in range(4):
            note(DRUMS, RIDE_BELL if chorus == 1 and b == 0 else RIDE, t0 + b, 0.2, vel(60, 4))
        if b12 == 11:  # quick snare / tom fill under the turnaround
            for j, (b, d) in enumerate(((2, SNARE), (2 + SW, TOM_HI), (3, TOM_MID), (3 + SW, TOM_LO))):
                note(DRUMS, d, t0 + b, 0.15, vel(84 + j * 8))

    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    parser.add_argument("--bank", help="GM/GS sound bank (.sf2, .sf3 or .dls)")
    parser.add_argument("--out", default="public/audio/music/03-palmas.ogg")
    parser.add_argument("--gain", default="0.6")
    args = parser.parse_args()

    missing = [n for n, v in (("--fluidsynth", args.fluidsynth), ("--ffmpeg", args.ffmpeg), ("--bank", args.bank)) if not v]
    if missing:
        print("missing: " + ", ".join(missing), file=sys.stderr)
        return 2

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="bgm_") as tmp:
        mid = Path(tmp) / "palmas.mid"
        wav = Path(tmp) / "render.wav"
        with open(mid, "wb") as f:
            build_midi(loop_passes=2).writeFile(f)
        run([args.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", args.gain, "-F", str(wav), args.bank, str(mid)])
        i, l = INTRO_SECONDS, LOOP_SECONDS
        run([
            args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav),
            "-filter_complex",
            f"[0]atrim=0:{i:.6f},asetpts=PTS-STARTPTS[a];"
            f"[0]atrim={i + l:.6f}:{i + 2 * l:.6f},asetpts=PTS-STARTPTS[b];"
            "[a][b]concat=n=2:v=0:a=1[o]",
            "-map", "[o]", "-c:a", "libvorbis", "-q:a", "5", str(out),
        ])
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB, intro {INTRO_SECONDS:.4f} s + loop {LOOP_SECONDS:.4f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
