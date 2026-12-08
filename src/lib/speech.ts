/**
 * Talking voice for dialogue ("soft pip", approved 2026-12-01): one short, rounded square-wave
 * blip on every second letter as a line types out, in a low-mid speaking range. Each letter always
 * gets the same small pitch (from a gentle five-note scale), so a word sounds the same every time;
 * the last few letters before a "?" lift a little. A small presence lift (+4 dB at 2 kHz) keeps it
 * clear of the music, and the music dips while a line is spoken (music.dip).
 *
 * Pure synthesis; follows the effects mute (isMuted). Pacing lives in TypedLine.
 */
import { sharedAudio } from './audioContext';
import { isMuted } from './sound';

/** Same master level as the other effects. */
const SFX_VOLUME = 0.8;
/** Peak of one pip: the approved level is the "clearer" pip at 90 % (D -10 %). */
const PIP_LEVEL = 0.065 * 0.9;
const PIP_SECONDS = 0.05;
/** Base note (A3) and the scale steps a letter can land on (each step is half a semitone). */
const BASE_MIDI = 57;
const STEPS = [0, 2, 3, 5, 7, 9];
const QUESTION_LIFT = 4;

/** Characters per second while typing, and the pauses after punctuation. */
export const TYPE_CPS = 35;
export const PAUSE_SHORT_S = 0.14; // , ; : —
export const PAUSE_LONG_S = 0.26; // . ! ? …

let out: GainNode | null = null;

function bus(): AudioContext | null {
  const c = sharedAudio();
  if (!c || c.state !== 'running') return null;
  if (!out) {
    out = c.createGain();
    out.gain.value = SFX_VOLUME;
    out.connect(c.destination);
  }
  return c;
}

/** Lower case without accents ("á" -> "a"). */
export const plainLetter = (ch: string) => ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const isLetter = (ch: string) => /[a-z]/.test(plainLetter(ch));

/** One pip for `ch`; `lift` raises it for the end of a question. */
export function pip(ch: string, lift = false): void {
  if (isMuted()) return;
  const c = bus();
  if (!c || !out) return;
  const code = plainLetter(ch).charCodeAt(0) || 0;
  const midi = BASE_MIDI + STEPS[(code * 7) % STEPS.length] * 0.5 + (lift ? QUESTION_LIFT : 0);
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const t = c.currentTime;

  const o = c.createOscillator();
  o.type = 'square';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.97, t + PIP_SECONDS);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = f * 5;
  lp.Q.value = 0.7;
  const presence = c.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 2000;
  presence.Q.value = 1;
  presence.gain.value = 4;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(PIP_LEVEL, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + PIP_SECONDS);
  o.connect(lp).connect(presence).connect(g).connect(out);
  o.start(t);
  o.stop(t + PIP_SECONDS + 0.03);
}
