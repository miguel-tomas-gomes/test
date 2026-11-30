/**
 * Game sound effects.
 *
 * Everything is synthesised live: the cursor tick, the card deal / place, the capture riffle, the
 * metallic coin spin, the synth-chord match endings, the pack tear and the hero chime. Only the "special" banner cue is a sample
 * (scripts/generate_sfx.py, one per song in /audio/sfx/<song>/). Choosing a card makes no sound.
 *
 * Public API: `sfx.*`, `isMuted()`, `setMuted()` (mute choice is remembered).
 */
import { music, TRACKS } from './music';
import { load, save } from './storage';

type Sample = 'special';
const SAMPLES: Sample[] = ['special'];

/** Relative level of each sample (all files are normalised to the same peak). */
const LEVEL: Record<Sample, number> = {
  special: 0.5,
};

/** Master level of every effect, so they sit under the music. */
const SFX_VOLUME = 0.8;

let ctx: AudioContext | null = null;
/** Effects bus to the speakers (at SFX_VOLUME). */
let out: GainNode | null = null;
let muted = load<boolean>('muted', false);
let lastTick = 0;
const noiseCache = new Map<number, AudioBuffer>();
const sampleCache = new Map<string, AudioBuffer | null>();
let preloaded = false;

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    out = ctx.createGain();
    out.gain.value = SFX_VOLUME;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  if (!preloaded) preload(ctx);
  return ctx;
}

/** Fetches and decodes every sample of every song's set (16 small files). */
function preload(c: AudioContext): void {
  preloaded = true;
  for (const track of TRACKS) {
    for (const name of SAMPLES) {
      const key = `${track.id}/${name}`;
      const url = `${import.meta.env.BASE_URL}audio/sfx/${key}.ogg`;
      void fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then((data) => c.decodeAudioData(data))
        .then((buf) => {
          sampleCache.set(key, buf);
        })
        .catch((err) => {
          sampleCache.set(key, null);
          console.warn('[sfx] could not load', url, err);
        });
    }
  }
}

