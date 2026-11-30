"""
Generates the battle music: an original 32-bar, 118 BPM jazz-fusion loop in the style of a
1990s GS sound module, then renders it to public/audio/music/01-cais.ogg.

Pipeline
  1. Build the MIDI arrangement with midiutil (two identical passes of the 32 bars).
  2. Render it with FluidSynth using a GM/GS bank (.sf2 / .sf3 / .dls).
  3. Cut exactly the SECOND pass with ffmpeg. Its start already contains the reverb tail of
     the bar before it, so the 65.0847 s file loops with no gap or click.
  4. Delete the temporary .mid / .wav files (the sound bank is never touched).

Usage
  python scripts/generate_bgm.py --fluidsynth PATH --bank PATH [--ffmpeg PATH] [--out public/audio/music/01-cais.ogg]
  python scripts/generate_bgm.py --midi-only out.mid

Arrangement (D Dorian / F major)
  ch 0  Electric Piano 1 (prog 4)    syncopated rootless chord comping
  ch 1  Slap Bass 1 (prog 36)        root / octave / fifth groove with chromatic approaches
  ch 2  Synth Brass 1 (prog 62)      lead: 16-bar A section, 16-bar B section
  ch 3  String Ensemble 1 (prog 48)  warm pads
  ch 9  Standard drum kit            kick, snare + ghosts, closed/open hats (A), ride (B), fills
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

BPM = 118
BARS = 32
BEATS_PER_BAR = 4
LOOP_SECONDS = BARS * BEATS_PER_BAR * 60 / BPM  # 65.0847457627...

EP, BASS, BRASS, STRINGS, DRUMS = 0, 1, 2, 3, 9

# ---------------------------------------------------------------------------------------
# Harmony: chord name -> (bass root MIDI note, rootless voicing for piano / strings)
# ---------------------------------------------------------------------------------------
CHORDS: dict[str, tuple[int, list[int]]] = {
    "Dm9": (38, [53, 57, 60, 64]),       # F A C E
    "G13": (43, [53, 59, 64, 69]),       # F B E A
    "Fmaj9": (41, [57, 60, 64, 67]),     # A C E G
    "Em7": (40, [55, 59, 62, 66]),       # G B D F#
    "A7alt": (45, [55, 61, 65, 70]),     # G C# F Bb
    "Bbmaj7": (46, [57, 62, 65, 69]),    # A D F A
    "C9": (36, [58, 62, 64, 67]),        # Bb D E G
    "Bbmaj9": (46, [57, 60, 62, 65]),    # A C D F
    "C9sus": (36, [58, 62, 65, 67]),     # Bb D F G
    "Am7": (45, [55, 60, 64, 67]),       # G C E G
    "Gm9": (43, [53, 57, 58, 62]),       # F A Bb D
    "C13": (36, [58, 64, 69, 72]),       # Bb E A C
}

# Each bar: list of (chord, beats). 8-bar phrases, each played twice (A A' B B').
PHRASE_A = [
    [("Dm9", 4)], [("G13", 4)], [("Dm9", 4)], [("G13", 4)],
    [("Fmaj9", 4)], [("Em7", 2), ("A7alt", 2)], [("Dm9", 4)], [("Bbmaj7", 2), ("C9", 2)],
]
PHRASE_B = [
    [("Bbmaj9", 4)], [("C9sus", 4)], [("Am7", 4)], [("Dm9", 4)],
    [("Gm9", 4)], [("C13", 4)], [("Fmaj9", 4)], [("A7alt", 4)],
]
PROGRESSION = PHRASE_A + PHRASE_A + PHRASE_B + PHRASE_B  # 32 bars

# ---------------------------------------------------------------------------------------
# Lead melody (Synth Brass): per bar, list of (beat, length, MIDI note)
# ---------------------------------------------------------------------------------------
A1 = [
    [(0.5, 0.5, 69), (1, 0.5, 72), (1.5, 1, 74), (3, 0.5, 72), (3.5, 0.5, 69)],
    [(0, 1.5, 71), (2, 0.5, 69), (2.5, 0.5, 67), (3, 1, 64)],
    [(0.5, 0.5, 69), (1, 0.5, 72), (1.5, 1, 74), (2.5, 0.5, 76), (3, 1, 77)],
    [(0, 2, 76), (2.5, 0.5, 74), (3, 0.5, 71), (3.5, 0.5, 69)],
    [(0, 0.5, 69), (0.5, 0.5, 72), (1, 1.5, 76), (3, 0.5, 74), (3.5, 0.5, 72)],
    [(0, 1, 71), (1, 1, 67), (2, 1.5, 73), (3.5, 0.5, 76)],
    [(0, 3, 74), (3.5, 0.5, 69)],
    [(0, 0.5, 74), (0.5, 0.5, 77), (1, 1, 76), (2, 0.5, 74), (2.5, 0.5, 72), (3, 1, 76)],
]
A2 = A1[:6] + [
    [(0, 1.5, 77), (1.5, 0.5, 76), (2, 2, 74)],
    [(0, 0.5, 72), (0.5, 0.5, 74), (1, 1, 77), (2, 0.5, 79), (2.5, 1.5, 76)],
]
B1 = [
    [(0, 1.5, 77), (1.5, 0.5, 76), (2, 1, 74), (3, 1, 72)],
    [(0, 0.5, 70), (0.5, 0.5, 72), (1, 1, 74), (2, 0.5, 77), (2.5, 1.5, 79)],
    [(0, 2, 76), (2, 0.5, 74), (2.5, 0.5, 72), (3, 1, 69)],
    [(0, 1, 74), (1, 0.5, 76), (1.5, 0.5, 77), (2, 2, 81)],
    [(0, 1, 81), (1, 0.5, 79), (1.5, 0.5, 77), (2, 1.5, 74), (3.5, 0.5, 77)],
    [(0, 1, 76), (1, 1, 79), (2, 2, 81)],
    [(0, 0.5, 79), (0.5, 0.5, 76), (1, 0.5, 72), (1.5, 0.5, 69), (2, 2, 76)],
    [(0, 1, 73), (1, 0.5, 76), (1.5, 0.5, 79), (2, 1, 77), (3, 1, 76)],
]
B2 = B1[:7] + [
    [(0, 0.5, 76), (0.5, 0.5, 73), (1, 0.5, 69), (1.5, 0.5, 70), (2, 1, 73), (3, 1, 76)],
]
MELODY = A1 + A2 + B1 + B2  # 32 bars

# Electric-piano comping rhythms (beat, length) for a 4-beat chord and for 2-beat halves.
COMP_4 = [
    [(0, 0.75), (1.5, 0.5), (2.5, 0.75), (3.5, 0.4)],
    [(0.5, 0.5), (1.75, 0.75), (3, 0.5), (3.75, 0.25)],
]
COMP_2 = [(0, 0.75), (1.5, 0.4)]

# General MIDI drum notes.
KICK, SNARE, CL_HAT, OP_HAT, RIDE, CRASH, RIDE_BELL = 36, 38, 42, 46, 51, 49, 53


def build_midi(passes: int = 2, seed: int = 88) -> MIDIFile:
    rnd = random.Random(seed)
    vel = lambda v, spread=6: max(1, min(127, v + rnd.randint(-spread, spread)))  # noqa: E731

    midi = MIDIFile(5, deinterleave=False)
    tracks = {EP: 0, BASS: 1, BRASS: 2, STRINGS: 3, DRUMS: 4}
    setup = {  # program, volume, pan, reverb, chorus
        EP: (4, 100, 50, 45, 60),
        BASS: (36, 112, 64, 10, 0),
        BRASS: (62, 96, 76, 55, 30),
        STRINGS: (48, 78, 44, 70, 20),
        DRUMS: (0, 105, 64, 30, 0),
    }
    midi.addTempo(0, 0, BPM)
    for ch, (prog, volume, pan, rev, cho) in setup.items():
        t = tracks[ch]
        midi.addTrackName(t, 0, {EP: "E.Piano", BASS: "Slap Bass", BRASS: "Synth Brass", STRINGS: "Strings", DRUMS: "Drums"}[ch])
        if ch != DRUMS:
            midi.addProgramChange(t, ch, 0, prog)
        for cc, value in ((7, volume), (10, pan), (91, rev), (93, cho)):
            midi.addControllerEvent(t, ch, 0, cc, value)

    def note(ch: int, pitch: int, start: float, length: float, velocity: int) -> None:
        midi.addNote(tracks[ch], ch, pitch, start, length, velocity)

    total_bars = BARS * passes
    for bar_index in range(total_bars):
        loop_bar = bar_index % BARS
        bar_start = bar_index * BEATS_PER_BAR
        section_b = loop_bar >= 16
        chords = PROGRESSION[loop_bar]
        next_root = CHORDS[PROGRESSION[(loop_bar + 1) % BARS][0][0]][0]

        # --- Electric piano + strings ---------------------------------------------------
        offset = 0.0
        for name, beats in chords:
            _, voicing = CHORDS[name]
            rhythm = COMP_4[loop_bar % 2] if beats == 4 else COMP_2
            for beat, length in rhythm:
                for p in voicing:
                    note(EP, p, bar_start + offset + beat, length, vel(78 if beat % 1 == 0 else 70))
            for p in voicing:
                note(STRINGS, p - 12 if p > 62 else p, bar_start + offset, beats, vel(52, 3))
            offset += beats

        # --- Slap bass --------------------------------------------------------------------
        offset = 0.0
        for i, (name, beats) in enumerate(chords):
            root = CHORDS[name][0]
            if beats == 4:
                pattern = [  # (beat, length, interval, velocity)
                    (0, 0.4, 0, 112), (0.75, 0.2, 12, 96), (1.5, 0.25, 0, 70), (2, 0.4, 7, 104),
                    (2.75, 0.2, 12, 98), (3, 0.3, 0, 100), (3.5, 0.2, 10, 84),
                ]
            else:
                pattern = [(0, 0.4, 0, 112), (0.75, 0.2, 12, 96), (1.5, 0.2, 7, 88)]
            for beat, length, interval, v in pattern:
                note(BASS, root + interval, bar_start + offset + beat, length, vel(v))
            # Chromatic approach into the next chord on the last 16th of the bar.
            if i == len(chords) - 1:
                approach = next_root + (1 if next_root < root else -1)
                note(BASS, approach, bar_start + 3.75, 0.2, vel(90))
            offset += beats

        # --- Lead brass -------------------------------------------------------------------
        for beat, length, pitch in MELODY[loop_bar]:
            note(BRASS, pitch, bar_start + beat, length * 0.92, vel(100 if beat % 1 == 0 else 92))

        # --- Drums ------------------------------------------------------------------------
        if loop_bar in (0, 16):
            note(DRUMS, CRASH, bar_start, 1, vel(110, 4))
        for k in (0, 1.75, 2.5) if loop_bar % 2 == 0 else (0, 0.75, 2.5, 3.25):
            note(DRUMS, KICK, bar_start + k, 0.25, vel(108))
        for s in (1, 3):
            note(DRUMS, SNARE, bar_start + s, 0.25, vel(112, 4))
        for g in (1.75, 3.25):
            note(DRUMS, SNARE, bar_start + g, 0.1, vel(32, 4))  # ghost notes
        for step in range(16):
            beat = step / 4
            if section_b:
                if step % 2 == 0:
                    note(DRUMS, RIDE_BELL if step == 0 else RIDE, bar_start + beat, 0.25, vel(88 if step % 4 == 0 else 70))
            elif step % 2 == 0 and not (step == 14 and loop_bar % 2 == 1):
                note(DRUMS, CL_HAT, bar_start + beat, 0.2, vel(86 if step % 4 == 0 else 64))
            elif step % 2 == 1:
                note(DRUMS, CL_HAT, bar_start + beat, 0.1, vel(38, 5))
        if not section_b and loop_bar % 2 == 1:
            note(DRUMS, OP_HAT, bar_start + 3.5, 0.5, vel(84))
        if loop_bar in (15, 31):  # snare fill into the next section
            for j, b in enumerate((3, 3.25, 3.5, 3.75)):
                note(DRUMS, SNARE, bar_start + b, 0.2, vel(80 + j * 10))

    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--fluidsynth", default=shutil.which("fluidsynth"), help="fluidsynth executable")
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"), help="ffmpeg executable")
    parser.add_argument("--bank", help="GM/GS sound bank (.sf2, .sf3 or .dls)")
    parser.add_argument("--out", default="backup/music/01-cais.ogg", help="output .ogg path (retired song)")
    parser.add_argument("--midi-only", metavar="MID", help="only write one pass of the MIDI file here")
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
        mid = Path(tmp) / "sc88_track.mid"
        wav = Path(tmp) / "render.wav"
        with open(mid, "wb") as f:
            build_midi(passes=2).writeFile(f)
        # -n/-i: no MIDI input / no shell; -F: render to file; -r: sample rate; -g: master gain.
        run([args.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", "0.55", "-F", str(wav), args.bank, str(mid)])
        # Keep exactly the second pass: its start carries the first pass's reverb tail.
        run([
            args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav),
            "-af", f"atrim=start={LOOP_SECONDS:.6f}:duration={LOOP_SECONDS:.6f},asetpts=PTS-STARTPTS",
            "-c:a", "libvorbis", "-q:a", "5", str(out),
        ])
        # TemporaryDirectory removes the .mid and .wav here; the bank is never deleted.
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB, loop {LOOP_SECONDS:.4f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
