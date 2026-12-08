"""
Generates "Academia": an original, calm school/academy theme at 86 BPM in 4/4, 34 bars
(94.88 s), rendered with the same GM bank and pipeline as the other songs.

Character: a soft rocking harp under a warm string bed, a flute melody that enters on the second
pass, a middle section that keeps climbing through new keys and opens into a bright A-major
plateau, then drops back home. Mid-range mix: no deep bass, no air (high-pass 60 Hz, low-pass
6.5 kHz), like a room heard from the corridor.

Pipeline: three identical MIDI passes (humanisation seeded per bar) -> FluidSynth -> ffmpeg filters,
then keeps exactly the middle pass, so the file loops with no gap or click. Lossless master +
.ogg/.m4a via music_encode.py. --variant picks a tweak for listening tests. F (soft piano
accompaniment, 80 BPM, 34 bars = 102 s) was the user's pick on 2026-12-07; the default since
2026-12-08 is G = F "a school" (recorder, glockenspiel, pizzicato, bassoon, bell chime, woodblock).

Usage
  python scripts/generate_bgm_academia.py --fluidsynth PATH --bank PATH [--ffmpeg PATH]
                                          [--out ...] [--master ...] [--gain 0.8]

Form (loops back to A)
  A    bars 1-8    Gmaj7 A/G Gmaj7 A/G | Em7 Cmaj7 Am7 D7sus4    harp + strings only
  A'   bars 9-16   same chords                                    flute melody, cello
  B    bars 17-24  Bm7 Em7 Cmaj7 D | Fmaj7 G/F Ebmaj7 F           climbing; oboe joins, strings swell
  C    bars 25-32  A F#m7 Dmaj7 E/D | C#m7 F#m7 Bm7 E5           bright plateau, high strings, celesta
  T    bars 33-34  Cmaj7 D7sus4                                   falls back into G

Arrangement
  ch 0 Harp (46)  ch 1 Flute (73)  ch 2 Strings (48)  ch 3 Slow Strings (49)
  ch 4 Cello (42) ch 5 Oboe (68)   ch 6 Celesta (8)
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

BPM = 86
BEATS_PER_BAR = 4
HARP, FLUTE, STR, HI, CELLO, OBOE, CEL, VIOLA = range(8)

SECTIONS = [
    ("A", ["Gmaj7", "A/G", "Gmaj7", "A/G", "Em7", "Cmaj7", "Am7", "D7sus4"]),
    ("A2", ["Gmaj7", "A/G", "Gmaj7", "A/G", "Em7", "Cmaj7", "Am7", "D7sus4"]),
    ("B", ["Bm7", "Em7", "Cmaj7", "D", "Fmaj7", "G/F", "Ebmaj7", "F"]),
    ("C", ["A", "F#m7", "Dmaj7", "E/D", "C#m7", "F#m7", "Bm7", "E5"]),
    ("T", ["Cmaj7", "D7sus4"]),
]
BARS_LIST = [(name, i, ch) for name, chords in SECTIONS for i, ch in enumerate(chords)]
BARS = len(BARS_LIST)
LOOP_SECONDS = BARS * BEATS_PER_BAR * 60 / BPM

# chord -> (cello root, five harp tones low -> high)
VOICE = {
    "Gmaj7": (43, [55, 62, 66, 69, 71]), "A/G": (43, [55, 64, 69, 73, 76]),
    "Em7": (40, [52, 59, 62, 66, 67]), "Cmaj7": (36, [48, 55, 64, 67, 71]),
    "Am7": (45, [45, 52, 60, 64, 67]), "D7sus4": (38, [50, 57, 60, 62, 67]),
    "Bm7": (47, [47, 54, 62, 66, 69]), "D": (38, [50, 57, 62, 66, 69]),
    "Fmaj7": (41, [53, 60, 64, 69, 72]), "G/F": (41, [53, 59, 62, 67, 71]),
    "Ebmaj7": (39, [51, 58, 62, 67, 70]), "F": (41, [53, 60, 65, 69, 72]),
    "A": (45, [57, 64, 69, 73, 76]), "F#m7": (42, [54, 61, 64, 69, 73]),
    "Dmaj7": (38, [50, 57, 61, 66, 69]), "E/D": (38, [50, 56, 59, 64, 68]),
    "C#m7": (37, [49, 56, 59, 64, 68]), "E5": (40, [52, 59, 64, 71, 76]),
}
ROLL = [0, 1, 2, 3, 4, 3, 2, 1]  # rocking up-and-down eighths

# Melodies per bar: (beat, length, pitch). All original.
MEL = {
    "A2": [
        [(0, 3, 78), (3, 0.5, 79), (3.5, 0.5, 81)],
        [(0, 2, 76), (2, 1, 73), (3, 1, 74)],
        [(0, 1.5, 71), (1.5, 0.5, 74), (2, 2, 78)],
        [(0, 3, 76), (3, 1, 69)],
        [(0, 1.5, 71), (1.5, 0.5, 74), (2, 1, 79), (3, 1, 78)],
        [(0, 2, 76), (2, 1, 71), (3, 1, 72)],
        [(0, 1, 74), (1, 1, 72), (2, 1, 71), (3, 1, 69)],
        [(0, 3, 67), (3, 0.5, 69), (3.5, 0.5, 72)],
    ],
    "B": [
        [(0, 2, 74), (2, 1, 78), (3, 1, 81)],
        [(0, 3, 83), (3, 1, 81)],
        [(0, 1.5, 79), (1.5, 0.5, 76), (2, 2, 71)],
        [(0, 2, 78), (2, 2, 74)],
        [(0, 2, 81), (2, 1, 77), (3, 1, 76)],
        [(0, 3, 74), (3, 1, 71)],
        [(0, 2, 79), (2, 1, 74), (3, 1, 70)],
        [(0, 1, 72), (1, 1, 74), (2, 1, 77), (3, 1, 79)],
    ],
    "C": [
        [(0, 3, 85), (3, 0.5, 83), (3.5, 0.5, 85)],
        [(0, 2, 88), (2, 2, 81)],
        [(0, 1.5, 85), (1.5, 0.5, 86), (2, 2, 90)],
        [(0, 3, 88), (3, 1, 83)],
        [(0, 1.5, 80), (1.5, 0.5, 83), (2, 2, 88)],
        [(0, 2, 85), (2, 1, 81), (3, 1, 83)],
        [(0, 1, 86), (1, 1, 85), (2, 1, 83), (3, 1, 81)],
        [(0, 2, 81), (2, 2, 80)],
    ],
    "T": [[(0, 4, 79)], [(0, 2, 81), (2, 2, 78)]],
}
# Oboe in B: a slow answer under the flute (long notes).
OBOE_B = [[(1, 3, 66)], [(0, 4, 67)], [(1, 3, 64)], [(0, 4, 66)],
          [(1, 3, 64)], [(0, 4, 62)], [(1, 3, 62)], [(0, 4, 65)]]
# Celesta in C: three rising notes into every second bar.
CEL_C = {1: [(2.5, 88), (3, 93), (3.5, 97)], 3: [(2.5, 86), (3, 90), (3.5, 93)],
         5: [(2.5, 85), (3, 88), (3.5, 92)], 7: [(2.5, 83), (3, 88), (3.5, 92)]}

# Kept close together on purpose: the piece breathes in colour, not in loudness.
LEVEL = {"A": 1.02, "A2": 0.95, "B": 1.0, "C": 1.08, "T": 0.92}


# Tweak variants for the listening test; each changes ONE thing from A (the default).
VARIANTS = {
    "A": dict(bpm=86, harp=46, harp_vol=100, lead=73, lead_vol=88, counter=False),  # default
    "B": dict(bpm=86, harp=0, harp_vol=84, lead=73, lead_vol=88, counter=False),    # piano for harp
    "C": dict(bpm=86, harp=46, harp_vol=100, lead=71, lead_vol=92, counter=False),  # clarinet lead
    "D": dict(bpm=86, harp=46, harp_vol=100, lead=73, lead_vol=88, counter=True),   # viola counterline
    "E": dict(bpm=80, harp=46, harp_vol=100, lead=73, lead_vol=88, counter=False),  # slower, 80 BPM
    # F = B + E, the user's pick (2026-12-07): piano accompaniment at 80 BPM. The default.
    "F": dict(bpm=80, harp=0, harp_vol=84, lead=73, lead_vol=88, counter=False),
    # G = F "a school" (2026-12-08 listening test): recorder lead, glockenspiel on the melody's
    # strong notes, pizzicato steps for the string bed (A/A2/B), bassoon for the cello, a 4-note
    # bell chime at the top of the loop, soft woodblock ticks in B.
    "G": dict(bpm=80, harp=0, harp_vol=80, lead=74, lead_vol=86, counter=False, school=True),
}
GLOCK, DRUM, PIZZ, BSN, BELL = 8, 9, 10, 11, 12
# Original chime over Gmaj7 (5-3-1-2 of G), quarter notes, the last one rings.
BELL_CHIME = [(0, 1, 74), (1, 1, 71), (2, 1, 67), (3, 2.5, 69)]


def loop_seconds(bpm: float) -> float:
    # The MIDI file stores whole microseconds per beat; use that, not the ideal 60/bpm.
    return BARS * BEATS_PER_BAR * int(60_000_000 / bpm) / 1_000_000


def build_midi(passes: int = 2, seed: int = 7, v: dict | None = None) -> MIDIFile:
    v = v or VARIANTS["F"]
    rnd = random.Random(seed)

    def vel(v: float, spread: int = 4) -> int:
        return max(1, min(127, int(round(v)) + rnd.randint(-spread, spread)))

    def hum(s: float = 0.012) -> float:
        return rnd.uniform(-s, s)

    channels = {  # ch: (name, program, volume, pan, reverb, chorus)
        HARP: ("Harp", v["harp"], v["harp_vol"], 50, 85, 0),
        FLUTE: ("Lead", v["lead"], v["lead_vol"], 70, 95, 0),
        STR: ("Strings", 48, 72, 64, 105, 30),
        HI: ("High strings", 49, 66, 80, 110, 20),
        CELLO: ("Cello", 42, 74, 58, 70, 0),
        OBOE: ("Oboe", 68, 70, 44, 95, 0),
        CEL: ("Celesta", 8, 58, 90, 110, 0),
        VIOLA: ("Viola", 41, 66, 36, 100, 0),
    }
    school = v.get("school", False)
    if school:
        channels.update({
            GLOCK: ("Glockenspiel", 9, 52, 84, 100, 0),
            DRUM: ("Woodblock", 0, 60, 70, 60, 0),
            PIZZ: ("Pizzicato", 45, 86, 46, 80, 0),
            BSN: ("Bassoon", 70, 72, 56, 80, 0),
            BELL: ("Bell", 14, 62, 64, 115, 0),
        })
    midi = MIDIFile(len(channels), deinterleave=False)
    track = {ch: i for i, ch in enumerate(channels)}
    midi.addTempo(0, 0, v["bpm"])
    for ch, (name, prog, volume, pan, rev, cho) in channels.items():
        t = track[ch]
        midi.addTrackName(t, 0, name)
        midi.addProgramChange(t, ch, 0, prog)
        for cc, value in ((7, volume), (10, pan), (91, rev), (93, cho)):
            midi.addControllerEvent(t, ch, 0, cc, value)

    def note(ch: int, pitch: int, start: float, length: float, velocity: int) -> None:
        midi.addNote(track[ch], ch, pitch, max(0.0, start), length, velocity)

    for n in range(BARS * passes):
        # Same humanisation in every pass (seeded per bar of the loop), so the pass we keep ends
        # exactly the way the next pass would begin: a clean wrap.
        rnd.seed(seed * 1000 + n % BARS)
        sec, i, chord = BARS_LIST[n % BARS]
        t0 = n * BEATS_PER_BAR
        lv = LEVEL[sec]
        root, harp = VOICE[chord]

        # Harp: rocking eighths, the first note of each half-bar a little stronger.
        for k, idx in enumerate(ROLL):
            accent = 10 if k in (0, 4) else 0
            note(HARP, harp[idx], t0 + k * 0.5 + hum(), 1.6, vel((52 + accent) * lv))

        # String bed: low and dark in A (warm low-mids), middle tones elsewhere, lifted in C.
        if sec in ("A", "A2"):
            bed = harp[0:3]
        elif sec == "C":
            bed = [harp[0]] + [p + 12 if p + 12 < 80 else p for p in harp[1:4]]
        else:
            bed = harp[0:4]
        if school and sec in ("A", "A2", "B"):
            # Pizzicato steps on the beat instead of the sustained bed: root, 3rd, 5th, 3rd.
            for k, idx in enumerate((0, 2, 1, 2)):
                note(PIZZ, harp[idx], t0 + k + hum(), 0.4, vel((66 if k == 0 else 54) * lv, 3))
            if sec == "B":
                note(STR, harp[1], t0, 4, vel(40 * lv, 2))  # a thin pad keeps B's lift
        else:
            for p in bed:
                note(STR, p, t0, 4, vel(50 * lv, 2))

        if sec != "A":
            if school:
                # Bassoon: root, then the fifth above on beat 3 (a gentle walking step).
                note(BSN, root, t0, 1.9, vel(60 * lv, 3))
                note(BSN, root + 7 if root + 7 <= 52 else root - 5, t0 + 2, 1.9, vel(54 * lv, 3))
            else:
                note(CELLO, root, t0, 3.9, vel(62 * lv, 3))

        if school and sec == "A" and i == 0:
            for b, length, p in BELL_CHIME:
                note(BELL, p, t0 + b, length, vel(66 if b == 0 else 58, 2))
        if school and sec == "B":
            for b in (1, 3):  # woodblock "clock" on 2 and 4
                note(DRUM, 76 if b == 1 else 77, t0 + b + hum(0.006), 0.2, vel(42, 3))

        for b, length, p in (MEL[sec][i] if sec in MEL else []):
            note(FLUTE, p, t0 + b + hum(0.008), length * 0.96, vel((80 if b == 0 else 72) * min(lv, 1.0)))
            if school and b in (0, 2) and sec != "C":
                note(GLOCK, p + 12 if p + 12 <= 93 else p, t0 + b, 0.5, vel(50, 3))

        if sec == "B":
            for b, length, p in OBOE_B[i]:
                note(OBOE, p, t0 + b, length, vel(58 + 2 * i, 3))
            for p in harp[2:4]:  # slow swell of high strings in the second half
                if i >= 4:
                    note(HI, p + 12, t0, 4, vel(44 + 4 * (i - 4), 2))
        if sec == "C":
            for p in harp[2:5]:
                note(HI, p + 12, t0, 4, vel(56, 3))
            for b, p in CEL_C.get(i, []):
                note(CEL, p, t0 + b, 0.5, vel(52, 4))

        # Countermelody (variant D): a viola line of chord tones in half notes under the flute.
        if v["counter"] and sec in ("A2", "C"):
            hi = 12 if sec == "C" else 0
            for b, idx in ((0, 3), (2, 2)):
                note(VIOLA, harp[idx] + hi, t0 + b, 1.95, vel(54 if sec == "A2" else 60, 3))
    return midi


def run(cmd: list[str]) -> None:
    print(">", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    subprocess.run(cmd, check=True)


def cut_loop(src: Path, dst: Path, loop: float, fade_s: float = 0.08) -> None:
    """Keep the middle pass [L, 2L) and blend its first 80 ms from what really followed its end
    (the render at 2L..) into its own start. FluidSynth places events on 64-sample blocks, so two
    passes never match bit for bit; the blend makes the wrap end -> start continuous anyway."""
    import array
    import math
    import wave
    with wave.open(str(src)) as w:
        ch, sw, sr = w.getnchannels(), w.getsampwidth(), w.getframerate()
        pcm = array.array("h", w.readframes(w.getnframes()))
    a, n = round(loop * sr), round(loop * sr)
    f = round(fade_s * sr)
    out = pcm[a * ch:(a + n) * ch]
    nxt = pcm[(a + n) * ch:(a + n + f) * ch]
    for i in range(f):
        g = 0.5 - 0.5 * math.cos(math.pi * i / f)  # 0 -> 1: from the true continuation to pass 2
        for c in range(ch):
            k = i * ch + c
            out[k] = max(-32768, min(32767, round(nxt[k] * (1 - g) + out[k] * g)))
    with wave.open(str(dst), "wb") as w:
        w.setnchannels(ch); w.setsampwidth(sw); w.setframerate(sr)
        w.writeframes(out.tobytes())


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    ap.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    ap.add_argument("--bank")
    ap.add_argument("--out", default="public/audio/music/07-academia.ogg")
    ap.add_argument("--master", default="audio-backup/masters/07-academia.wav")
    ap.add_argument("--gain")  # default per variant: both land at -19.3 LUFS
    ap.add_argument("--variant", default="G", choices=sorted(VARIANTS))
    ap.add_argument("--midi-only", metavar="MID")
    a = ap.parse_args()
    v = VARIANTS[a.variant]
    a.gain = a.gain or ("1.75" if v.get("school") else "1.3")
    loop = loop_seconds(v["bpm"])
    if a.midi_only:
        with open(a.midi_only, "wb") as f:
            build_midi(passes=1, v=v).writeFile(f)
        return 0
    missing = [n for n, v in (("--fluidsynth", a.fluidsynth), ("--ffmpeg", a.ffmpeg), ("--bank", a.bank)) if not v]
    if missing:
        print("missing: " + ", ".join(missing), file=sys.stderr)
        return 2
    out, master = Path(a.out), Path(a.master)
    master.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="bgm_") as tmp:
        mid, wav = Path(tmp) / "academia.mid", Path(tmp) / "render.wav"
        with open(mid, "wb") as f:
            # Three passes, keep the middle one: its start carries the previous pass's reverb tail
            # and its end runs into the next pass, so notes nudged across the bar line survive.
            build_midi(passes=3, v=v).writeFile(f)
        flt = Path(tmp) / "filtered.wav"
        run([a.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", a.gain, "-F", str(wav), a.bank, str(mid)])
        # Filter the whole render first, so the filters are already settled at the loop point.
        run([a.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav), "-af",
             "highpass=f=60,lowpass=f=6500", "-c:a", "pcm_s16le", str(flt)])
        cut_loop(flt, master, loop)
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from music_encode import encode
    encode(master, out, a.ffmpeg)
    print(f"master {master}; variant {a.variant}; loop {loop:.4f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