/** Plays a sample from the current song's set. Returns false if it isn't loaded yet. */
function sample(name: Sample, { rate = 1, delay = 0, level = 1, seconds = 0 } = {}): boolean {
  const c = audio();
  if (!c || !out) return false;
  const buf = sampleCache.get(`${music.track().id}/${name}`);
  if (!buf) return false;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = c.createGain();
  const peak = LEVEL[name] * level;
  g.gain.setValueAtTime(peak, t);
  if (seconds > 0) {
    // Cut short: hold, then fade out over the last 40 %.
    g.gain.setValueAtTime(peak, t + seconds * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  }
  src.connect(g).connect(out);
  src.start(t);
  // stop() is only allowed after start().
  if (seconds > 0) src.stop(t + seconds + 0.05);
  return true;
}

/** White-noise buffer of the given length (cached per length). */
function noiseBuffer(c: BaseAudioContext, duration: number): AudioBuffer {
  const key = Math.round(duration * 1000);
  let buf = noiseCache.get(key);
  if (!buf) {
    const size = Math.max(1, Math.floor(c.sampleRate * duration));
    buf = c.createBuffer(1, size, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    noiseCache.set(key, buf);
  }
  return buf;
}

/**
 * One small metallic strike: inharmonic partials (ratios of a struck metal disc) with short,
 * faster-decaying upper modes, so it reads as a bright high "tink".
 */
function tink(c: AudioContext, dest: AudioNode, t: number, detune: number, level: number): void {
  const BASE = 2350 * detune;
  const MODES: [number, number, number][] = [
    [1, 1, 0.16],
    [2.3, 0.6, 0.11],
    [3.9, 0.42, 0.08],
    [5.4, 0.25, 0.05],
  ];
  for (const [ratio, amp, decay] of MODES) {
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(BASE * ratio, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level * amp, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }
}

/**
 * Riffling-paper noise: white noise pulsed by quick card "flaps" (each flap a sharp tick that
 * dies away), so it sounds like card edges flicking past rather than a smooth hiss.
 */
const riffleCache = new Map<string, AudioBuffer>();
function riffleBuffer(c: BaseAudioContext, seconds: number, flapsPerSecond: number): AudioBuffer {
  const key = `${Math.round(seconds * 1000)}:${flapsPerSecond}:${c.sampleRate}`;
  let buf = riffleCache.get(key);
  if (!buf) {
    const size = Math.max(1, Math.floor(c.sampleRate * seconds));
    buf = c.createBuffer(1, size, c.sampleRate);
    const data = buf.getChannelData(0);
    const period = c.sampleRate / flapsPerSecond;
    for (let i = 0; i < size; i++) {
      const phase = (i % period) / period; // 0 at each flap
      data[i] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.exp(-phase * 6));
    }
    riffleCache.set(key, buf);
  }
  return buf;
}

/** A hard-gated envelope: fast attack, hold, fast release (parts are separated by silence). */
function gate(g: AudioParam, t: number, dur: number, level: number, swellAt = 0): void {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(level, t + 0.003);
  if (swellAt) {
    g.exponentialRampToValueAtTime(level * 1.8, t + swellAt);
    g.exponentialRampToValueAtTime(level, t + Math.min(dur - 0.01, swellAt + 0.02));
  }
  g.setValueAtTime(level, t + dur - 0.008);
  g.exponentialRampToValueAtTime(0.0001, t + dur);
}

interface CapturePart {
  at: number;
  dur: number;
  /** Full-range paper noise level (0 = none). */
  paper: number;
  /** Low cut for the paper: the first parts carry body down low, later ones only the top. */
  paperLow: number;
  note: number;
  tone: number;
  /** Second, low note under the tone (0 = none). */
  low?: number;
  lowLevel?: number;
  /** Seconds into the part where the note swells (0 = none). */
  swell?: number;
}

/**
 * Five parts over the 0.5 s capture spin. The first three are loud riffling paper with a note
 * inside, climbing D6 - G6 - C7; then two quiet tones, E7 and a C7 over a low G4, hard-gated
 * with silence between them.
 */
const CAPTURE: CapturePart[] = [
  { at: 0, dur: 0.07, paper: 0.15, paperLow: 120, note: 1174.7, tone: 0.025 },
  { at: 0.08, dur: 0.11, paper: 0.15, paperLow: 150, note: 1568, tone: 0.035 },
  { at: 0.19, dur: 0.07, paper: 0.045, paperLow: 500, note: 2093, tone: 0.035, swell: 0.04 },
  { at: 0.27, dur: 0.09, paper: 0.008, paperLow: 2500, note: 2637, tone: 0.03 },
  { at: 0.41, dur: 0.1, paper: 0, paperLow: 0, note: 2093, tone: 0.003, low: 392, lowLevel: 0.01 },
];
/** Paper noise stays warm: little energy above this (the top band sits under the middle). */
const PAPER_TOP_HZ = 5000;

function capturePart(c: BaseAudioContext, dest: AudioNode, t0: number, p: CapturePart, step: number): void {
  const t = t0 + p.at;
  if (p.paper > 0) {
    const src = c.createBufferSource();
    src.buffer = riffleBuffer(c, p.dur + 0.01, 70);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = p.paperLow;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = PAPER_TOP_HZ;
    const g = c.createGain();
    gate(g.gain, t, p.dur, p.paper);
    src.connect(hp).connect(lp).connect(g).connect(dest);
    src.start(t);
  }
  const tones: [number, number][] = [[p.note * step, p.tone]];
  if (p.low) tones.push([p.low * step, p.lowLevel ?? 0]);
  for (const [freq, level] of tones) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    const g = c.createGain();
    gate(g.gain, t, p.dur, level, p.swell);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + p.dur + 0.02);
  }
}

/**
 * The capture sound, scheduled from `t0` into any audio context (so it can also be rendered
 * offline): cards riffling as the captured card spins, a note climbing inside the paper noise,
 * then two quiet, clean tones to finish (see CAPTURE). Each extra card in a chain lifts the notes
 * a whole tone.
 */
export function captureSound(c: BaseAudioContext, dest: AudioNode, t0: number, chainIndex = 0): void {
  const step = Math.pow(1.12246, Math.min(chainIndex, 6));
  for (const part of CAPTURE) capturePart(c, dest, t0, part, step);
}

/**
 * End-of-match cue: the last two chords of a synth song. A short lead-in chord, then the final
 * chord, which rings and darkens. Each chord is detuned saws plus a quiet square an octave up,
 * through a resonant low-pass that sweeps open and closes again, with a little vibrato on the
 * final chord, a soft triangle bass and a short echo. Kept quiet so it sits under the music.
 */
