/**
 * Gapless background music: each track in /audio/music/ is decoded once and played by a
 * looping AudioBufferSourceNode (sample-accurate, unlike <audio loop>). Browsers only allow
 * audio after a user gesture, so playback begins on the first click / tap / key press.
 */
import { AUDIO_EXT, sharedAudio } from './audioContext';
import { load, save } from './storage';

export interface Track {
  id: string;
  name: string;
  file: string;
  /** Exact loop length the track was rendered to (bars * beats * 60 / BPM). */
  loopSeconds: number;
  /**
   * Length of a lead-in at the start of the file. It is skipped: playback starts straight in the
   * loop, which runs from here to the end.
   */
  introSeconds?: number;
  /** How much of the end of the intro still plays before the loop (default: none of it). */
  leadInSeconds?: number;
}

/**
 * The first track is the default. (Tormenta was retired: its song and sound effects are kept in
 * audio-backup/ and scripts/generate_bgm_tormenta.py, outside the game.)
 */
export const TRACKS: Track[] = [
  { id: 'taberna', name: 'Taberna', file: '01-taberna.ogg', loopSeconds: (36 * 4 * 60) / 132 },
  {
    id: 'palmas',
    name: 'Palmas',
    file: '03-palmas.ogg',
    introSeconds: (4 * 4 * 60) / 126, // the handclap intro: only its last bar plays, then the hook
    leadInSeconds: (1 * 4 * 60) / 126,
    loopSeconds: (24 * 4 * 60) / 126,
  },
];

/** Saved song choice. Renamed when the default changed, so everyone starts on the new default once. */
const TRACK_KEY = 'musicTrack2';

const VOLUME = 0.32;
const DUCKED = 0.08;
/** Same song as .m4a where the browser can't play .ogg (older iPhones). */
const trackUrl = (t: Track) => `${import.meta.env.BASE_URL}audio/music/${t.file.replace(/\.ogg$/, `.${AUDIO_EXT}`)}`;

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let enabled = load<boolean>('music', true);
let trackId = TRACKS.some((t) => t.id === load<string>(TRACK_KEY, TRACKS[0].id))
  ? load<string>(TRACK_KEY, TRACKS[0].id)
  : TRACKS[0].id;
let unlocked = false;
/** Bumped on every play/stop so a slow decode never starts an outdated track. */
let generation = 0;

/** Callers waiting for the music to actually begin (see music.ready). */
let readyWaiters: (() => void)[] = [];
function flushReady(): void {
  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((resolve) => resolve());
}

const currentTrack = () => TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];

function context(): AudioContext | null {
  if (ctx) return ctx;
  ctx = sharedAudio();
  if (!ctx) return null;
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  return ctx;
}

function loadBuffer(c: AudioContext, t: Track): Promise<AudioBuffer | null> {
  let p = buffers.get(t.id);
  if (!p) {
    const url = trackUrl(t);
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((data) => c.decodeAudioData(data))
      .catch((err) => {
        console.warn('[music] could not load', url, err);
        return null;
      });
    buffers.set(t.id, p);
  }
  return p;
}

async function play(): Promise<void> {
  const c = context();
  if (!c || !gain) return;
  if (c.state === 'suspended') await c.resume();
  if (source) return;
  const gen = ++generation;
  const track = currentTrack();
  const buf = await loadBuffer(c, track);
  if (!buf || source || !enabled || gen !== generation) {
    flushReady();
    return;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const intro = track.introSeconds ?? 0;
  src.loopStart = intro;
  src.loopEnd = Math.min(buf.duration, intro + track.loopSeconds);
  src.connect(gain);
  // Start a little before the loop (a few intro claps), never replayed when it loops.
  src.start(0, Math.max(0, intro - (track.leadInSeconds ?? 0)));
  source = src;
  flushReady();
  const now = c.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(VOLUME, now + 1.2); // gentle fade-in
}

function stop(): void {
  generation++;
  if (!ctx || !gain || !source) return;
  const src = source;
  source = null;
  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.4);
  src.stop(now + 0.45);
}

export const music = {
  /**
   * Call once at startup. Music begins at once where the browser allows sound without a click,
   * otherwise on the first user gesture (if enabled).
   */
  armAutostart(): () => void {
    const c = context();
    if (c) {
      const tryStart = () => {
        if (c.state === 'running' && enabled && !source) {
          unlocked = true;
          void play();
        }
      };
      c.addEventListener('statechange', tryStart);
      tryStart();
    }
    const onGesture = () => {
      unlocked = true;
      if (enabled) void play();
      remove();
    };
    const remove = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    return remove;
  },

  /** Resolves once the song is playing (at once if music is off or already playing). */
  ready(): Promise<void> {
    if (!enabled || source) return Promise.resolve();
    return new Promise((resolve) => readyWaiters.push(resolve));
  },

  /** True when the browser is letting this page play sound right now. */
  canPlay(): boolean {
    return ctx?.state === 'running';
  },

  isEnabled(): boolean {
    return enabled;
  },

  setEnabled(value: boolean): void {
    enabled = value;
    save('music', value);
    if (value) {
      unlocked = true; // the toggle click itself is a user gesture
      void play();
    } else stop();
  },

  track(): Track {
    return currentTrack();
  },

  /** Switches to the next track (crossfade: short fade-out, then the new loop fades in). */
  nextTrack(): Track {
    const i = TRACKS.findIndex((t) => t.id === trackId);
    trackId = TRACKS[(i + 1) % TRACKS.length].id;
    save(TRACK_KEY, trackId);
    unlocked = true;
    if (enabled) {
      stop();
      window.setTimeout(() => void play(), 450);
    }
    return currentTrack();
  },

  /** Lowers the music under a fanfare, then brings it back. */
  duck(seconds = 2.6): void {
    if (!ctx || !gain || !source || !unlocked) return;
    const now = ctx.currentTime;
    const g = gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(DUCKED, now + 0.15);
    g.setValueAtTime(DUCKED, now + seconds);
    g.linearRampToValueAtTime(VOLUME, now + seconds + 1.2);
  },
};
