"""
Renders the musical sound effects with the SAME General MIDI instruments and sound bank as the
two battle songs, one set per song, into public/audio/sfx/<set>/<effect>.ogg:

  taberna   (boogie song)       Fingered Bass, Clean / Muted Guitar, Bright Piano, drums + claps
  tormenta  (orchestral song)   Timpani, Taiko, Tubular Bells, French Horn, Brass, Choir, Strings
  (cais, the retired jazz-fusion set, is kept below but no longer rendered; its files are in backup/)

Effects: place, select, flip, special, coinspin, coin, victory, defeat, draw.
(The hover tick and the flip whoosh stay synthesised in the browser: they are foley, not notes.)

Each clip is rendered with FluidSynth, cut to its length plus a reverb tail, faded out and
normalised to -1 dBFS peak, so the game sets the relative levels.

Usage
  python scripts/generate_sfx.py --fluidsynth PATH --ffmpeg PATH --bank PATH [--out public/audio/sfx]
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

from midiutil import MIDIFile

DRUMS = 9


@dataclass
class Clip:
    programs: dict[int, int]
    beats: float
    bpm: int = 120
    tail: float = 0.5
    notes: list[tuple[int, int, float, float, int]] = field(default_factory=list)

    def n(self, ch: int, pitch: int, start: float, dur: float, vel: int) -> "Clip":
        self.notes.append((ch, pitch, start, dur, max(1, min(127, vel))))
        return self

    def chord(self, ch: int, pitches: list[int], start: float, dur: float, vel: int) -> "Clip":
        for p in pitches:
            self.n(ch, p, start, dur, vel)
        return self

    def seconds(self) -> float:
        return self.beats * 60 / self.bpm + self.tail

    def midi(self) -> MIDIFile:
        m = MIDIFile(1, deinterleave=False)
        m.addTempo(0, 0, self.bpm)
        for ch, prog in self.programs.items():
            if ch != DRUMS:
                m.addProgramChange(0, ch, 0, prog)
            m.addControllerEvent(0, ch, 0, 91, 55)  # reverb
            m.addControllerEvent(0, ch, 0, 7, 110)
        for ch, pitch, start, dur, vel in self.notes:
            m.addNote(0, ch, pitch, start, dur, vel)
        return m


# --------------------------------------------------------------------------------------------
# Set 1: "Cais" - the jazz-fusion band
# --------------------------------------------------------------------------------------------
EP, SLAP, SBRASS, STR = 0, 1, 2, 3
CAIS = {EP: 4, SLAP: 36, SBRASS: 62, STR: 48, DRUMS: 0}
KICK, SNARE, LO_TOM, RIDE, CRASH, RIDE_BELL = 36, 38, 41, 51, 49, 53


def cais() -> dict[str, Clip]:
    c: dict[str, Clip] = {}
    # Low thud: kick + low slap-bass E + floor tom.
    c["place"] = Clip(CAIS, 0.5, tail=0.35).n(DRUMS, KICK, 0, 0.3, 124).n(DRUMS, LO_TOM, 0, 0.3, 70).n(SLAP, 28, 0, 0.25, 112)
    # Soft electric-piano blip.
    c["select"] = Clip(CAIS, 0.4, tail=0.35).n(EP, 81, 0, 0.25, 78).n(EP, 88, 0, 0.25, 46)
    # Capture: bright EP fifth + synth-brass stab + ride bell (the game raises its pitch per chain).
    c["flip"] = (Clip(CAIS, 0.6, tail=0.4).chord(EP, [84, 91], 0, 0.5, 112).n(SBRASS, 72, 0, 0.18, 104)
                 .n(DRUMS, RIDE_BELL, 0, 0.3, 72))
    # Special: EP major-9th arpeggio over a string pad.
    sp = Clip(CAIS, 2.5, tail=1.0).chord(STR, [60, 64, 67], 0, 2.5, 70)
    for i, p in enumerate([72, 76, 79, 83, 86]):
        sp.n(EP, p, i * 0.11, 2.4 - i * 0.11, 104)
    c["special"] = sp
    # Coin toss: crescendo snare roll on the ride.
    roll = Clip(CAIS, 3.2, tail=0.1)
    for i in range(26):
        roll.n(DRUMS, SNARE, i * 0.125, 0.12, 34 + i * 3)
    for i in range(13):
        roll.n(DRUMS, RIDE, i * 0.25, 0.2, 50 + i * 3)
    c["coinspin"] = roll
    # Coin lands: crash + kick + EP D-major-9 chord + slap root.
    c["coin"] = (Clip(CAIS, 1.5, tail=0.8).n(DRUMS, CRASH, 0, 1, 100).n(DRUMS, KICK, 0, 0.3, 118)
                 .chord(EP, [66, 69, 74, 76, 81], 0, 1.4, 96).n(SLAP, 38, 0, 0.4, 110).n(SBRASS, 74, 0, 0.6, 96))

    # Victory: broad, slow plagal-authentic cadence in F (Bb - C - F), brass melody rising.
    v = Clip(CAIS, 8, bpm=96, tail=1.4)
    v.chord(STR, [58, 62, 65, 69], 0, 2, 96).chord(EP, [58, 62, 65, 69], 0, 2, 88).n(SLAP, 34, 0, 1.6, 104)
    v.n(SBRASS, 77, 0, 2, 104).n(SBRASS, 65, 0, 2, 92)
    v.chord(STR, [60, 64, 67, 72], 2, 2, 100).chord(EP, [60, 64, 67, 70], 2, 2, 90).n(SLAP, 36, 2, 1.6, 106)
    v.n(SBRASS, 79, 2, 2, 108).n(SBRASS, 67, 2, 2, 96)
    v.chord(STR, [53, 60, 65, 69, 72], 4, 4, 108).chord(EP, [57, 60, 64, 67, 72], 4, 4, 92).n(SLAP, 29, 4, 3.5, 116)
    v.n(SBRASS, 81, 4, 4, 116).n(SBRASS, 69, 4, 4, 104)
    v.n(DRUMS, CRASH, 4, 2, 110).n(DRUMS, KICK, 4, 0.5, 120)
    for i, b in enumerate((3, 3.25, 3.5, 3.75)):
        v.n(DRUMS, SNARE, b, 0.2, 70 + i * 12)
    c["victory"] = v

    # Defeat: falling lament Gm - A - Dm, low and dark.
    d = Clip(CAIS, 9, bpm=76, tail=1.6)
    d.chord(STR, [55, 58, 62, 65], 0, 3, 84).chord(EP, [53, 58, 62], 0, 3, 72).n(SLAP, 31, 0, 2.5, 96).n(SBRASS, 70, 0, 3, 92)
    d.chord(STR, [55, 57, 61, 64], 3, 3, 84).chord(EP, [55, 61, 64], 3, 3, 72).n(SLAP, 33, 3, 2.5, 96).n(SBRASS, 69, 3, 3, 92)
    d.chord(STR, [50, 53, 57, 62], 6, 3, 80).chord(EP, [53, 57, 62], 6, 3, 66).n(SLAP, 26, 6, 2.8, 100).n(SBRASS, 65, 6, 3, 86)
    d.n(DRUMS, KICK, 6, 0.5, 96).n(DRUMS, LO_TOM, 6, 0.5, 80)
    c["defeat"] = d

    # Draw: unresolved A-sus chord held, then left hanging on an open fifth.
    dr = Clip(CAIS, 6, bpm=84, tail=1.4)
    dr.chord(STR, [57, 62, 64, 69], 0, 3, 86).chord(EP, [57, 62, 64], 0, 3, 74).n(SLAP, 33, 0, 2.5, 96).n(SBRASS, 74, 0, 3, 90)
    dr.chord(STR, [57, 64, 69], 3, 3, 80).chord(EP, [57, 64], 3, 3, 64).n(SLAP, 33, 3, 2.8, 90).n(SBRASS, 69, 3, 3, 84)
    dr.n(DRUMS, RIDE, 3, 1, 60)
    c["draw"] = dr
    return c


# --------------------------------------------------------------------------------------------
# Set 2: "Tormenta" - the orchestra
# --------------------------------------------------------------------------------------------
TIMP, TAIKO, BELL, HORN, BRASS, CHOIR, STRS, CBASS = 0, 1, 2, 3, 4, 5, 6, 7
TORM = {TIMP: 47, TAIKO: 116, BELL: 14, HORN: 60, BRASS: 61, CHOIR: 52, STRS: 48, CBASS: 43, DRUMS: 0}
BASS_DRUM, SUS_CYM = 35, 57


def tormenta() -> dict[str, Clip]:
    c: dict[str, Clip] = {}
    c["place"] = (Clip(TORM, 0.6, tail=0.45).n(TIMP, 38, 0, 0.4, 118).n(TAIKO, 40, 0, 0.4, 112)
                  .n(DRUMS, BASS_DRUM, 0, 0.3, 100))
    c["select"] = Clip(TORM, 0.3, tail=0.5).n(BELL, 86, 0, 0.2, 80)
    c["flip"] = (Clip(TORM, 0.6, tail=0.5).chord(BRASS, [74, 81], 0, 0.2, 112).chord(STRS, [62, 69], 0, 0.2, 100)
                 .n(BELL, 86, 0, 0.4, 66))
    sp = Clip(TORM, 3, tail=1.2).chord(CHOIR, [62, 69], 0, 3, 78)
    for i, p in enumerate([62, 65, 69, 72, 76]):
        sp.n(HORN, p, i * 0.14, 2.9 - i * 0.14, 100).n(BELL, p + 12, i * 0.14, 0.5, 60)
    c["special"] = sp
    roll = Clip(TORM, 3.2, tail=0.1)
    for i in range(26):
        roll.n(TIMP, 45, i * 0.125, 0.12, 30 + i * 3)
    roll.n(DRUMS, SUS_CYM, 0, 3.2, 40)
    c["coinspin"] = roll
    c["coin"] = (Clip(TORM, 2, tail=1.0).n(TIMP, 38, 0, 0.6, 122).n(TAIKO, 40, 0, 0.5, 100)
                 .n(BELL, 74, 0, 1.5, 84).chord(BRASS, [62, 69, 74], 0, 0.8, 104).n(CBASS, 38, 0, 1.5, 100))

    # Victory: Bb - C - D major (Picardy third), horns rising D - E - F#, choir, timpani roll.
    v = Clip(TORM, 9, bpm=84, tail=1.8)
    v.chord(STRS, [50, 58, 62, 65], 0, 2, 96).chord(CHOIR, [58, 62, 65], 0, 2, 84).n(CBASS, 34, 0, 2, 104)
    v.n(HORN, 74, 0, 2, 106).n(TIMP, 46, 0, 0.5, 100)
    v.chord(STRS, [52, 60, 64, 67], 2, 2, 100).chord(CHOIR, [60, 64, 67], 2, 2, 88).n(CBASS, 36, 2, 2, 106)
    v.n(HORN, 76, 2, 2, 110).n(TIMP, 48, 2, 0.5, 104)
    for i in range(8):
        v.n(TIMP, 45, 3 + i * 0.125, 0.12, 60 + i * 7)
    v.chord(STRS, [50, 57, 62, 66, 69], 4, 5, 112).chord(CHOIR, [62, 66, 69, 74], 4, 5, 100).n(CBASS, 26, 4, 5, 116)
    v.n(HORN, 78, 4, 5, 116).chord(BRASS, [62, 66, 69, 74], 4, 5, 104).n(BELL, 74, 4, 2, 90)
    v.n(TIMP, 38, 4, 1, 124).n(DRUMS, SUS_CYM, 4, 3, 100)
    c["victory"] = v

    # Defeat: Gm - A - Dm lament, horn falling Bb - A - F, closing bell toll.
    d = Clip(TORM, 10, bpm=72, tail=2.2)
    d.chord(STRS, [43, 55, 58, 62], 0, 3, 84).chord(CHOIR, [55, 58, 62], 0, 3, 70).n(CBASS, 31, 0, 3, 100).n(HORN, 70, 0, 3, 96)
    d.n(TIMP, 43, 0, 0.6, 90)
    d.chord(STRS, [45, 57, 61, 64], 3, 3, 84).chord(CHOIR, [57, 61, 64], 3, 3, 70).n(CBASS, 33, 3, 3, 100).n(HORN, 69, 3, 3, 96)
    d.n(TIMP, 45, 3, 0.6, 94)
    d.chord(STRS, [38, 50, 53, 57], 6, 4, 82).chord(CHOIR, [53, 57, 62], 6, 4, 66).n(CBASS, 26, 6, 4, 104).n(HORN, 65, 6, 4, 90)
    d.n(TIMP, 38, 6, 1, 110).n(BELL, 62, 6, 3, 78).n(BELL, 62, 8, 2, 56)
    c["defeat"] = d

    # Draw: suspended D-over-A chord that never resolves; one soft bell.
    dr = Clip(TORM, 7, bpm=80, tail=1.8)
    dr.chord(STRS, [45, 57, 62, 64], 0, 3.5, 86).chord(CHOIR, [57, 62, 64], 0, 3.5, 72).n(CBASS, 33, 0, 7, 96).n(HORN, 69, 0, 3.5, 92)
    dr.chord(STRS, [45, 57, 64, 69], 3.5, 3.5, 78).chord(CHOIR, [57, 64, 69], 3.5, 3.5, 64).n(HORN, 64, 3.5, 3.5, 84)
    dr.n(TIMP, 45, 0, 0.6, 88).n(TIMP, 45, 3.5, 0.6, 72).n(BELL, 69, 3.5, 2, 58)
    c["draw"] = dr
    return c


# --------------------------------------------------------------------------------------------
# Set 3: "Taberna" - the boogie band
# --------------------------------------------------------------------------------------------
FBASS, GTR, MUTE, PNO = 0, 1, 2, 3
TAB = {FBASS: 33, GTR: 27, MUTE: 28, PNO: 1, DRUMS: 0}
CLAP, CL_HAT, TAMB = 39, 42, 54


def taberna() -> dict[str, Clip]:
    c: dict[str, Clip] = {}
    c["place"] = (Clip(TAB, 0.5, tail=0.35).n(DRUMS, KICK, 0, 0.3, 124).n(DRUMS, LO_TOM, 0, 0.3, 74)
                  .n(FBASS, 28, 0, 0.3, 118))
    c["select"] = Clip(TAB, 0.3, tail=0.35).n(PNO, 84, 0, 0.15, 70).n(MUTE, 72, 0, 0.15, 60)
    # Capture: guitar double-stop + piano grace into the 3rd + handclap.
    c["flip"] = (Clip(TAB, 0.6, tail=0.4).n(PNO, 87, 0, 0.08, 80).n(PNO, 88, 0.08, 0.4, 104)
                 .chord(GTR, [76, 79], 0.08, 0.35, 110).n(DRUMS, CLAP, 0.08, 0.2, 104))
    sp = Clip(TAB, 2.5, tail=1.0).n(FBASS, 36, 0, 2, 100)
    for i, p in enumerate([72, 76, 79, 82, 84]):
        sp.n(PNO, p, i * 0.1, 2.3 - i * 0.1, 100)
    sp.chord(GTR, [64, 70, 74], 0.5, 1.8, 84)
    c["special"] = sp
    roll = Clip(TAB, 3.2, tail=0.1)
    for i in range(26):
        roll.n(DRUMS, SNARE, i * 0.125, 0.12, 34 + i * 3)
    for i in range(13):
        roll.n(DRUMS, TAMB, i * 0.25, 0.2, 40 + i * 3)
    c["coinspin"] = roll
    c["coin"] = (Clip(TAB, 1.5, tail=0.8).n(DRUMS, CRASH, 0, 1, 100).n(DRUMS, KICK, 0, 0.3, 118)
                 .n(DRUMS, CLAP, 0, 0.3, 100).chord(PNO, [64, 67, 70, 72, 76], 0, 1.4, 96)
                 .n(FBASS, 36, 0, 0.8, 110).chord(GTR, [64, 70], 0, 0.9, 92))

    # Victory (serious): slow F7 - G7 - C(6/9) cadence, full piano + guitar, crash on the last chord.
    v = Clip(TAB, 8, bpm=84, tail=1.4)
    v.chord(PNO, [53, 57, 60, 63, 69], 0, 2, 92).n(FBASS, 29, 0, 1.8, 104).n(GTR, 69, 0, 2, 96)
    v.chord(PNO, [55, 59, 62, 65, 71], 2, 2, 96).n(FBASS, 31, 2, 1.8, 106).n(GTR, 71, 2, 2, 100)
    v.chord(PNO, [48, 55, 60, 64, 69, 74, 76], 4, 4, 104).n(FBASS, 24, 4, 3.6, 116).chord(GTR, [64, 69, 72], 4, 4, 100)
    v.n(DRUMS, CRASH, 4, 2, 104).n(DRUMS, KICK, 4, 0.5, 118)
    for i, b in enumerate((3, 3.33, 3.67)):
        v.n(DRUMS, SNARE, b, 0.2, 70 + i * 14)
    c["victory"] = v

    # Defeat (serious): minor descent Ab7 - G7 - Cm, low and slow.
    d = Clip(TAB, 9, bpm=70, tail=1.8)
    d.chord(PNO, [56, 60, 63, 66], 0, 3, 80).n(FBASS, 32, 0, 2.8, 96).n(GTR, 72, 0, 3, 88)
    d.chord(PNO, [55, 59, 62, 65], 3, 3, 80).n(FBASS, 31, 3, 2.8, 96).n(GTR, 71, 3, 3, 88)
    d.chord(PNO, [48, 55, 60, 63, 67], 6, 3, 76).n(FBASS, 24, 6, 3, 100).n(GTR, 63, 6, 3, 84)
    d.n(DRUMS, KICK, 6, 0.5, 92).n(DRUMS, LO_TOM, 6, 0.5, 74)
    c["defeat"] = d

    # Draw: G7sus4 left hanging.
    dr = Clip(TAB, 6, bpm=80, tail=1.4)
    dr.chord(PNO, [55, 60, 62, 65], 0, 3, 82).n(FBASS, 31, 0, 2.8, 94).n(GTR, 74, 0, 3, 88)
    dr.chord(PNO, [55, 62, 67], 3, 3, 72).n(FBASS, 31, 3, 2.8, 86).n(GTR, 67, 3, 3, 80)
    dr.n(DRUMS, RIDE, 3, 1, 58)
    c["draw"] = dr
    return c


# --------------------------------------------------------------------------------------------
# Set 4: "Palmas" - the organ boogie (slap bass, percussive organ, synth brass, claps)
# --------------------------------------------------------------------------------------------
ORG, SBASS, HORNS = 0, 1, 2
PAL = {ORG: 17, SBASS: 36, HORNS: 62, DRUMS: 0}


def palmas() -> dict[str, Clip]:
    c: dict[str, Clip] = {}
    c["place"] = (Clip(PAL, 0.5, tail=0.35).n(DRUMS, KICK, 0, 0.3, 124).n(DRUMS, CLAP, 0, 0.2, 90)
                  .n(SBASS, 36, 0, 0.2, 118))
    c["select"] = Clip(PAL, 0.3, tail=0.35).n(ORG, 84, 0, 0.12, 76)
    # Capture: organ blue-note grace (Eb -> E) + brass stab + clap.
    c["flip"] = (Clip(PAL, 0.6, tail=0.4).n(ORG, 87, 0, 0.07, 84).chord(ORG, [79, 88], 0.07, 0.35, 108)
                 .n(HORNS, 76, 0.07, 0.18, 100).n(DRUMS, CLAP, 0.07, 0.2, 100))
    # Special: the hook's rising lick G-Bb-C-Eb-E on organ over a brass C7 swell.
    sp = Clip(PAL, 2.5, tail=1.0).n(SBASS, 36, 0, 0.4, 110).chord(HORNS, [64, 70, 72], 0.5, 1.8, 88)
    for i, p in enumerate([67, 70, 72, 75, 76]):
        sp.n(ORG, p + 12, i * 0.1, 2.3 - i * 0.1, 102)
    sp.n(DRUMS, RIDE_BELL, 0.5, 0.5, 80)
    c["special"] = sp

    # Victory: F7 - G7 - C9 with an organ / brass top line, crash on the last chord.
    v = Clip(PAL, 8, bpm=84, tail=1.4)
    v.chord(ORG, [57, 60, 63, 65], 0, 2, 92).n(SBASS, 29, 0, 1.2, 108).n(HORNS, 72, 0, 2, 96)
    v.chord(ORG, [59, 62, 65, 67], 2, 2, 96).n(SBASS, 31, 2, 1.2, 110).n(HORNS, 74, 2, 2, 100)
    v.chord(ORG, [58, 60, 64, 67, 74], 4, 4, 104).n(SBASS, 24, 4, 1.5, 118).chord(HORNS, [64, 70, 76], 4, 4, 104)
    v.n(DRUMS, CRASH, 4, 2, 104).n(DRUMS, KICK, 4, 0.5, 118).n(DRUMS, CLAP, 4, 0.3, 100)
    for i, b in enumerate((3, 3.33, 3.67)):
        v.n(DRUMS, SNARE, b, 0.2, 70 + i * 14)
    c["victory"] = v

    # Defeat: Ab7 - G7 - Cm, slow and low.
    d = Clip(PAL, 9, bpm=70, tail=1.8)
    d.chord(ORG, [56, 60, 63, 66], 0, 3, 80).n(SBASS, 32, 0, 1.5, 98).n(HORNS, 72, 0, 3, 82)
    d.chord(ORG, [55, 59, 62, 65], 3, 3, 80).n(SBASS, 31, 3, 1.5, 98).n(HORNS, 71, 3, 3, 82)
    d.chord(ORG, [48, 55, 60, 63], 6, 3, 76).n(SBASS, 24, 6, 2, 104).n(HORNS, 63, 6, 3, 78)
    d.n(DRUMS, KICK, 6, 0.5, 92).n(DRUMS, LO_TOM, 6, 0.5, 74)
    c["defeat"] = d

    # Draw: C7sus4 left hanging.
    dr = Clip(PAL, 6, bpm=80, tail=1.4)
    dr.chord(ORG, [55, 60, 65, 70], 0, 3, 82).n(SBASS, 36, 0, 1.5, 96).n(HORNS, 77, 0, 3, 84)
    dr.chord(ORG, [55, 60, 67], 3, 3, 72).n(SBASS, 36, 3, 1.5, 88).n(HORNS, 72, 3, 3, 78)
    dr.n(DRUMS, RIDE, 3, 1, 58)
    c["draw"] = dr
    return c


SETS = {"taberna": taberna, "tormenta": tormenta, "palmas": palmas}

# The end-of-match cues are written at a slow tempo; they are played faster so each lasts about
# this many seconds (plus a short reverb tail). The coin-landing hit is not used.
END_SECONDS = {"victory": 3.0, "defeat": 3.0, "draw": 2.6}
UNUSED = {"coin"}


def finish(clips: dict[str, Clip]) -> dict[str, Clip]:
    for name, seconds in END_SECONDS.items():
        clip = clips[name]
        clip.bpm = round(clip.beats * 60 / seconds)
        clip.tail = 0.8
    return {k: v for k, v in clips.items() if k not in UNUSED}


def run(cmd: list[str], capture: bool = False) -> str:
    res = subprocess.run(cmd, check=True, capture_output=True, text=True)
    return res.stderr if capture else ""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--fluidsynth", default=shutil.which("fluidsynth"))
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    parser.add_argument("--bank")
    parser.add_argument("--out", default="public/audio/sfx")
    parser.add_argument("--only", help="comma-separated set names to render (default: all)")
    args = parser.parse_args()
    sets = {k: v for k, v in SETS.items() if not args.only or k in args.only.split(",")}
    missing = [n for n, v in (("--fluidsynth", args.fluidsynth), ("--ffmpeg", args.ffmpeg), ("--bank", args.bank)) if not v]
    if missing:
        print("missing: " + ", ".join(missing), file=sys.stderr)
        return 2

    with tempfile.TemporaryDirectory(prefix="sfx_") as tmp:
        for set_name, build in sets.items():
            out_dir = Path(args.out) / set_name
            out_dir.mkdir(parents=True, exist_ok=True)
            for name, clip in finish(build()).items():
                mid = Path(tmp) / f"{set_name}_{name}.mid"
                wav = Path(tmp) / f"{set_name}_{name}.wav"
                with open(mid, "wb") as f:
                    clip.midi().writeFile(f)
                run([args.fluidsynth, "-n", "-i", "-q", "-r", "44100", "-g", "0.45", "-F", str(wav), args.bank, str(mid)])
                length = clip.seconds()
                fade = min(0.4, clip.tail * 0.8)
                shape = f"atrim=0:{length:.3f},afade=t=out:st={length - fade:.3f}:d={fade:.3f}"
                stats = run([args.ffmpeg, "-hide_banner", "-i", str(wav), "-af", shape + ",volumedetect", "-f", "null", "-"], capture=True)
                peak = float(re.search(r"max_volume: (-?[\d.]+) dB", stats).group(1))
                dest = out_dir / f"{name}.ogg"
                run([args.ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav),
                     "-af", f"{shape},volume={-1 - peak:.2f}dB", "-c:a", "libvorbis", "-q:a", "5", str(dest)])
                print(f"{dest}  {length:.2f}s  peak {peak:+.1f} dB -> -1 dB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