interface Ending {
  /** [MIDI notes of the chord, bass note, seconds, filter peak Hz] for the lead-in and the final chord. */
  chords: [number[], number, number, number][];
}
const ENDINGS: Record<'victory' | 'defeat' | 'draw', Ending> = {
  victory: { chords: [[[67, 71, 74], 43, 0.18, 3000], [[72, 76, 79, 84], 36, 0.9, 3800]] },
  draw: { chords: [[[62, 67, 69], 38, 0.2, 2600], [[62, 69, 74], 38, 0.85, 2800]] },
  defeat: { chords: [[[65, 68, 72], 41, 0.22, 2200], [[60, 63, 67], 36, 0.95, 1600]] },
};
const ENDING_CHORD_LEVEL = 0.02;
const ENDING_BASS_LEVEL = 0.07;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function playEnding(ending: Ending): void {
  const c = audio();
  if (!c || !out) return;
  const bus = c.createGain();
  bus.connect(out);
  // Short echo (feedback delay, darker on each repeat).
  const delay = c.createDelay(1);
  delay.delayTime.value = 0.19;
  const feedback = c.createGain();
  feedback.gain.value = 0.3;
  const dark = c.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 2200;
  const wet = c.createGain();
  wet.gain.value = 0.35;
  bus.connect(delay);
  delay.connect(dark).connect(feedback).connect(delay);
  dark.connect(wet).connect(out);

  let t = c.currentTime + 0.02;
  ending.chords.forEach(([notes, bassNote, dur, peak], i) => {
    const last = i === ending.chords.length - 1;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 5;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(peak, t + 0.05);
    f.frequency.exponentialRampToValueAtTime(450, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(ENDING_CHORD_LEVEL, t + 0.015);
    g.gain.exponentialRampToValueAtTime(ENDING_CHORD_LEVEL * 0.55, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(bus);

    let vibrato: OscillatorNode | null = null;
    let depth: GainNode | null = null;
    if (last) {
      vibrato = c.createOscillator();
      vibrato.frequency.value = 5;
      depth = c.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(8, t + 0.3); // cents, fading in
      vibrato.connect(depth);
      vibrato.start(t);
      vibrato.stop(t + dur + 0.05);
    }
    for (const midi of notes) {
      const voices: [OscillatorType, number, number, number][] = [
        ['sawtooth', 0, -7, 1],
        ['sawtooth', 0, 7, 1],
        ['square', 12, 0, 0.35],
      ];
      for (const [type, octave, detune, level] of voices) {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = hz(midi + octave);
        o.detune.value = detune;
        if (depth) depth.connect(o.detune);
        const vg = c.createGain();
        vg.gain.value = level;
        o.connect(vg).connect(f);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
    const b = c.createOscillator();
    b.type = 'triangle';
    b.frequency.value = hz(bassNote);
    const bg = c.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(ENDING_BASS_LEVEL, t + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    b.connect(bg).connect(bus);
    b.start(t);
    b.stop(t + dur + 0.05);
    t += dur;
  });
  // Let the echo die away, then free the nodes.
  window.setTimeout(() => bus.disconnect(), (t - c.currentTime + 2) * 1000);
}

export const sfx = {
  /** Call on the first user gesture so the samples are ready before they're needed. */
  warmUp() {
    audio();
  },

  /** Crisp card-edge cursor tick (foley). */
  hover() {
    const c = audio();
    if (!c || !out) return;
    const t = performance.now();
    if (t - lastTick < 45) return;
    lastTick = t;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.025);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2200, now);
    f.Q.value = 3.5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    src.connect(f).connect(g).connect(out);
    src.start(now);
  },


  /**
   * Placing a card on the board: the same soft card slide + snap as the deal (no thud). The deal
   * sound already varies a little each time.
   */
  place() {
    sfx.deal();
  },

  /**
   * Soft card being dealt: a short, airy slide of paper on felt with a faint snap as it lands.
   * Each card varies a little so a run of them sounds like a real deal.
   */
  deal() {
    const c = audio();
    if (!c || !out) return;
    const now = c.currentTime;
    const vary = 0.85 + Math.random() * 0.3;

    const slide = c.createBufferSource();
    slide.buffer = noiseBuffer(c, 0.11);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800 * vary, now);
    bp.frequency.exponentialRampToValueAtTime(3600 * vary, now + 0.09);
    bp.Q.value = 0.9;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6000;
    const sg = c.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.exponentialRampToValueAtTime(0.42, now + 0.025);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    slide.connect(bp).connect(lp).connect(sg).connect(out);
    slide.start(now);

    const snap = c.createBufferSource();
    snap.buffer = noiseBuffer(c, 0.03);
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2600 * vary;
    hp.Q.value = 1.4;
    const ng = c.createGain();
    const t = now + 0.085;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.24, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    snap.connect(hp).connect(ng).connect(out);
    snap.start(t);
  },

  /** Capture: the whirling-card arpeggio, timed to the 360° jump spin (see captureSound). */
  flip(chainIndex = 0) {
    const c = audio();
    if (!c || !out) return;
    captureSound(c, out, c.currentTime, chainIndex);
  },

  /** "IGUAL!" / "SOMA!" banner arpeggio. No special rules are active yet, so nothing calls it today. */
  special() {
    sample('special');
  },

  /**
   * High metallic ringing while the coin spins: a bright "tink" each time the coin turns edge-on
   * (fast at first, slowing as the spin eases out) over a faint high shimmer. It stops as the
   * coin lands. `degrees` / `seconds` / `ease` must match the spin animation.
   */
  coinSpin(degrees: number, seconds: number, ease: [number, number, number, number]) {
    const c = audio();
    // Skip it while the browser is still blocking sound, or it would play late, on the first click.
    if (!c || !out || c.state !== 'running') return;
    const now = c.currentTime + 0.02;

    // Shimmer: high band of noise that fades with the spin.
    const hiss = c.createBufferSource();
    hiss.buffer = noiseBuffer(c, seconds);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(8500, now);
    bp.frequency.exponentialRampToValueAtTime(5500, now + seconds);
    bp.Q.value = 6;
    const hg = c.createGain();
    hg.gain.setValueAtTime(0.0001, now);
    hg.gain.exponentialRampToValueAtTime(0.05, now + 0.08);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    hiss.connect(bp).connect(hg).connect(out);
    hiss.start(now);

    // One tink every half turn, timed on the same cubic-bezier ease as the animation.
    const [x1, y1, x2, y2] = ease;
    const bez = (s: number, a: number, b: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
    const halfTurns = Math.floor(degrees / 180);
    let next = 1;
    for (let i = 1; i <= 600 && next <= halfTurns; i++) {
      const s = i / 600;
      if (bez(s, y1, y2) * degrees >= next * 180) {
        const at = bez(s, x1, x2) * seconds;
        const fade = 1 - (next / (halfTurns + 1)) * 0.6;
        tink(c, out, now + at, 1 + (Math.random() - 0.5) * 0.03, 0.16 * fade);
        next++;
      }
    }
  },

  /**
   * One grain of foil / parchment tearing, played repeatedly while the pack is dragged open:
   * a dry crackle of fibres (pulsed noise, bright band) with a little pitch and level variation.
   * `amount` (0-1) is how far the tear has gone; later grains are a touch brighter.
   */
  tear(amount = 0.5) {
    const c = audio();
    if (!c || !out) return;
    const now = c.currentTime;
    const dur = 0.05 + Math.random() * 0.03;
    const src = c.createBufferSource();
    src.buffer = riffleBuffer(c, 0.09, 180 + Math.round(Math.random() * 3) * 40);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((2600 + amount * 1800) * (0.85 + Math.random() * 0.3), now);
    bp.Q.value = 0.8;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.3 + Math.random() * 0.12, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp).connect(hp).connect(g).connect(out);
    src.start(now, Math.random() * 0.03);
    src.stop(now + dur + 0.02);
  },

  /** The pack rips the rest of the way open: a longer, falling rip and a soft paper pop. */
  tearFinish() {
    const c = audio();
    if (!c || !out) return;
    const now = c.currentTime;
    const rip = c.createBufferSource();
    rip.buffer = riffleBuffer(c, 0.3, 140);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(5200, now);
    bp.frequency.exponentialRampToValueAtTime(1900, now + 0.26);
    bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.42, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    rip.connect(bp).connect(g).connect(out);
    rip.start(now);
    rip.stop(now + 0.3);

    const pop = c.createBufferSource();
    pop.buffer = noiseBuffer(c, 0.08);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const pg = c.createGain();
    const t = now + 0.2;
    pg.gain.setValueAtTime(0.0001, t);
    pg.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    pop.connect(lp).connect(pg).connect(out);
    pop.start(t);
  },

  /** Rising chime for a 4★/5★ hero reveal: four bright strikes climbing, over a soft shimmer. */
  chime() {
    const c = audio();
    if (!c || !out) return;
    const now = c.currentTime + 0.02;
    [0.5, 0.63, 0.75, 1].forEach((step, i) => tink(c, out!, now + i * 0.085, step, 0.2 - i * 0.02));
    const hiss = c.createBufferSource();
    hiss.buffer = noiseBuffer(c, 0.9);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6000, now);
    bp.frequency.exponentialRampToValueAtTime(9500, now + 0.8);
    bp.Q.value = 5;
    const hg = c.createGain();
    hg.gain.setValueAtTime(0.0001, now);
    hg.gain.exponentialRampToValueAtTime(0.05, now + 0.25);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    hiss.connect(bp).connect(hg).connect(out);
    hiss.start(now);
  },

  /** Synth-song ending: G major resolving to C major. */
  victory() {
    playEnding(ENDINGS.victory);
  },

  /** Synth-song ending: F minor falling to C minor, darker. */
  defeat() {
    playEnding(ENDINGS.defeat);
  },

  /** Synth-song ending: a suspended chord settling on an open fifth. */
  draw() {
    playEnding(ENDINGS.draw);
  },
};

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  save('muted', value);
  if (muted && ctx && ctx.state === 'running') void ctx.suspend();
}
