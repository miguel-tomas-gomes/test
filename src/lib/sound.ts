/**
 * Game sound effects.
 *
 * Everything is synthesised live: the cursor tick, the card deal / place, the capture riffle, the
 * metallic coin spin, the digital-keys match endings, the pack tear and the hero chime. Only the "special" banner cue is a sample
 * (scripts/generate_sfx.py, one per song in /audio/sfx/<song>/). Choosing a card makes no sound.
 *
 * Public API: `sfx.*`, `isMuted()`, `setMuted()` (mute choice is remembered).
 */
import { AUDIO_EXT, sharedAudio } from './audioContext';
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
    ctx = sharedAudio();
    if (!ctx) return null;
    out = ctx.createGain();
    out.gain.value = SFX_VOLUME;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().catch(() => {});
  if (out) out.gain.value = SFX_VOLUME;
  if (!preloaded) preload(ctx);
  return ctx;
}

/** Fetches and decodes every sample of every song's set (16 small files). */
function preload(c: AudioContext): void {
  preloaded = true;
  const sets = new Set(TRACKS.map((t) => t.sfxSet ?? t.id));
  for (const set of sets) {
    for (const name of SAMPLES) {
      const key = `${set}/${name}`;
      const url = `${import.meta.env.BASE_URL}audio/sfx/${key}.${AUDIO_EXT}`;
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
  const track = music.track();
  const buf = sampleCache.get(`${track.sfxSet ?? track.id}/${name}`);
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

/**
 * Muffled paper for the capture (approved 2026-12-01, much softer than riffleBuffer): flaps at
 * slightly uneven spacing, each one swelling in over a few ms instead of starting on a click, with
 * only a little noise left between them. Sounds like cards riffled on felt.
 */
const BRUSH_FLAPS = 55;
const BRUSH_JITTER = 0.25;
const BRUSH_FLOOR = 0.1;
function brushBuffer(c: BaseAudioContext, seconds: number): AudioBuffer {
  const key = `brush:${Math.round(seconds * 1000)}:${c.sampleRate}`;
  let buf = riffleCache.get(key);
  if (!buf) {
    const size = Math.max(1, Math.floor(c.sampleRate * seconds));
    buf = c.createBuffer(1, size, c.sampleRate);
    const data = buf.getChannelData(0);
    const mean = c.sampleRate / BRUSH_FLAPS;
    let start = 0;
    let len = mean;
    for (let i = 0; i < size; i++) {
      if (i - start >= len) {
        start = i;
        len = mean * (1 + (Math.random() * 2 - 1) * BRUSH_JITTER);
      }
      const phase = (i - start) / len;
      const env = BRUSH_FLOOR + (1 - BRUSH_FLOOR) * (1 - Math.exp(-phase * 22)) * Math.exp(-phase * 3.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    riffleCache.set(key, buf);
  }
  return buf;
}

/** A gated envelope: attack, hold, release (defaults are hard: 3 ms in, 8 ms out). */
function gate(g: AudioParam, t: number, dur: number, level: number, swellAt = 0, attack = 0.003, release = 0.008): void {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(level, t + attack);
  if (swellAt) {
    g.exponentialRampToValueAtTime(level * 1.8, t + swellAt);
    g.exponentialRampToValueAtTime(level, t + Math.min(dur - 0.01, swellAt + 0.02));
  }
  g.setValueAtTime(level, t + Math.max(attack + 0.001, dur - release));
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
/** Muffled paper stays dark: two gentle low-pass stages, a dip where hiss bites, no rumble. */
const PAPER_TOP_HZ = 2300;
const PAPER_LOW_MIN_HZ = 300;
const PAPER_DIP_HZ = 3200;
const PAPER_DIP_DB = -5;
const PAPER_LEVEL = 0.9;
const PAPER_ATTACK = 0.02;
const PAPER_RELEASE = 0.04;

function capturePart(c: BaseAudioContext, dest: AudioNode, t0: number, p: CapturePart, step: number): void {
  const t = t0 + p.at;
  if (p.paper > 0) {
    const src = c.createBufferSource();
    src.buffer = brushBuffer(c, p.dur + 0.01);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = Math.max(p.paperLow, PAPER_LOW_MIN_HZ);
    const lp1 = c.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = PAPER_TOP_HZ;
    lp1.Q.value = 0.6;
    const lp2 = c.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = PAPER_TOP_HZ;
    lp2.Q.value = 0.6;
    const dip = c.createBiquadFilter();
    dip.type = 'peaking';
    dip.frequency.value = PAPER_DIP_HZ;
    dip.Q.value = 1;
    dip.gain.value = PAPER_DIP_DB;
    const g = c.createGain();
    gate(g.gain, t, p.dur, p.paper * PAPER_LEVEL, 0, PAPER_ATTACK, PAPER_RELEASE);
    src.connect(hp).connect(lp1).connect(lp2).connect(dip).connect(g).connect(dest);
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
 * offline): brushed paper as the captured cards spin, a note climbing inside it, then two quiet,
 * clean tones to finish (see CAPTURE). Captures are instantaneous: every card taken by one
 * placement flips at the same moment and they share this ONE sound; there are no chains. Each
 * extra card taken at once lifts the notes a whole tone.
 */
export function captureSound(c: BaseAudioContext, dest: AudioNode, t0: number, extraCards = 0): void {
  const step = Math.pow(1.12246, Math.min(extraCards, 6));
  for (const part of CAPTURE) capturePart(c, dest, t0, part, step);
}

/**
 * End-of-match cue (approved 2026-12-01): "digital keys + chip arpeggio". A short lead-in chord,
 * then the final chord, both on a soft FM electric piano an octave up; over the final chord a
 * quick, soft square-wave arpeggio runs up and back down its notes two octaves up. Short, dark
 * echo. Discreet: it sits well under the music.
 */
interface Ending {
  /** [MIDI notes of the chord, seconds] for the lead-in and the final chord. */
  chords: [number[], number][];
}
const ENDINGS: Record<'victory' | 'defeat' | 'draw', Ending> = {
  victory: { chords: [[[67, 71, 74], 0.18], [[72, 76, 79, 84], 0.9]] },
  draw: { chords: [[[62, 67, 69], 0.2], [[62, 69, 74], 0.85]] },
  defeat: { chords: [[[65, 68, 72], 0.22], [[60, 63, 67], 0.95]] },
};
/** Peak level of one keys note (the lead-in plays at 80 %). */
const KEYS_LEVEL = 0.012;
/** Arpeggio note level relative to KEYS_LEVEL; each next note is 15 % quieter. */
const ARP_LEVEL = 0.16;
const ARP_DECAY = 0.85;
const ARP_STEP_S = 0.065;
const ARP_NOTE_S = 0.12;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** A gain that swells to `level` in `attack` s and dies away by `t + end`. */
function pluckEnv(c: BaseAudioContext, t: number, level: number, attack: number, end: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(level, 0.00011), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + end);
  return g;
}

function tone(c: BaseAudioContext, type: OscillatorType, freq: number, t: number, end: number, detune = 0): OscillatorNode {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.start(t);
  o.stop(t + end + 0.05);
  return o;
}

/** One FM electric-piano note (1:1 ratio, bright attack that mellows) plus a faint octave. */
function digitalKey(c: BaseAudioContext, dest: AudioNode, t: number, midi: number, dur: number, level: number): void {
  const f = hz(midi + 12);
  const carrier = tone(c, 'sine', f, t, dur);
  const mod = tone(c, 'sine', f, t, dur);
  const index = c.createGain();
  index.gain.setValueAtTime(f * 1.6, t);
  index.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.25);
  mod.connect(index).connect(carrier.frequency);
  carrier.connect(pluckEnv(c, t, level * 1.1, 0.005, dur)).connect(dest);
  tone(c, 'sine', f * 2, t, dur, 4).connect(pluckEnv(c, t, level * 0.25, 0.005, dur * 0.5)).connect(dest);
}

/** One soft chip note: a square wave with its harsh top filtered off. */
function chipNote(c: BaseAudioContext, dest: AudioNode, t: number, midi: number, level: number): void {
  const f = hz(midi + 24);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = f * 2.5;
  lp.Q.value = 0.7;
  tone(c, 'square', f, t, ARP_NOTE_S).connect(lp).connect(pluckEnv(c, t, level, 0.003, ARP_NOTE_S)).connect(dest);
}

/**
 * 4★/5★ card reveal (approved 2026-12-01, "deep hum", sound-preview/rare-forest.html version 3): a low,
 * closed-mouth choir "mmm" with the root doubled an octave under, no piano attack, no chime. It
 * grows with the stars: 3★ two notes, 4★ a triad, 5★ adds the octave and scoops up a semitone.
 * Chords in C (Taberna's key), same dark echo as the end-of-duel cue.
 */
const RARE: Record<3 | 4 | 5, { notes: number[]; dur: number }> = {
  3: { notes: [60, 67], dur: 0.6 },
  4: { notes: [60, 64, 67], dur: 0.75 },
  5: { notes: [60, 64, 67, 72], dur: 0.9 },
};
/** Choir level per chord (divided by sqrt(voices)); puts 5★ about 3 dB under the old chime. */
const HUM_LEVEL = 0.185;
const HUM_ATTACK = 0.12;
const HUM_LENGTH = 1.15;
/** "mmm" formants: [centre Hz, gain, Q]. */
const HUM_FORMANTS: [number, number, number][] = [[280, 1, 4], [1900, 0.04, 8]];
const HUM_TOP_HZ = 1400;

/** One hummed note: three detuned saws with a vibrato that grows in, through the "mmm" formants. */
function humNote(c: BaseAudioContext, dest: AudioNode, t: number, midi: number, dur: number, level: number, scoop: boolean): void {
  const mix = c.createGain();
  const vibAmt = c.createGain();
  vibAmt.gain.setValueAtTime(0, t);
  vibAmt.gain.linearRampToValueAtTime(5, t + dur * 0.5);
  tone(c, 'sine', 5.2, t, dur).connect(vibAmt);
  for (const cents of [-8, 0, 7]) {
    const o = tone(c, 'sawtooth', hz(midi), t, dur, cents);
    if (scoop) {
      o.detune.setValueAtTime(cents - 100, t);
      o.detune.linearRampToValueAtTime(cents, t + 0.14);
    }
    vibAmt.connect(o.detune);
    o.connect(mix);
  }
  const sum = c.createGain();
  for (const [freq, amp, q] of HUM_FORMANTS) {
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = c.createGain();
    g.gain.value = amp;
    mix.connect(bp).connect(g).connect(sum);
  }
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = HUM_TOP_HZ;
  lp.Q.value = 0.5;
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(level, t + HUM_ATTACK);
  env.gain.setValueAtTime(level, t + Math.max(HUM_ATTACK + 0.01, dur * 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  sum.connect(lp).connect(env).connect(dest);
}

/** Dark short echo bus (feedback delay); returns its input. Freed after `seconds`. */
function echoBus(c: AudioContext, dest: AudioNode, seconds: number): GainNode {
  const bus = c.createGain();
  bus.connect(dest);
  const delay = c.createDelay(1);
  delay.delayTime.value = 0.19;
  const feedback = c.createGain();
  feedback.gain.value = 0.25;
  const dark = c.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 3500;
  const wet = c.createGain();
  wet.gain.value = 0.22;
  bus.connect(delay);
  delay.connect(dark).connect(feedback).connect(delay);
  dark.connect(wet).connect(dest);
  window.setTimeout(() => bus.disconnect(), (seconds + 2) * 1000);
  return bus;
}

function playEnding(ending: Ending): void {
  const c = audio();
  if (!c || !out) return;
  const bus = c.createGain();
  bus.connect(out);
  // Short echo (feedback delay, darker on each repeat).
  const delay = c.createDelay(1);
  delay.delayTime.value = 0.19;
  const feedback = c.createGain();
  feedback.gain.value = 0.25;
  const dark = c.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 3500;
  const wet = c.createGain();
  wet.gain.value = 0.22;
  bus.connect(delay);
  delay.connect(dark).connect(feedback).connect(delay);
  dark.connect(wet).connect(out);

  let t = c.currentTime + 0.02;
  ending.chords.forEach(([notes, dur], i) => {
    const last = i === ending.chords.length - 1;
    const level = KEYS_LEVEL * (last ? 1 : 0.8);
    for (const midi of notes) digitalKey(c, bus, t, midi, last ? dur * 1.2 : dur * 1.6, level);
    if (last) {
      // Up the chord and back down, starting just after it is struck.
      const up = [...notes].sort((a, b) => a - b);
      const run = [...up, ...up.slice(0, -1).reverse()];
      run.forEach((midi, j) => chipNote(c, bus, t + 0.06 + j * ARP_STEP_S, midi, level * ARP_LEVEL * Math.pow(ARP_DECAY, j)));
    }
    t += dur;
  });
  // Let the echo die away, then free the nodes.
  window.setTimeout(() => bus.disconnect(), (t - c.currentTime + 2) * 1000);
}

/** The class bell's melody (Hz): E5 C5 D5 G4 | G4 D5 E5 C5, a beat of 0.68 s. */
/** First phrase of the school chime: E C D G. */
const CLASS_BELL = [659.3, 523.3, 587.3, 392];
const CLASS_BELL_GAP = 1.1;
/** From the call to the last note's strike: 3 gaps. */
const CLASS_BELL_LAST_MS = Math.round((0.05 + 3 * CLASS_BELL_GAP) * 1000);
/**
 * Cast-bell partials relative to the strike note: [ratio, amplitude, decay s]. Hum, prime, minor
 * tierce, quint, nominal, superquint, octave nominal, upper partial. Each sounds as a slightly
 * detuned pair so the bell shimmers.
 */
const CAST_BELL: [number, number, number][] = [
  [0.25, 0.55, 5], [0.5, 0.6, 3.6], [0.6, 0.45, 2.6], [0.75, 0.25, 2],
  [1, 1, 2.4], [1.5, 0.3, 1.2], [2, 0.18, 0.8], [2.66, 0.08, 0.5],
];

/** Pitch of the academy door (user picked "Pneumático" ×1.6, no landing thud; 2026-12-07). */
const DOOR_PITCH = 1.6;

export const sfx = {
  /** Call on the first user gesture so the samples are ready before they're needed. */
  warmUp() {
    audio();
  },

  /**
   * Futuristic sliding door ("Pneumático", art-preview/portas.html): two latch clicks and a short
   * rising chirp just before the leaves move (`delay` s from now), then an air hiss sweeping down and
   * a low servo whine for the `dur` s of the slide. No landing thud (user).
   */
  slideDoor(delay: number, dur: number) {
    const c = audio();
    if (!c || !out) return;
    const k = DOOR_PITCH;
    const t = c.currentTime + delay;
    const e = t + dur;
    const bus = c.createGain();
    bus.gain.value = 1;
    bus.connect(out);
    const env = (points: [number, number][]) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0, Math.max(c.currentTime, points[0][0]));
      for (const [at, v] of points) g.gain.linearRampToValueAtTime(v, Math.max(c.currentTime, at));
      g.connect(bus);
      return g;
    };
    const noise = (seconds: number, dest: AudioNode, start: number) => {
      const s = c.createBufferSource();
      s.buffer = noiseBuffer(c, seconds);
      s.connect(dest);
      s.start(Math.max(c.currentTime, start));
    };
    const filter = (type: BiquadFilterType, f: number, q: number, dest: AudioNode) => {
      const b = c.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      b.connect(dest);
      return b;
    };

    // Latch: two clicks 70 ms apart, then a short sine chirp rising.
    const l = t - 0.16;
    for (const dt of [0, 0.07]) {
      noise(0.03, filter('bandpass', 2600 * k, 3, env([[l + dt, 0], [l + dt + 0.002, 0.22], [l + dt + 0.03, 0]])), l + dt);
    }
    const chirp = c.createOscillator();
    chirp.frequency.setValueAtTime(1100 * k, l + 0.08);
    chirp.frequency.exponentialRampToValueAtTime(1900 * k, l + 0.17);
    chirp.connect(env([[l + 0.08, 0], [l + 0.1, 0.035], [l + 0.17, 0]]));
    chirp.start(Math.max(c.currentTime, l + 0.08));
    chirp.stop(l + 0.2);

    // Air hiss: band-passed noise sweeping down over the slide.
    const bp = filter('bandpass', 3200 * k, 0.9, env([[t, 0], [t + 0.08, 0.2], [t + dur * 0.55, 0.16], [e, 0]]));
    bp.frequency.setValueAtTime(3200 * k, t);
    bp.frequency.exponentialRampToValueAtTime(900 * k, e);
    noise(dur + 0.05, bp, t);

    // Servo whine: low-passed sawtooth gliding up, then settling.
    const servo = c.createOscillator();
    servo.type = 'sawtooth';
    servo.frequency.setValueAtTime(105 * k, t);
    servo.frequency.linearRampToValueAtTime(150 * k, t + dur * 0.6);
    servo.frequency.linearRampToValueAtTime(120 * k, e);
    servo.connect(filter('lowpass', 1000 * k, 1, env([[t, 0], [t + 0.15, 0.045], [e - 0.2, 0.04], [e, 0]])));
    servo.start(Math.max(c.currentTime, t));
    servo.stop(e + 0.05);

    window.setTimeout(() => bus.disconnect(), (e - c.currentTime + 0.5) * 1000);
  },

  /**
   * Card reader accepting the access card ("A Duplo", art-preview/cartao.html, user 2026-12-08): two
   * short rising notes (G6 70 ms, C7 90 ms, 100 ms apart), each a soft square through a low-pass plus
   * a quiet sine an octave up, with a short 90 ms echo. Starts `delay` s from now.
   */
  cardBeep(delay = 0) {
    const c = audio();
    if (!c || !out) return;
    const bus = c.createGain();
    bus.gain.value = 1;
    bus.connect(out);
    const echo = c.createDelay();
    echo.delayTime.value = 0.09;
    const fb = c.createGain();
    fb.gain.value = 0.18;
    bus.connect(echo);
    echo.connect(fb);
    fb.connect(out);
    const t0 = c.currentTime + delay;
    const blip = (t: number, f: number, len: number) => {
      const level = 0.05;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.004);
      g.gain.linearRampToValueAtTime(level * 0.8, t + len - 0.015);
      g.gain.linearRampToValueAtTime(0, t + len);
      g.connect(bus);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = f * 2.2;
      lp.Q.value = 0.7;
      lp.connect(g);
      const sq = c.createOscillator();
      sq.type = 'square';
      sq.frequency.value = f;
      sq.connect(lp);
      sq.start(t);
      sq.stop(t + len + 0.05);
      const g2 = c.createGain();
      g2.gain.setValueAtTime(0, t);
      g2.gain.linearRampToValueAtTime(level * 0.6, t + 0.004);
      g2.gain.linearRampToValueAtTime(0, t + len);
      g2.connect(bus);
      const sn = c.createOscillator();
      sn.frequency.value = f * 2;
      sn.connect(g2);
      sn.start(t);
      sn.stop(t + len + 0.05);
    };
    blip(t0, 1568, 0.07);
    blip(t0 + 0.1, 2093, 0.09);
    window.setTimeout(() => {
      bus.disconnect();
      fb.disconnect();
    }, (delay + 1) * 1000);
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

  /** Capture: one sound per placement, however many cards flip (see captureSound). */
  flip(extraCards = 0) {
    const c = audio();
    if (!c || !out) return;
    captureSound(c, out, c.currentTime, extraCards);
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

  /**
   * The class bell (user picked "R4" on sound-preview/sino-real.html, 2026-12-08; replaces the
   * 8-note vibraphone "F"): a real cast bell striking the first phrase of the traditional
   * public-domain school chime, E C D G, 1.1 s apart, each strike ringing over the next in a large
   * hall (4 s echo); the last strike rings 1.4x longer. Returns the time in ms from now to the last
   * note's strike.
   */
  classBell(): number {
    const c = audio();
    if (!c || !out) return CLASS_BELL_LAST_MS;
    const bus = c.createGain();
    bus.gain.value = 0.8;
    bus.connect(out);
    const hall = c.createConvolver();
    const len = Math.floor(c.sampleRate * 4);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    }
    hall.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.35;
    hall.connect(wet).connect(bus);
    const bell = c.createGain();
    const dry = c.createGain();
    dry.gain.value = 0.8;
    const send = c.createGain();
    send.gain.value = 1.4;
    bell.connect(dry).connect(bus);
    bell.connect(send).connect(hall);

    const t0 = c.currentTime + 0.05;
    let end = t0;
    CLASS_BELL.forEach((f, i) => {
      const t = t0 + i * CLASS_BELL_GAP;
      const ringLen = 1.8 * (i === CLASS_BELL.length - 1 ? 1.4 : 1);
      const g = c.createGain();
      g.gain.value = 0.08;
      g.connect(bell);
      for (const [ratio, amp, decay] of CAST_BELL) {
        for (const det of [0, 0.9 + ratio * 1.3]) {
          const o = c.createOscillator();
          o.frequency.value = f * ratio + det;
          const e = c.createGain();
          const d = decay * ringLen;
          e.gain.setValueAtTime(0, t);
          e.gain.linearRampToValueAtTime(amp * 0.5, t + 0.003);
          e.gain.exponentialRampToValueAtTime(0.0001, t + d);
          o.connect(e).connect(g);
          o.start(t);
          o.stop(t + d + 0.05);
          end = Math.max(end, t + d);
        }
      }
      // The clapper's strike: a short bandpassed click.
      const n = c.createBufferSource();
      n.buffer = noiseBuffer(c, 0.01);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3800;
      bp.Q.value = 1.5;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.25, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.01);
      n.connect(bp).connect(ng).connect(g);
      n.start(t);
    });
    window.setTimeout(() => bus.disconnect(), (end - c.currentTime + 4.5) * 1000);
    return CLASS_BELL_LAST_MS;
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

  /**
   * Deep choir hum for a 4★/5★ pack card turning face up (the pack opener decides who gets it).
   * 4★ = triad, 5★ = triad + octave with the scoop.
   */
  rare(stars: number) {
    const c = audio();
    if (!c || !out) return;
    const r = RARE[Math.min(Math.max(stars, 3), 5) as 3 | 4 | 5];
    const notes = [r.notes[0] - 12, ...r.notes];
    const dur = r.dur * HUM_LENGTH;
    const bus = echoBus(c, out, dur);
    const t = c.currentTime + 0.02;
    for (const m of notes) humNote(c, bus, t, m, dur, HUM_LEVEL / Math.sqrt(notes.length), stars >= 5);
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
  // Silence the effects only: the engine is shared with the music, so it keeps running.
  if (muted && out) out.gain.value = 0;
}
